import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  RefreshCw,
  Sun,
  Sunrise,
  Moon,
  X,
} from 'lucide-react';
import { DailyPlanPayload } from '../lib/aiClient';
import { DailyTask } from '../lib/systemEngine';

interface TodayAiPlanCardProps {
  plan: DailyPlanPayload;
  tasks: DailyTask[];
  applied: boolean;
  loading?: boolean;
  onApplyPlan: () => Promise<void>;
  onRegenerate: () => Promise<void>;
  onDismiss: () => void;
}

const PERIOD_META = {
  morning: { label: 'Morning', icon: Sunrise, accent: 'text-amber-300' },
  afternoon: { label: 'Afternoon', icon: Sun, accent: 'text-sky-300' },
  evening: { label: 'Evening', icon: Moon, accent: 'text-violet-300' },
} as const;

export const TodayAiPlanCard: React.FC<TodayAiPlanCardProps> = ({
  plan,
  tasks,
  applied,
  loading = false,
  onApplyPlan,
  onRegenerate,
  onDismiss,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [applying, setApplying] = useState(false);

  const taskMap = useMemo(() => {
    const m = new Map<string, DailyTask>();
    for (const t of tasks) m.set(t.id, t);
    return m;
  }, [tasks]);

  const grouped = useMemo(() => {
    const periods: Array<'morning' | 'afternoon' | 'evening'> = [
      'morning',
      'afternoon',
      'evening',
    ];
    return periods
      .map((period) => ({
        period,
        items: plan.blocks
          .filter((b) => b.period === period)
          .map((b) => ({ block: b, task: taskMap.get(b.taskId) }))
          .filter((entry) => Boolean(entry.task)),
      }))
      .filter((g) => g.items.length > 0);
  }, [plan.blocks, taskMap]);

  const activeDeferrals = useMemo(
    () =>
      plan.deferrals
        .map((d) => ({ deferral: d, task: taskMap.get(d.taskId) }))
        .filter((entry) => Boolean(entry.task)),
    [plan.deferrals, taskMap]
  );

  const handleApply = async () => {
    if (applying) return;
    setApplying(true);
    try {
      await onApplyPlan();
    } finally {
      setApplying(false);
    }
  };

  return (
    <section
      aria-label="AI Daily Plan"
      className="rounded-2xl border border-sky-500/30 bg-[#091020] overflow-hidden"
    >
      <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarClock className="w-4 h-4 text-sky-300 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-sky-100 truncate">
              AI Daily Plan
            </h3>
            <p className="text-[11px] text-slate-400 truncate">{plan.summary}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void onRegenerate()}
            disabled={loading || applying}
            aria-label="Regenerate daily plan"
            title="Re-plan today"
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-sky-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand daily plan' : 'Collapse daily plan'}
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss daily plan"
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 space-y-3.5">
          {grouped.map(({ period, items }) => {
            const meta = PERIOD_META[period];
            const Icon = meta.icon;
            return (
              <div key={period} className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                  <Icon className={`w-3.5 h-3.5 ${meta.accent}`} />
                  <span>{meta.label}</span>
                </div>
                <div className="space-y-1.5">
                  {items.map(({ block, task }) => (
                    <div
                      key={block.taskId}
                      className="rounded-xl border border-slate-800/85 bg-[#060a14] px-3 py-2 flex items-start justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-medium truncate ${
                            task?.completed ? 'line-through text-slate-500' : 'text-slate-100'
                          }`}
                        >
                          {task?.title}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{block.reason}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-sky-300 shrink-0">
                        <Clock className="w-3 h-3" />
                        {block.timeSlotLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {activeDeferrals.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-slate-800/70">
              <p className="text-[11px] font-semibold text-amber-300">
                Suggested to move off today ({activeDeferrals.length})
              </p>
              <div className="space-y-1.5">
                {activeDeferrals.map(({ deferral, task }) => (
                  <div
                    key={deferral.taskId}
                    className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="text-slate-200 font-medium truncate">{task?.title}</p>
                      <p className="text-[11px] text-slate-400 truncate">{deferral.reason}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-amber-200 shrink-0">
                      <ArrowRight className="w-3 h-3" />
                      {deferral.newDateKey}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {applied ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                <Check className="w-4 h-4" />
                Time blocks applied to your tasks
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleApply()}
                disabled={applying}
                className="w-full min-h-[42px] rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {applying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {applying
                    ? 'Applying plan...'
                    : activeDeferrals.length > 0
                      ? 'Apply Time Slots & Deferrals'
                      : 'Apply Time Slots'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
