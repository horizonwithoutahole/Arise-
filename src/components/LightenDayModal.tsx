import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Feather, Loader2, Sparkles, X } from 'lucide-react';
import { DailyTask, TaskDifficulty } from '../lib/systemEngine';
import {
  computeDayAvailability,
  resolveShiftDef,
  ShiftRotaState,
} from '../lib/shiftRotaEngine';
import { addDaysToDateKey } from '../lib/goalRescheduleUtils';
import { LightenDayPayload, requestLightenDay } from '../lib/aiClient';
import { AnimatedModalShell } from './MotionPrimitives';
import { cn } from '../lib/cn';

type EnergyState = 'post_call' | 'exhausted' | 'packed';

interface LightenDayModalProps {
  open: boolean;
  onClose: () => void;
  todayKey: string;
  pendingTasks: DailyTask[];
  allTasks: DailyTask[];
  rota: ShiftRotaState;
  defaultEnergy?: EnergyState;
  uid?: string | null;
  onApplyPlan: (plan: LightenDayPayload) => Promise<void>;
  onQuotaUpdated?: (snap: { quotaUsed: number; quotaRemaining: number; dailyLimit: number }) => void;
}

const RANK_WEIGHT: Record<TaskDifficulty, number> = {
  E: 1,
  D: 2,
  C: 3,
  B: 4,
  A: 5,
  S: 6,
};

const ENERGY_OPTIONS: Array<{ id: EnergyState; label: string; hint: string }> = [
  { id: 'post_call', label: 'Post-call', hint: 'Keep 1 tiny anchor, defer heavy blocks' },
  { id: 'exhausted', label: 'Low energy', hint: 'Shrink essentials, move heavy work' },
  { id: 'packed', label: 'Packed day', hint: 'Keep quick wins, shift longer sessions' },
];

function buildLocalRotaLightenPlan(params: {
  pendingTasks: DailyTask[];
  upcomingDays: Array<{ dateKey: string; freeMinutes: number; existingTaskCount: number }>;
  energyLevel: EnergyState;
}): LightenDayPayload {
  const sortedTasks = [...params.pendingTasks].sort(
    (a, b) => (RANK_WEIGHT[a.difficulty] ?? 2) - (RANK_WEIGHT[b.difficulty] ?? 2)
  );
  const keepLimit = params.energyLevel === 'post_call' ? 1 : 2;
  const keepIds: string[] = [];
  const shrinks: LightenDayPayload['shrinks'] = [];
  const deferrals: LightenDayPayload['deferrals'] = [];

  const targetDays = [...params.upcomingDays].sort(
    (a, b) => b.freeMinutes - a.freeMinutes || a.existingTaskCount - b.existingTaskCount
  );
  const fallbackDate = targetDays[0]?.dateKey ?? addDaysToDateKey(new Date().toISOString().slice(0, 10), 1);

  let dayCursor = 0;
  for (const task of sortedTasks) {
    const weight = RANK_WEIGHT[task.difficulty] ?? 2;
    if (keepIds.length < keepLimit && weight <= 2) {
      keepIds.push(task.id);
      continue;
    }
    if (keepIds.length === 0 && shrinks.length === 0) {
      shrinks.push({
        taskId: task.id,
        newTitle: `${task.title} (15m light pass)`,
        newDifficulty: 'E',
        reason: 'Scaled down to keep momentum',
      });
      continue;
    }
    const chosenDay = targetDays[dayCursor % Math.max(1, targetDays.length)]?.dateKey ?? fallbackDate;
    dayCursor += 1;
    deferrals.push({
      taskId: task.id,
      newDateKey: chosenDay,
      reason: 'Moved to higher-capacity day',
    });
  }

  return {
    headline: `Rota rebalance: keep ${keepIds.length}, shrink ${shrinks.length}, move ${deferrals.length} to lighter days.`,
    keepIds,
    shrinks,
    deferrals,
  };
}

