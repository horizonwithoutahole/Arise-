import React, { useMemo, useState } from 'react';
import {
  CalendarArrowUp,
  CheckCircle2,
  Circle,
  Loader2,
  MoonStar,
  Scissors,
  ShieldAlert,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  calculateTaskReward,
  DailyTask,
  DIFFICULTY_TABLE,
  Goal,
} from '../lib/systemEngine';
import { EvaluationResultPayload } from '../lib/aiClient';
import {
  formatShortDateLabel,
  getShiftDayOptions,
  isLongTermGoalTask,
} from '../lib/goalRescheduleUtils';
import { AnimatedModalShell, IconActionButton, TactileButton } from './MotionPrimitives';

interface EndOfDayCheckInModalProps {
  open: boolean;
  onClose: () => void;
  todayKey: string;
  todayTasks: DailyTask[];
  overdueGoalTasks: DailyTask[];
  goals: Goal[];
  currentStreak: number;
  streakShields: number;
  isPenaltyActive: boolean;
  aiBusy: boolean;
  aiQuotaReached: boolean;
  onRequestEvaluation: () => Promise<EvaluationResultPayload>;
  onCompleteTask: (task: DailyTask) => Promise<void>;
  onShiftTask: (task: DailyTask, targetDateKey: string) => Promise<void>;
  onShiftTasksBulk?: (updates: Array<{ taskId: string; scheduledDate: string }>) => Promise<void>;
  onOpenSplitTask?: (task: DailyTask) => void;
}

