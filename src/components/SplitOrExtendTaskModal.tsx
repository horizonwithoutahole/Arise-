import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Scissors, Sparkles, X } from 'lucide-react';
import {
  calculateTaskReward,
  DailyTask,
  DIFFICULTY_TABLE,
  getStatXpForDifficulty,
  Goal,
  TaskDifficulty,
} from '../lib/systemEngine';
import {
  buildSplitTaskSessions,
  formatShortDateLabel,
  getHigherDifficulty,
  getRegularRankOptions,
  getSuggestedSplitDifficulty,
  SplitTaskSessionDraft,
} from '../lib/goalRescheduleUtils';
import { AnimatedModalShell, IconActionButton, TactileButton } from './MotionPrimitives';

interface SplitOrExtendTaskModalProps {
  task: DailyTask | null;
  parentGoal?: Goal;
  todayKey: string;
  currentStreak: number;
  isPenaltyActive: boolean;
  onClose: () => void;
  onSplitTask: (task: DailyTask, sessions: SplitTaskSessionDraft[]) => Promise<void>;
  onExtendTask: (
    task: DailyTask,
    patch: { title: string; difficulty: TaskDifficulty }
  ) => Promise<void>;
}

type ModalMode = 'split' | 'time';

export const SplitOrExtendTaskModal: React.FC<SplitOrExtendTaskModalProps> = ({
  task,
  parentGoal,
  todayKey,
  currentStreak,
  isPenaltyActive,
  onClose,
  onSplitTask,
  onExtendTask,
}) => {
  const rankOptions = useMemo(() => getRegularRankOptions(), []);
  const [mode, setMode] = useState<ModalMode>('split');
  const [parts, setParts] = useState<number>(2);
  const [scheduleMode, setScheduleMode] = useState<'same_day' | 'spread_days'>('same_day');
  const [sessionDifficulty, setSessionDifficulty] = useState<TaskDifficulty>('D');
  const [extendDifficulty, setExtendDifficulty] = useState<TaskDifficulty>('B');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setMode('split');
    setParts(2);
    setScheduleMode('same_day');
    setSessionDifficulty(getSuggestedSplitDifficulty(task.difficulty, 2));
    setExtendDifficulty(getHigherDifficulty(task.difficulty));
    setCustomTitle(task.title);
    setSaving(false);
  }, [task]);

  const sessionPreview = useMemo(() => {
    if (!task) return [];
    return buildSplitTaskSessions({
      task,
      parts,
      scheduleMode,
      sessionDifficulty,
      todayKey,
    });
  }, [task, parts, scheduleMode, sessionDifficulty, todayKey]);

  const currentRankCfg = task ? DIFFICULTY_TABLE[task.difficulty] : null;
  const extendPreview = calculateTaskReward(extendDifficulty, currentStreak, isPenaltyActive);
  const extendStatXp = getStatXpForDifficulty(extendDifficulty);

  const handlePartsChange = (nextParts: number) => {
    if (!task) return;
    setParts(nextParts);
    setSessionDifficulty(getSuggestedSplitDifficulty(task.difficulty, nextParts));
  };

  const handleConfirmSplit = async () => {
    if (!task || sessionPreview.length < 2) return;
    setSaving(true);
    try {
      await onSplitTask(task, sessionPreview);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmExtend = async () => {
    if (!task) return;
    setSaving(true);
    try {
      const nextTitle = customTitle.trim() || task.title;
      await onExtendTask(task, {
        title: nextTitle,
        difficulty: extendDifficulty,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModalShell
      open={Boolean(task)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      zIndexClass="z-[60]"
      ariaLabel="Adjust Quest Sessions"
    >
      {task && currentRankCfg && (
      <div className="w-full max-h-[92dvh] overflow-y-auto overscroll-contain system-panel-active rounded-t-3xl md:rounded-2xl p-5 sm:p-6 pb-safe-sheet space-y-5">
        <div className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-1.5 mb-1" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-100">
              Adjust Quest Sessions
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {task.title} · {task.difficulty}-Rank ({currentRankCfg.estimatedMinutes})
            </p>
          </div>
          <IconActionButton
            kick="spin"
            onClick={onClose}
            aria-label="Close session adjustment"
            className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 shrink-0"
          >
            <X className="w-5 h-5" />
          </IconActionButton>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-slate-800 bg-slate-950/75">
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'split'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/45 shadow-[0_0_16px_-6px_rgba(56,189,248,0.5)]'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split into Sessions</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('time')}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'time'
                ? 'bg-purple-500/20 text-purple-200 border border-purple-400/45 shadow-[0_0_16px_-6px_rgba(168,85,247,0.5)]'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Increase Time</span>
          </button>
        </div>

        {mode === 'split' ? (
          <div className="space-y-4">
            {/* Number of Sessions */}
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Number of Sessions
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handlePartsChange(n)}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold font-mono transition-all cursor-pointer ${
                      parts === n
                        ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {n} Sessions
                  </button>
                ))}
              </div>
            </div>

            {/* Schedule Placement */}
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
                When to Schedule
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScheduleMode('same_day')}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    scheduleMode === 'same_day'
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Same Day ({formatShortDateLabel(task.scheduledDate < todayKey ? todayKey : task.scheduledDate, todayKey)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleMode('spread_days')}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    scheduleMode === 'spread_days'
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                  <span>Spread Across {parts}d</span>
                </button>
              </div>
            </div>

            {/* Time / Rank per Session */}
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Time Allocated per Session
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {rankOptions.map((opt) => (
                  <button
                    key={opt.rank}
                    type="button"
                    onClick={() => setSessionDifficulty(opt.rank)}
                    className={`min-h-[52px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                      sessionDifficulty === opt.rank
                        ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold">{opt.rank}</span>
                    <span className="text-[10px] leading-tight">{opt.minutesRange}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Preview */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                Session Preview ({sessionPreview.length})
              </p>
              <div className="space-y-1.5">
                {sessionPreview.map((s, idx) => (
                  <div
                    key={`${idx}_${s.title}`}
                    className="rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 flex items-start justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-100 break-words min-w-0">{s.title}</span>
                    <span className="font-mono text-sky-300 shrink-0 whitespace-nowrap">
                      {formatShortDateLabel(s.scheduledDate, todayKey)} · {s.difficulty}
                    </span>
                  </div>
                ))}
              </div>
              {parentGoal && (
                <p className="text-[11px] text-slate-400 pt-1">
                  Updates <span className="text-slate-200">{parentGoal.title}</span> total steps by +{parts - 1} so your goal progress bar stays accurate.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <TactileButton
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-slate-700 text-slate-300 text-sm font-medium hover:bg-slate-800/60 cursor-pointer"
              >
                Cancel
              </TactileButton>
              <TactileButton
                lift
                disabled={saving}
                onClick={handleConfirmSplit}
                className="min-h-[44px] px-5 rounded-xl system-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Splitting...' : `Split into ${parts} Sessions`}
              </TactileButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Quest Title
              </label>
              <input
                type="text"
                value={customTitle}
                maxLength={160}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/75 px-3.5 text-base sm:text-sm text-slate-100 focus:outline-none focus:border-purple-400"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400">
                New Time Block / Difficulty Rank
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {rankOptions.map((opt) => {
                  const reward = calculateTaskReward(opt.rank, currentStreak, isPenaltyActive);
                  const active = extendDifficulty === opt.rank;
                  return (
                    <button
                      key={opt.rank}
                      type="button"
                      onClick={() => setExtendDifficulty(opt.rank)}
                      className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-purple-400/65 bg-purple-500/20 text-purple-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <p className="font-mono text-xs font-bold">
                          {opt.rank}-Rank · {opt.minutesRange}
                        </p>
                        <p className="text-[11px] text-slate-400">{opt.label} Session</p>
                      </div>
                      <span className="font-mono text-[11px] text-sky-300 shrink-0">
                        +{reward.xp} XP
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-3.5 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
              <span>
                Updated Reward: <strong className="text-sky-300">+{extendPreview.xp} XP</strong> · +{extendStatXp} Stat XP
              </span>
              <span className="text-slate-400">
                {DIFFICULTY_TABLE[extendDifficulty].estimatedMinutes}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <TactileButton
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-slate-700 text-slate-300 text-sm font-medium hover:bg-slate-800/60 cursor-pointer"
              >
                Cancel
              </TactileButton>
              <TactileButton
                lift
                disabled={saving}
                onClick={handleConfirmExtend}
                className="min-h-[44px] px-5 rounded-xl system-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Updating...' : 'Save Time Allocation'}
              </TactileButton>
            </div>
          </div>
        )}
      </div>
      )}
    </AnimatedModalShell>
  );
};