export const LightenDayModal: React.FC<LightenDayModalProps> = ({
  open,
  onClose,
  todayKey,
  pendingTasks,
  allTasks,
  rota,
  defaultEnergy = 'exhausted',
  uid,
  onApplyPlan,
  onQuotaUpdated,
}) => {
  const [energy, setEnergy] = useState<EnergyState>(defaultEnergy);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<LightenDayPayload | null>(null);
  const [planSource, setPlanSource] = useState<'ai' | 'local' | null>(null);

  const todayAvail = useMemo(
    () => computeDayAvailability({ dateKey: todayKey, rota }),
    [todayKey, rota]
  );
  const todayShiftLabel = resolveShiftDef(rota.settings, todayAvail.shiftType).label;

  const upcomingDays = useMemo(() => {
    const rows = [];
    for (let offset = 1; offset <= 7; offset++) {
      const dateKey = addDaysToDateKey(todayKey, offset);
      const avail = computeDayAvailability({ dateKey, rota });
      const shiftLabel = resolveShiftDef(rota.settings, avail.shiftType).label;
      const existingTaskCount = allTasks.filter(
        (t) => t.scheduledDate === dateKey && !t.completed
      ).length;
      const [y, mo, d] = dateKey.split('-').map(Number);
      const dt = new Date(y, (mo || 1) - 1, d || 1);
      const dayLabel = dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      rows.push({
        dateKey,
        dayLabel,
        shiftLabel,
        freeMinutes: avail.remainingMinutes,
        existingTaskCount,
      });
    }
    return rows;
  }, [todayKey, rota, allTasks]);

  const taskById = useMemo(
    () => new Map(pendingTasks.map((t) => [t.id, t])),
    [pendingTasks]
  );

  const handleGenerateAI = async () => {
    if (pendingTasks.length === 0 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await requestLightenDay({
        todayKey,
        energyLevel: energy,
        todayShiftLabel,
        pendingTasks: pendingTasks.map((t) => ({
          id: t.id,
          title: t.title,
          difficulty: t.difficulty,
          category: t.primaryStat ?? (t.goalId === 'side_quest' ? 'Side' : 'Goal'),
          isGoalTask: Boolean(t.goalId && t.goalId !== 'side_quest'),
          isHabit: Boolean(t.habitId),
        })),
        upcomingDays,
        uid,
      });
      onQuotaUpdated?.({
        quotaUsed: res.quotaUsed,
        quotaRemaining: res.quotaRemaining,
        dailyLimit: res.dailyLimit,
      });
      setPlan(res.data);
      setPlanSource('ai');
    } catch (err) {
      setError(err instanceof Error ? err.message : '[SYSTEM] Could not run AI rebalance.');
    } finally {
      setLoading(false);
    }
  };

  const handleLocalRebalance = () => {
    setError(null);
    setPlan(
      buildLocalRotaLightenPlan({
        pendingTasks,
        upcomingDays,
        energyLevel: energy,
      })
    );
    setPlanSource('local');
  };

  const handleApply = async () => {
    if (!plan || applying) return;
    setApplying(true);
    try {
      await onApplyPlan(plan);
      setPlan(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply rebalance plan.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <AnimatedModalShell open={open} onClose={onClose} maxWidthClass="max-w-lg">
      <div className="rounded-2xl border border-slate-700/80 bg-[#080f1e] p-5 space-y-4 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.9)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Feather className="w-4 h-4 text-sky-400 shrink-0" />
              <h2 className="font-display text-base font-semibold text-slate-100">
                Lighten Today
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Protect recovery and your streak. Today: {todayShiftLabel} · {pendingTasks.length} pending.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Lighten Today"
            className="w-9 h-9 -mr-1.5 -mt-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Energy Selector */}
        <div className="grid grid-cols-3 gap-2">
          {ENERGY_OPTIONS.map((opt) => {
            const active = energy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setEnergy(opt.id);
                  setPlan(null);
                }}
                className={cn(
                  'min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer',
                  active
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                )}
              >
                <span className="block text-xs font-semibold whitespace-nowrap">{opt.label}</span>
                <span className="block text-[10px] text-slate-400 mt-0.5 leading-snug">
                  {opt.hint}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateAI}
            disabled={loading || pendingTasks.length === 0}
            className="flex-1 min-h-[44px] px-4 rounded-xl system-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{loading ? 'Analyzing rota & quests...' : 'Smart AI Rebalance'}</span>
          </button>
          <button
            type="button"
            onClick={handleLocalRebalance}
            disabled={loading || pendingTasks.length === 0}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-700 bg-slate-900/80 hover:border-slate-600 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            Instant Rota Shift
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Plan Preview */}
        {plan && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-3 max-h-[45vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-sky-200">{plan.headline}</p>
              <span className="text-[10px] font-mono uppercase text-slate-500 shrink-0">
                {planSource === 'ai' ? 'AI Plan' : 'Local Rota'}
              </span>
            </div>

            {plan.keepIds.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                  Keep Today ({plan.keepIds.length})
                </p>
                {plan.keepIds.map((id) => {
                  const task = taskById.get(id);
                  if (!task) return null;
                  return (
                    <div key={id} className="text-xs text-slate-200 py-1 border-b border-slate-800/60 last:border-0">
                      {task.title} <span className="text-slate-500 font-mono">({task.difficulty})</span>
                    </div>
                  );
                })}
              </div>
            )}

            {plan.shrinks.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
                  Shrink Today ({plan.shrinks.length})
                </p>
                {plan.shrinks.map((s) => {
                  const task = taskById.get(s.taskId);
                  if (!task) return null;
                  return (
                    <div key={s.taskId} className="py-1 border-b border-slate-800/60 last:border-0 space-y-0.5">
                      <p className="text-xs text-slate-100">
                        {s.newTitle} <span className="text-amber-300 font-mono">({s.newDifficulty})</span>
                      </p>
                      <p className="text-[11px] text-slate-400">{s.reason}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {plan.deferrals.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                  Move to Lighter Days ({plan.deferrals.length})
                </p>
                {plan.deferrals.map((d) => {
                  const task = taskById.get(d.taskId);
                  if (!task) return null;
                  return (
                    <div key={d.taskId} className="py-1 border-b border-slate-800/60 last:border-0 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-200 truncate">{task.title}</p>
                        <p className="text-[11px] text-slate-400">{d.reason}</p>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-sky-300 inline-flex items-center gap-1 shrink-0">
                        <ArrowRight className="w-3 h-3" />
                        {d.newDateKey}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {plan && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 rounded-xl text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={applying}
              className="min-h-[40px] px-4 rounded-xl system-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>Apply Rebalance</span>
            </button>
          </div>
        )}
      </div>
    </AnimatedModalShell>
  );
};
