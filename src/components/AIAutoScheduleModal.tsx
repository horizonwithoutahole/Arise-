import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Loader2,
  RefreshCw,
  Wand2,
  X,
} from 'lucide-react';
import {
  AIQuotaSnapshot,
  AutoScheduleMove,
  AutoSchedulePayload,
  requestAutoSchedule,
} from '../lib/aiClient';
import { DailyTask, Goal } from '../lib/systemEngine';

interface UpcomingDayCapacity {
  dateKey: string;
  dayLabel: string;
  shiftLabel: string;
  freeMinutes: number;
  existingTaskCount: number;
}

interface AIAutoScheduleModalProps {
  open: boolean;
  onClose: () => void;
  todayKey: string;
  tasks: DailyTask[];
  goals: Goal[];
  upcomingDays: UpcomingDayCapacity[];
  uid?: string | null;
  onApplyMoves: (moves: AutoScheduleMove[]) => Promise<void>;
  onQuotaUpdated?: (quota: AIQuotaSnapshot) => void;
}

export const AIAutoScheduleModal: React.FC<AIAutoScheduleModalProps> = ({
  open,
  onClose,
  todayKey,
  tasks,
  goals,
  upcomingDays,
  uid,
  onApplyMoves,
  onQuotaUpdated,
}) => {
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [plan, setPlan] = useState<AutoSchedulePayload | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const taskById = React.useMemo(() => {
    const map = new Map<string, DailyTask>();
    for (const t of tasks) map.set(t.id, t);
    return map;
  }, [tasks]);

  const goalById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const g of goals) map.set(g.id, g.title);
    return map;
  }, [goals]);

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);
    setPlan(null);
    try {
      const horizonEnd = upcomingDays[upcomingDays.length - 1]?.dateKey ?? todayKey;
      const candidateTasks = tasks
        .filter(
          (t) =>
            !t.completed &&
            !t.isRecoveryQuest &&
            !t.habitId &&
            t.scheduledDate <= horizonEnd
        )
        .slice(0, 45)
        .map((t) => ({
          id: t.id,
          title: t.title,
          scheduledDate: t.scheduledDate,
          difficulty: t.difficulty,
          minutes: t.estimatedMinutes ?? 30,
          pinned: Boolean(t.pinned),
          isHabit: Boolean(t.habitId),
          goalTitle: t.goalId ? goalById.get(t.goalId) : undefined,
        }));

      if (candidateTasks.length === 0) {
        setPlan({
          summary: 'No unpinned pending quests in the next 14 days need rescheduling.',
          moves: [],
        });
        setSelectedIds([]);
        return;
      }

      const res = await requestAutoSchedule({
        todayKey,
        tasks: candidateTasks,
        upcomingDays,
        uid,
      });

      onQuotaUpdated?.({
        quotaUsed: res.quotaUsed,
        quotaRemaining: res.quotaRemaining,
        dailyLimit: res.dailyLimit,
      });

      setPlan(res.data);
      setSelectedIds(res.data.moves.map((m) => m.taskId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to optimize schedule right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void runAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const toggleMove = (taskId: string) => {
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleApply = async () => {
    if (!plan || selectedIds.length === 0 || applying) return;
    const chosen = plan.moves.filter((m) => selectedIds.includes(m.taskId));
    if (chosen.length === 0) return;
    setApplying(true);
    setError(null);
    try {
      await onApplyMoves(chosen);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save schedule updates.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="AI Calendar Auto-Scheduler"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#02050c]/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="relative z-10 w-full md:max-w-xl max-h-[86dvh] rounded-t-3xl md:rounded-2xl border-t md:border border-slate-800 bg-[#080d19] shadow-[0_24px_64px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
          >
            <div className="pt-2.5 pb-1 md:hidden flex justify-center shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-slate-700" aria-hidden="true" />
            </div>

            <div className="px-4 pt-2 pb-3 md:pt-4 border-b border-slate-800/85 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/35 flex items-center justify-center shrink-0">
                  <Wand2 className="w-4 h-4 text-violet-300" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-100 truncate">
                    AI Auto-Schedule (Next 14 Days)
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    Balances quests around your painted shifts &amp; free windows
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void runAnalysis()}
                  disabled={loading || applying}
                  aria-label="Re-analyze schedule"
                  className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close auto-scheduler"
                  className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loading ? (
                <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="w-6 h-6 text-violet-300 animate-spin" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-200">
                      Scanning shifts and upcoming quests...
                    </p>
                    <p className="text-xs text-slate-400">
                      Pinned tasks and habits will stay untouched.
                    </p>
                  </div>
                </div>
              ) : error ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                  {error}
                </div>
              ) : plan ? (
                <>
                  <div className="rounded-xl border border-violet-500/25 bg-violet-500/8 px-3.5 py-2.5 text-xs text-slate-200 leading-relaxed">
                    {plan.summary}
                  </div>

                  {plan.moves.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-[#0b1222] p-6 text-center space-y-1.5">
                      <CalendarClock className="w-5 h-5 text-emerald-300 mx-auto" />
                      <p className="text-sm font-medium text-slate-200">
                        Your next 2 weeks are already well-balanced.
                      </p>
                      <p className="text-xs text-slate-400">
                        No conflicts with 24h calls, night shifts, or overloaded days were found.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {plan.moves.map((move) => {
                        const task = taskById.get(move.taskId);
                        const checked = selectedIds.includes(move.taskId);
                        return (
                          <label
                            key={move.taskId}
                            className={`flex items-start gap-3 rounded-xl border p-3 transition-colors cursor-pointer ${
                              checked
                                ? 'border-violet-400/40 bg-violet-500/10'
                                : 'border-slate-800 bg-[#060a14] opacity-65'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleMove(move.taskId)}
                              className="mt-0.5 h-4 w-4 rounded accent-violet-400 shrink-0"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-sm font-medium text-slate-100 truncate">
                                {task?.title || move.taskId}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums text-violet-200">
                                <span className="text-slate-400">{move.fromDate}</span>
                                <ArrowRight className="w-3 h-3 text-violet-300" />
                                <span className="font-semibold text-sky-200">{move.toDate}</span>
                                {move.timeSlotLabel && (
                                  <>
                                    <span className="text-slate-600">·</span>
                                    <span className="text-slate-300">{move.timeSlotLabel}</span>
                                  </>
                                )}
                              </div>
                              <p className="text-xs text-slate-400 leading-snug">{move.reason}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {plan && plan.moves.length > 0 && (
              <div className="p-4 border-t border-slate-800/85 bg-[#060a14] flex items-center justify-between gap-3 shrink-0">
                <span className="text-xs text-slate-400 tabular-nums">
                  {selectedIds.length} of {plan.moves.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => void handleApply()}
                  disabled={applying || selectedIds.length === 0}
                  className="min-h-[44px] px-4 rounded-xl bg-violet-400 hover:bg-violet-300 disabled:opacity-45 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {applying ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>{applying ? 'Applying...' : `Apply ${selectedIds.length} Moves`}</span>
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