export const EndOfDayCheckInModal: React.FC<EndOfDayCheckInModalProps> = ({
  open,
  onClose,
  todayKey,
  todayTasks,
  overdueGoalTasks,
  goals,
  currentStreak,
  streakShields,
  isPenaltyActive,
  aiBusy,
  aiQuotaReached,
  onRequestEvaluation,
  onCompleteTask,
  onShiftTask,
  onShiftTasksBulk,
  onOpenSplitTask,
}) => {
  const [evaluation, setEvaluation] = useState<EvaluationResultPayload | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [activeShiftTaskId, setActiveShiftTaskId] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [bulkShifting, setBulkShifting] = useState(false);

  const shiftDays = useMemo(() => getShiftDayOptions(todayKey, 6), [todayKey]);

  const remaining = todayTasks.filter((t) => !t.completed);
  const completedCount = todayTasks.filter((t) => t.completed).length;
  const xpAtRisk = Math.min(
    600,
    remaining.reduce((sum, t) => sum + DIFFICULTY_TABLE[t.difficulty].penaltyXpLoss, 0)
  );

  const handleEvaluate = async () => {
    if (aiQuotaReached) {
      setEvalError('[SYSTEM] Daily AI quota reached.');
      return;
    }
    setEvalError(null);
    setEvalLoading(true);
    try {
      const result = await onRequestEvaluation();
      setEvaluation(result);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : '[SYSTEM] Unable to run evaluation.');
    } finally {
      setEvalLoading(false);
    }
  };

  const handleShiftOne = async (task: DailyTask, targetDateKey: string) => {
    setBusyTaskId(task.id);
    try {
      await onShiftTask(task, targetDateKey);
      setActiveShiftTaskId(null);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleSpreadOverdueAcrossWeek = async () => {
    if (!onShiftTasksBulk || overdueGoalTasks.length === 0) return;
    setBulkShifting(true);
    try {
      const updates = overdueGoalTasks.map((task, idx) => ({
        taskId: task.id,
        scheduledDate: shiftDays[idx % shiftDays.length].dateKey,
      }));
      await onShiftTasksBulk(updates);
      setActiveShiftTaskId(null);
    } finally {
      setBulkShifting(false);
    }
  };

  const renderShiftRow = (task: DailyTask, isOverdue: boolean) => {
    const parentGoal = goals.find((g) => g.id === task.goalId);
    const isGoalTask = isLongTermGoalTask(task, goals);
    const reward = calculateTaskReward(task.difficulty, currentStreak, isPenaltyActive);
    const missPenalty = DIFFICULTY_TABLE[task.difficulty].penaltyXpLoss;
    const isShiftOpen = activeShiftTaskId === task.id;
    const isBusy = busyTaskId === task.id;

    return (
      <div key={task.id} className="p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onCompleteTask(task)}
              aria-label={`Log completion for ${task.title}`}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-sky-400 hover:bg-sky-500/15 transition-colors shrink-0 -mt-1 -ml-1.5 cursor-pointer"
            >
              <Circle className="w-6 h-6" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-100 line-clamp-2 break-words">
                {task.title}
              </p>
              <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                {isOverdue && (
                  <span className="text-amber-300 font-semibold">
                    Missed {formatShortDateLabel(task.scheduledDate, todayKey)}
                  </span>
                )}
                {isGoalTask && parentGoal && (
                  <span className="inline-flex items-center gap-1 text-purple-300 truncate max-w-[160px]">
                    <Target className="w-3 h-3 shrink-0" />
                    <span className="truncate">{parentGoal.title}</span>
                  </span>
                )}
                <span className="text-sky-300">{task.difficulty}-Rank</span>
                <span>+{reward.xp} XP</span>
                {!isOverdue && <span className="text-rose-400">Miss: -{missPenalty} XP</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onOpenSplitTask && (
              <button
                type="button"
                onClick={() => onOpenSplitTask(task)}
                aria-label={`Split or adjust time for ${task.title}`}
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 hover:text-sky-200 hover:border-sky-400/40 transition-colors cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setActiveShiftTaskId(isShiftOpen ? null : task.id)}
              className={`min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isShiftOpen
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                  : isOverdue
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-slate-700/80 bg-slate-900/70 text-sky-200 hover:border-sky-400/45 hover:bg-sky-500/15'
              }`}
            >
              <CalendarArrowUp className="w-3.5 h-3.5" />
              <span>Shift</span>
            </button>
          </div>
        </div>

        {isShiftOpen && (
          <div className="pl-[38px] space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Move to another day this week
            </p>
            <div className="flex flex-wrap gap-1.5">
              {shiftDays.map((day) => (
                <button
                  key={day.dateKey}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleShiftOne(task, day.dateKey)}
                  className="min-h-[40px] px-2.5 py-1 rounded-lg border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/25 text-xs text-sky-100 transition-colors cursor-pointer flex flex-col items-center leading-tight"
                >
                  <span className="font-semibold">{day.label}</span>
                  <span className="text-[10px] font-mono text-sky-300/85">{day.subLabel}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <AnimatedModalShell
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      ariaLabel="End-of-Day Progress Check-In"
    >
      <div className="w-full max-h-[92dvh] overflow-y-auto overscroll-contain system-panel-active rounded-t-3xl md:rounded-2xl p-5 sm:p-6 pb-safe-sheet space-y-5">
        <div className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-1.5 mb-1" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center shrink-0">
              <MoonStar className="w-5 h-5 text-purple-300" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-100">
                End-of-Day Progress Check-In
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                {completedCount}/{todayTasks.length} quests logged today · Streak: {currentStreak}d
              </p>
            </div>
          </div>

          <IconActionButton
            kick="spin"
            onClick={onClose}
            aria-label="Close end-of-day check-in"
            className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 shrink-0"
          >
            <X className="w-5 h-5" />
          </IconActionButton>
        </div>

        {/* System End-of-Day Log */}
        <div className="rounded-xl border border-sky-400/25 bg-slate-950/65 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-mono uppercase tracking-wider text-sky-300">
              End-of-Day System Log
            </span>
            <button
              type="button"
              disabled={evalLoading || aiBusy || aiQuotaReached}
              onClick={handleEvaluate}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 text-sky-200 text-xs font-semibold hover:bg-sky-500/25 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {evalLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Logging...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Run End-of-Day Log</span>
                </>
              )}
            </button>
          </div>

          {aiQuotaReached && !evalError && (
            <p className="text-xs font-mono text-amber-200">[SYSTEM] Daily AI quota reached.</p>
          )}

          {evalError && <p className="text-xs font-mono text-rose-300">{evalError}</p>}

          {evaluation && (
            <div className="space-y-2.5 text-xs font-mono text-slate-200 leading-relaxed">
              <p className="text-sky-200">{evaluation.verdict}</p>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-1.5">
                <p className="text-slate-300">
                  <span className="text-purple-300">Weakest Point:</span>{' '}
                  {evaluation.weakest_point}
                </p>
                <p className="text-slate-300">
                  <span className="text-sky-300">Difficulty Change:</span>{' '}
                  <span
                    className={
                      evaluation.difficulty_change === 1
                        ? 'text-emerald-300 font-semibold'
                        : evaluation.difficulty_change === -1
                          ? 'text-rose-300 font-semibold'
                          : 'text-slate-300'
                    }
                  >
                    {evaluation.difficulty_change === 1
                      ? '+1 Rank Tier (All quests completed)'
                      : evaluation.difficulty_change === -1
                        ? '-1 Rank Tier (2+ quests missed)'
                        : '0 (Unchanged)'}
                  </span>
                  {evaluation.difficulty_change !== 0 && (
                    <span className="text-slate-400">
                      {evaluation.alreadyAppliedToday
                        ? ' · Already applied today'
                        : typeof evaluation.appliedShiftedCount === 'number'
                          ? ` · Applied to ${evaluation.appliedShiftedCount} upcoming quest(s)`
                          : ''}
                    </span>
                  )}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Missed Long-Term Goal Tasks (earlier days) */}
        {overdueGoalTasks.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarArrowUp className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-xs font-mono uppercase tracking-wider text-amber-200 font-semibold">
                  Missed Goal Tasks ({overdueGoalTasks.length})
                </span>
              </div>
              {onShiftTasksBulk && (
                <button
                  type="button"
                  disabled={bulkShifting}
                  onClick={handleSpreadOverdueAcrossWeek}
                  className="min-h-[36px] px-3 rounded-lg border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {bulkShifting ? 'Shifting...' : 'Spread Across This Week'}
                </button>
              )}
            </div>
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/15 divide-y divide-amber-500/20">
              {overdueGoalTasks.map((task) => renderShiftRow(task, true))}
            </div>
          </div>
        )}

        {/* Today's Incomplete Quests */}
        {remaining.length === 0 ? (
          <div className="rounded-xl border border-sky-400/35 bg-sky-950/35 p-5 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-sky-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-100">
              All Daily Quests Cleared
            </p>
            <p className="text-xs text-slate-300">
              {overdueGoalTasks.length > 0
                ? 'Today is clear — shift any missed long-term goal tasks above to stay on track.'
                : 'Your streak is safe for today with zero missed-task penalties.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 flex items-start gap-3">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-100/90 leading-relaxed">
                <span>
                  {remaining.length} incomplete quest{remaining.length > 1 ? 's' : ''} remaining today.{' '}
                </span>
                {streakShields > 0 ? (
                  <span>
                    Missing them will consume 1 Streak Shield ({streakShields} held), or shift a goal task to another day this week.
                  </span>
                ) : (
                  <span>
                    Missing them at rollover will deduct{' '}
                    <strong className="font-mono text-rose-300">-{xpAtRisk} XP</strong>, or shift a goal task to another day this week.
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 divide-y divide-slate-800/80">
              {remaining.map((task) => renderShiftRow(task, false))}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <TactileButton
            lift
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl system-btn-primary font-semibold text-sm transition-all cursor-pointer"
          >
            Done Logging
          </TactileButton>
        </div>
      </div>
    </AnimatedModalShell>
  );
};
