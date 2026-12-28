import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Clock,
  Flame,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  ShieldAlert,
  Sun,
  Sunrise,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_KEYS,
  AttributeKey,
  DailyTask,
  DIFFICULTY_TABLE,
  Goal,
  QuestType,
  TaskDifficulty,
} from '../lib/systemEngine';
import {
  computeHabit7DayHistory,
  computeWeeklyHabitReview,
  DAY_OF_WEEK_LABELS,
  formatHabitScheduleLabel,
  getNextTimeOfDay,
  HABIT_SCHEDULE_LABELS,
  HABIT_SHIFT_POLICY_LABELS,
  HABIT_TIME_OF_DAY_LABELS,
  HABIT_TIME_OF_DAY_ORDER,
  HabitScheduleMode,
  HabitShiftPolicy,
  HabitTimeOfDay,
  RecurringHabit,
  sanitizeHabitId,
  shouldHabitRunOnDate,
} from '../lib/habits';
import {
  FRICTION_REASON_META,
  getHabitTriggerCue,
  HabitFrictionReason,
  recordHabitFriction,
  setHabitTriggerCue,
} from '../lib/aiMemory';
import { ShiftRotaState } from '../lib/shiftRotaEngine';
import { SharedPartnerItem } from '../lib/partnerStore';
import { addDaysToDateKey } from '../lib/goalRescheduleUtils';
import { AnimatedModalShell, IconActionButton, TactileButton } from './MotionPrimitives';
import { snappySpring } from '../lib/motionPresets';
import { cn } from '../lib/cn';

interface RecurringHabitsModalProps {
  open: boolean;
  onClose: () => void;
  habits: RecurringHabit[];
  tasks?: DailyTask[];
  goals: Goal[];
  rota: ShiftRotaState;
  selectedDate: string;
  todayKey?: string;
  embedded?: boolean;
  onSaveHabit: (habit: RecurringHabit) => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
  onCompleteHabitToday?: (habit: RecurringHabit) => Promise<void>;
  isPaired?: boolean;
  partnerName?: string | null;
  currentUid?: string | null;
  partnerUid?: string | null;
  sharedHabits?: SharedPartnerItem[];
  onCreateSharedHabit?: (draft: {
    title: string;
    difficulty: TaskDifficulty;
    primaryStat?: AttributeKey;
    scheduleMode: HabitScheduleMode;
    customDays: number[];
    timeOfDay: HabitTimeOfDay;
  }) => Promise<void>;
  onCompleteSharedHabitToday?: (item: SharedPartnerItem) => Promise<void>;
  onDeleteSharedHabit?: (itemId: string) => Promise<void>;
}

const DIFFICULTIES: TaskDifficulty[] = ['E', 'D', 'C', 'B', 'A'];

const TIME_GROUP_ICONS: Record<HabitTimeOfDay, React.FC<{ className?: string }>> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Moon,
  anytime: Clock,
};

const TIME_GROUP_ACCENT: Record<HabitTimeOfDay, string> = {
  morning: 'text-amber-300',
  afternoon: 'text-sky-300',
  evening: 'text-violet-300',
  anytime: 'text-slate-400',
};

export const RecurringHabitsModal: React.FC<RecurringHabitsModalProps> = ({
  open,
  onClose,
  habits,
  tasks = [],
  goals,
  rota,
  selectedDate,
  todayKey,
  embedded = false,
  onSaveHabit,
  onDeleteHabit,
  onCompleteHabitToday,
  isPaired = false,
  partnerName = null,
  currentUid = null,
  partnerUid = null,
  sharedHabits = [],
  onCreateSharedHabit,
  onCompleteSharedHabitToday,
  onDeleteSharedHabit,
}) => {
  const effectiveToday = todayKey || selectedDate;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [habitScope, setHabitScope] = useState<'personal' | 'shared'>('personal');
  const [title, setTitle] = useState('');
  const [questType, setQuestType] = useState<QuestType>('side');
  const [goalId, setGoalId] = useState<string>('side_quest');
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('E');
  const [primaryStat, setPrimaryStat] = useState<'AUTO' | AttributeKey>('AUTO');
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>('15');
  const [scheduleMode, setScheduleMode] = useState<HabitScheduleMode>('daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [shiftPolicy, setShiftPolicy] = useState<HabitShiftPolicy>('light_on_post_call');
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDay>('anytime');
  const [triggerCue, setTriggerCue] = useState<string>('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showWeeklyReview, setShowWeeklyReview] = useState(false);
  const [frictionPickByHabit, setFrictionPickByHabit] = useState<
    Record<string, HabitFrictionReason>
  >({});
  const [dismissedFollowUpIds, setDismissedFollowUpIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [completingHabitId, setCompletingHabitId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isSharedHabitDueOnDate = (item: SharedPartnerItem, dateKey: string): boolean => {
    const mode = item.scheduleMode ?? 'daily';
    if (mode === 'daily') return true;
    const [y, m, d] = dateKey.split('-').map(Number);
    const dow = new Date(y || 2026, (m || 1) - 1, d || 1).getDay();
    if (mode === 'weekdays') return dow >= 1 && dow <= 5;
    return (item.customDays ?? []).includes(dow);
  };

  const computeSharedHabit7Days = (item: SharedPartnerItem) => {
    const completedSet = new Set(
      (currentUid ? item.memberProgress?.[currentUid]?.completedDates : undefined) ?? []
    );
    const days: Array<{
      dateKey: string;
      shortLabel: string;
      isToday: boolean;
      state: 'completed' | 'pending_today' | 'missed' | 'off';
    }> = [];
    const dowShort = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    let completedInWindow = 0;
    for (let offset = -6; offset <= 0; offset++) {
      const dk = addDaysToDateKey(effectiveToday, offset);
      const [y, m, d] = dk.split('-').map(Number);
      const dow = new Date(y || 2026, (m || 1) - 1, d || 1).getDay();
      const due = isSharedHabitDueOnDate(item, dk);
      const isToday = offset === 0;
      const done = completedSet.has(dk);
      if (done) completedInWindow += 1;
      days.push({
        dateKey: dk,
        shortLabel: dowShort[dow],
        isToday,
        state: done ? 'completed' : !due ? 'off' : isToday ? 'pending_today' : 'missed',
      });
    }
    let streak = 0;
    for (let offset = 0; offset >= -30; offset--) {
      const dk = addDaysToDateKey(effectiveToday, offset);
      if (completedSet.has(dk)) {
        streak += 1;
      } else if (offset === 0) {
        continue;
      } else if (isSharedHabitDueOnDate(item, dk)) {
        break;
      }
    }
    return { days, streak, completedInWindow };
  };

  const activeGoals = useMemo(() => goals.filter((g) => !g.paused), [goals]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.paused), [habits]);
  const pausedHabits = useMemo(() => habits.filter((h) => h.paused), [habits]);

  // Map today's materialized habit tasks for instant lookup
  const todayTaskByHabitId = useMemo(() => {
    const map = new Map<string, DailyTask>();
    for (const t of tasks) {
      if (t.habitId && t.scheduledDate === effectiveToday) {
        map.set(t.habitId, t);
      }
    }
    return map;
  }, [tasks, effectiveToday]);

  // Compute today's habit summary (personal + shared)
  const todaySummary = useMemo(() => {
    let dueCount = 0;
    let doneCount = 0;
    for (const h of activeHabits) {
      const todayTask = todayTaskByHabitId.get(h.id);
      const due = todayTask ? true : shouldHabitRunOnDate(h, effectiveToday, rota, goals).run;
      if (due) {
        dueCount++;
        if (todayTask?.completed) doneCount++;
      }
    }
    for (const sh of sharedHabits) {
      if (isSharedHabitDueOnDate(sh, effectiveToday)) {
        dueCount++;
        const dates = (currentUid ? sh.memberProgress?.[currentUid]?.completedDates : undefined) ?? [];
        if (dates.includes(effectiveToday)) doneCount++;
      }
    }
    return { dueCount, doneCount };
  }, [activeHabits, todayTaskByHabitId, effectiveToday, rota, goals, sharedHabits, currentUid]);

  // Weekly Habit Review (stuck vs slipping + 1 concrete tweak)
  const weeklyReview = useMemo(
    () => computeWeeklyHabitReview(habits, tasks, rota, goals, effectiveToday),
    [habits, tasks, rota, goals, effectiveToday]
  );

  // Group active habits (personal + shared) by Time of Day (skipping empty groups)
  const groupedActiveHabits = useMemo(() => {
    return HABIT_TIME_OF_DAY_ORDER.map((slot) => ({
      slot,
      label: HABIT_TIME_OF_DAY_LABELS[slot],
      items: activeHabits.filter((h) => (h.timeOfDay ?? 'anytime') === slot),
      sharedItems: sharedHabits.filter((sh) => (sh.timeOfDay ?? 'anytime') === slot),
    })).filter((g) => g.items.length > 0 || g.sharedItems.length > 0);
  }, [activeHabits, sharedHabits]);

  if (!open && embedded) return null;

  const resetForm = () => {
    setEditingId(null);
    setHabitScope('personal');
    setTitle('');
    setQuestType('side');
    setGoalId('side_quest');
    setDifficulty('E');
    setPrimaryStat('AUTO');
    setEstimatedMinutes('15');
    setScheduleMode('daily');
    setCustomDays([1, 2, 3, 4, 5]);
    setShiftPolicy('light_on_post_call');
    setTimeOfDay('anytime');
    setTriggerCue('');
    setShowAdvanced(false);
    setErrorMsg(null);
  };

  const openNewForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (habit: RecurringHabit) => {
    setEditingId(habit.id);
    setTitle(habit.title);
    setQuestType(habit.questType);
    setGoalId(habit.questType === 'main' ? habit.goalId : 'side_quest');
    setDifficulty(habit.difficulty);
    setPrimaryStat(habit.primaryStat ?? 'AUTO');
    setEstimatedMinutes(habit.estimatedMinutes ? String(habit.estimatedMinutes) : '');
    setScheduleMode(habit.scheduleMode);
    setCustomDays(habit.customDays.length > 0 ? [...habit.customDays] : [1, 2, 3, 4, 5]);
    setShiftPolicy(habit.shiftPolicy);
    setTimeOfDay(habit.timeOfDay ?? 'anytime');
    setTriggerCue(habit.triggerCue || getHabitTriggerCue(habit.id) || '');
    setShowAdvanced(Boolean(habit.primaryStat || habit.estimatedMinutes));
    setErrorMsg(null);
    setShowForm(true);
  };

  const toggleCustomDay = (day: number) => {
    setCustomDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim().slice(0, 120);
    if (!cleanTitle) {
      setErrorMsg('Enter a habit name.');
      return;
    }
    if (scheduleMode === 'custom' && customDays.length === 0) {
      setErrorMsg('Pick at least one day of the week.');
      return;
    }
    if (habitScope === 'shared' && !editingId && onCreateSharedHabit) {
      setErrorMsg(null);
      setIsSaving(true);
      try {
        await onCreateSharedHabit({
          title: cleanTitle,
          difficulty,
          ...(primaryStat !== 'AUTO' ? { primaryStat } : {}),
          scheduleMode,
          customDays: scheduleMode === 'custom' ? customDays : [],
          timeOfDay,
        });
        resetForm();
        setShowForm(false);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to save shared habit.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    const resolvedGoalId =
      questType === 'main' && activeGoals.some((g) => g.id === goalId)
        ? goalId
        : 'side_quest';
    const resolvedQuestType: QuestType = resolvedGoalId === 'side_quest' ? 'side' : 'main';
    const minsNum = Number(estimatedMinutes);
    const cleanMinutes =
      estimatedMinutes.trim() && Number.isFinite(minsNum) && minsNum > 0
        ? Math.min(720, Math.max(1, Math.round(minsNum)))
        : undefined;

    const existing = editingId ? habits.find((h) => h.id === editingId) : undefined;
    const habit: RecurringHabit = {
      id: existing ? existing.id : sanitizeHabitId(`h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      title: cleanTitle,
      questType: resolvedQuestType,
      goalId: resolvedGoalId,
      difficulty,
      ...(primaryStat !== 'AUTO' ? { primaryStat } : {}),
      ...(cleanMinutes ? { estimatedMinutes: cleanMinutes } : {}),
      scheduleMode,
      customDays: scheduleMode === 'custom' ? customDays : [],
      shiftPolicy,
      timeOfDay,
      ...(triggerCue.trim() ? { triggerCue: triggerCue.trim().slice(0, 80) } : {}),
      paused: existing ? existing.paused : false,
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };

    setErrorMsg(null);
    setIsSaving(true);
    try {
      setHabitTriggerCue(habit.id, triggerCue);
      await onSaveHabit(habit);
      resetForm();
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save habit.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePaused = async (habit: RecurringHabit) => {
    await onSaveHabit({ ...habit, paused: !habit.paused });
  };

  const handleTapComplete = async (habit: RecurringHabit) => {
    if (!onCompleteHabitToday || completingHabitId === habit.id) return;
    setCompletingHabitId(habit.id);
    try {
      await onCompleteHabitToday(habit);
    } finally {
      setCompletingHabitId((cur) => (cur === habit.id ? null : cur));
    }
  };

  const renderHabitRow = (habit: RecurringHabit) => {
    const todayTask = todayTaskByHabitId.get(habit.id);
    const dueToday = todayTask
      ? true
      : shouldHabitRunOnDate(habit, effectiveToday, rota, goals).run;
    const completedToday = Boolean(todayTask?.completed);
    const isBusy = completingHabitId === habit.id;
    const linkedGoal =
      habit.questType === 'main' ? goals.find((g) => g.id === habit.goalId) : undefined;
    const history = computeHabit7DayHistory(habit, tasks, effectiveToday, rota, goals);
    const missedIn7d = history.days.filter((d) => d.state === 'missed').length;
    const showSlipFollowUp =
      !habit.paused && missedIn7d >= 2 && !dismissedFollowUpIds.includes(habit.id);
    const selectedFriction = frictionPickByHabit[habit.id];
    const canAutoScale = !habit.paused && history.streak >= 7 && habit.difficulty === 'E';

    const applyFrictionFix = async (reason: HabitFrictionReason) => {
      recordHabitFriction({
        habitId: habit.id,
        habitTitle: habit.title,
        reason,
        dateKey: effectiveToday,
        appliedFix: FRICTION_REASON_META[reason].suggestedFixLabel,
      });
      if (reason === 'too_big') {
        await onSaveHabit({ ...habit, estimatedMinutes: 10, difficulty: 'E' });
      } else if (reason === 'too_tired') {
        await onSaveHabit({ ...habit, shiftPolicy: 'light_on_post_call' });
      } else if (reason === 'wrong_time') {
        await onSaveHabit({ ...habit, timeOfDay: getNextTimeOfDay(habit.timeOfDay) });
      } else if (reason === 'forgot') {
        openEditForm(habit);
      }
      setDismissedFollowUpIds((prev) => [...prev, habit.id]);
    };

    return (
      <div
        key={habit.id}
        className={cn(
          'py-3 flex items-start justify-between gap-2.5 transition-opacity',
          habit.paused && 'opacity-60'
        )}
      >
        {/* Left: Tap-to-complete circle + Content */}
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {!habit.paused && onCompleteHabitToday ? (
            <motion.button
              type="button"
              whileTap={dueToday && !completedToday ? { scale: 0.86 } : undefined}
              transition={snappySpring}
              disabled={!dueToday || completedToday || isBusy}
              onClick={() => void handleTapComplete(habit)}
              aria-label={
                completedToday
                  ? `${habit.title} completed today`
                  : dueToday
                    ? `Complete ${habit.title} for today`
                    : `${habit.title} is off today`
              }
              className={cn(
                'w-10 h-10 -ml-1.5 -mt-1 flex items-center justify-center rounded-full shrink-0',
                dueToday && !completedToday && !isBusy ? 'cursor-pointer group/check' : 'cursor-default'
              )}
            >
              {completedToday ? (
                <span className="w-6 h-6 rounded-full bg-emerald-500/15 border border-emerald-400/70 flex items-center justify-center text-emerald-300">
                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                </span>
              ) : dueToday ? (
                <span
                  className={cn(
                    'w-6 h-6 rounded-full border-2 border-emerald-400/75 group-hover/check:bg-emerald-500/20 transition-colors',
                    isBusy && 'opacity-50 animate-pulse'
                  )}
                />
              ) : (
                <span
                  className="w-6 h-6 rounded-full border border-dashed border-slate-700 flex items-center justify-center text-[10px] font-mono text-slate-600"
                  title="Off today"
                >
                  –
                </span>
              )}
            </motion.button>
          ) : null}

          <div className="min-w-0 flex-1 space-y-1.5">
            {/* Title + Streak */}
            <div className="flex items-center justify-between gap-2">
              <p
                className={cn(
                  'text-sm font-medium truncate',
                  completedToday ? 'text-slate-400 line-through decoration-slate-600' : 'text-slate-100'
                )}
              >
                {habit.title}
              </p>

              {history.streak > 0 && !habit.paused && (
                <span className="inline-flex items-center gap-0.5 font-mono text-[11px] tabular-nums font-semibold text-amber-300 shrink-0">
                  <Flame className="w-3 h-3 text-amber-400" />
                  <span>{history.streak}d</span>
                </span>
              )}
            </div>

            {/* Compact Meta */}
            <p className="text-[11px] font-mono tabular-nums text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="text-sky-300/90">{formatHabitScheduleLabel(habit)}</span>
              <span>·</span>
              <span>{habit.difficulty}-Rank</span>
              {habit.estimatedMinutes && (
                <>
                  <span>·</span>
                  <span>{habit.estimatedMinutes}m</span>
                </>
              )}
              {(habit.triggerCue || getHabitTriggerCue(habit.id)) && (
                <>
                  <span>·</span>
                  <span className="font-sans text-emerald-300/85 truncate max-w-[150px]">
                    {habit.triggerCue || getHabitTriggerCue(habit.id)}
                  </span>
                </>
              )}
              {linkedGoal && (
                <>
                  <span>·</span>
                  <span className="font-sans text-slate-400 truncate max-w-[130px]">
                    {linkedGoal.title}
                  </span>
                </>
              )}
            </p>

            {/* 7-Day Streak Dots */}
            {!habit.paused && (
              <div
                className="flex items-center gap-1.5 pt-0.5"
                aria-label={`${history.completedInWindow} of last 7 days completed`}
              >
                {history.days.map((day) => (
                  <div
                    key={day.dateKey}
                    className="flex flex-col items-center gap-0.5"
                    title={`${day.dateKey}: ${day.state.replace('_', ' ')}`}
                  >
                    <span
                      className={cn(
                        'w-2.5 h-2.5 rounded-full transition-colors',
                        day.state === 'completed'
                          ? 'bg-emerald-400'
                          : day.state === 'pending_today'
                            ? 'border-[1.5px] border-sky-400 bg-sky-500/15'
                            : day.state === 'missed'
                              ? 'bg-rose-500/45 border border-rose-400/40'
                              : 'bg-slate-800/90',
                        day.isToday && day.state === 'completed' && 'ring-1 ring-emerald-300/70 ring-offset-1 ring-offset-[#080d1a]'
                      )}
                    />
                    <span
                      className={cn(
                        'text-[9px] font-mono leading-none',
                        day.isToday ? 'text-slate-200 font-semibold' : 'text-slate-600'
                      )}
                    >
                      {day.shortLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Adaptive Auto-Scale Suggestion (7d+ streak at E-Rank) */}
            {canAutoScale && (
              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-emerald-300 font-medium">
                  {history.streak}d streak — ready to scale up?
                </span>
                <button
                  type="button"
                  onClick={() => void onSaveHabit({ ...habit, difficulty: 'D' })}
                  className="px-2 py-0.5 rounded-full border border-emerald-400/45 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20 font-medium cursor-pointer transition-colors"
                >
                  Level up to D-Rank
                </button>
              </div>
            )}

            {/* Smart 2-Miss Follow-Up ("Why did this slip?" + 1-tap fix) */}
            {showSlipFollowUp && (
              <div className="mt-2 pt-2 border-t border-slate-800/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-amber-300">
                    Missed {missedIn7d}× this week — what got in the way?
                  </span>
                  <button
                    type="button"
                    onClick={() => setDismissedFollowUpIds((prev) => [...prev, habit.id])}
                    className="text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['too_tired', 'wrong_time', 'too_big', 'forgot'] as HabitFrictionReason[]).map(
                    (reason) => {
                      const active = selectedFriction === reason;
                      return (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => {
                            setFrictionPickByHabit((prev) => ({ ...prev, [habit.id]: reason }));
                            recordHabitFriction({
                              habitId: habit.id,
                              habitTitle: habit.title,
                              reason,
                              dateKey: effectiveToday,
                            });
                          }}
                          className={cn(
                            'px-2 py-1 rounded-full text-[11px] border transition-colors cursor-pointer',
                            active
                              ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                              : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                          )}
                        >
                          {FRICTION_REASON_META[reason].label}
                        </button>
                      );
                    }
                  )}
                </div>
                {selectedFriction && (
                  <button
                    type="button"
                    onClick={() => void applyFrictionFix(selectedFriction)}
                    className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-400/15 border border-sky-400/45 text-[11px] font-semibold text-sky-100 hover:bg-sky-400/25 cursor-pointer transition-colors"
                  >
                    <span>Apply fix: {FRICTION_REASON_META[selectedFriction].suggestedFixLabel}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Compact Action Controls */}
        <div className="flex items-center gap-0.5 shrink-0">
          <IconActionButton
            kick="up"
            onClick={() => void handleTogglePaused(habit)}
            aria-label={habit.paused ? `Resume ${habit.title}` : `Pause ${habit.title}`}
            className="min-w-[32px] min-h-[32px] rounded-lg text-slate-500 hover:text-emerald-300 hover:bg-slate-800/60"
          >
            {habit.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </IconActionButton>
          <IconActionButton
            kick="tilt"
            onClick={() => openEditForm(habit)}
            aria-label={`Edit ${habit.title}`}
            className="min-w-[32px] min-h-[32px] rounded-lg text-slate-500 hover:text-sky-300 hover:bg-slate-800/60"
          >
            <Pencil className="w-3.5 h-3.5" />
          </IconActionButton>
          <IconActionButton
            kick="tilt"
            onClick={() => void onDeleteHabit(habit.id)}
            aria-label={`Delete ${habit.title}`}
            className="min-w-[32px] min-h-[32px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </IconActionButton>
        </div>
      </div>
    );
  };

  const renderSharedHabitRow = (item: SharedPartnerItem) => {
    const dueToday = isSharedHabitDueOnDate(item, effectiveToday);
    const ownDates = (currentUid ? item.memberProgress?.[currentUid]?.completedDates : undefined) ?? [];
    const partnerDates = (partnerUid ? item.memberProgress?.[partnerUid]?.completedDates : undefined) ?? [];
    const completedToday = ownDates.includes(effectiveToday);
    const partnerDoneToday = partnerDates.includes(effectiveToday);
    const isBusy = completingHabitId === item.id;
    const history = computeSharedHabit7Days(item);
    const scheduleLabel =
      item.scheduleMode === 'weekdays'
        ? 'Weekdays'
        : item.scheduleMode === 'custom'
          ? 'Custom days'
          : 'Daily';

    return (
      <div key={item.id} className="py-3 flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {onCompleteSharedHabitToday && (
            <motion.button
              type="button"
              whileTap={dueToday && !completedToday ? { scale: 0.86 } : undefined}
              transition={snappySpring}
              disabled={!dueToday || completedToday || isBusy}
              onClick={async () => {
                if (completingHabitId === item.id) return;
                setCompletingHabitId(item.id);
                try {
                  await onCompleteSharedHabitToday(item);
                } finally {
                  setCompletingHabitId((cur) => (cur === item.id ? null : cur));
                }
              }}
              aria-label={
                completedToday
                  ? `${item.title} completed today`
                  : dueToday
                    ? `Complete shared habit ${item.title} for today`
                    : `${item.title} is off today`
              }
              className={cn(
                'w-10 h-10 -ml-1.5 -mt-1 flex items-center justify-center rounded-full shrink-0',
                dueToday && !completedToday && !isBusy ? 'cursor-pointer group/check' : 'cursor-default'
              )}
            >
              {completedToday ? (
                <span className="w-6 h-6 rounded-full bg-violet-500/20 border border-violet-400/75 flex items-center justify-center text-violet-200">
                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                </span>
              ) : dueToday ? (
                <span
                  className={cn(
                    'w-6 h-6 rounded-full border-2 border-violet-400/80 group-hover/check:bg-violet-500/20 transition-colors',
                    isBusy && 'opacity-50 animate-pulse'
                  )}
                />
              ) : (
                <span className="w-6 h-6 rounded-full border border-dashed border-slate-700 flex items-center justify-center text-[10px] font-mono text-slate-600">
                  –
                </span>
              )}
            </motion.button>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p
                className={cn(
                  'text-sm font-medium truncate',
                  completedToday ? 'text-slate-400 line-through decoration-slate-600' : 'text-slate-100'
                )}
              >
                {item.title}
              </p>

              {history.streak > 0 && (
                <span className="inline-flex items-center gap-0.5 font-mono text-[11px] tabular-nums font-semibold text-amber-300 shrink-0">
                  <Flame className="w-3 h-3 text-amber-400" />
                  <span>{history.streak}d</span>
                </span>
              )}
            </div>

            <p className="text-[11px] font-mono tabular-nums text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="text-violet-300 font-semibold inline-flex items-center gap-1">
                <Users className="w-3 h-3" />
                Shared
              </span>
              <span>·</span>
              <span className={partnerDoneToday ? 'text-emerald-400' : 'text-slate-400'}>
                {partnerName ?? 'Partner'} {partnerDoneToday ? '✓ today' : 'pending'}
              </span>
              <span>·</span>
              <span className="text-sky-300/90">{scheduleLabel}</span>
              <span>·</span>
              <span>{item.difficulty}-Rank</span>
            </p>

            <div
              className="flex items-center gap-1.5 pt-0.5"
              aria-label={`${history.completedInWindow} of last 7 days completed`}
            >
              {history.days.map((day) => (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-0.5"
                  title={`${day.dateKey}: ${day.state.replace('_', ' ')}`}
                >
                  <span
                    className={cn(
                      'w-2.5 h-2.5 rounded-full transition-colors',
                      day.state === 'completed'
                        ? 'bg-violet-400'
                        : day.state === 'pending_today'
                          ? 'border-[1.5px] border-violet-400 bg-violet-500/15'
                          : day.state === 'missed'
                            ? 'bg-rose-500/45 border border-rose-400/40'
                            : 'bg-slate-800/90'
                    )}
                  />
                  <span
                    className={cn(
                      'text-[9px] font-mono leading-none',
                      day.isToday ? 'text-slate-200 font-semibold' : 'text-slate-600'
                    )}
                  >
                    {day.shortLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {onDeleteSharedHabit && (
          <div className="flex items-center gap-0.5 shrink-0">
            <IconActionButton
              kick="tilt"
              onClick={() => void onDeleteSharedHabit(item.id)}
              aria-label={`Delete shared habit ${item.title}`}
              className="min-w-[32px] min-h-[32px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </IconActionButton>
          </div>
        )}
      </div>
    );
  };

  const todayPct =
    todaySummary.dueCount > 0
      ? Math.round((todaySummary.doneCount / todaySummary.dueCount) * 100)
      : 0;

  const panelContent = (
    <div
      className={
        embedded
          ? 'w-full space-y-6'
          : 'w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain system-dialog rounded-t-3xl md:rounded-2xl p-4 sm:p-6 pb-safe-sheet space-y-5'
      }
    >
      {!embedded && (
        <div
          className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-1 mb-1"
          aria-hidden="true"
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {embedded ? (
            <h1 className="font-display text-2xl font-bold text-slate-50 tracking-tight flex items-center gap-2">
              <Repeat className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Daily Habits</span>
            </h1>
          ) : (
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-100 flex items-center gap-2">
              <Repeat className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Daily Habits</span>
            </h2>
          )}
          <p className="text-xs tabular-nums text-slate-400">
            {todaySummary.dueCount > 0 ? (
              <>
                <span className="text-emerald-300 font-semibold">
                  {todaySummary.doneCount}/{todaySummary.dueCount}
                </span>{' '}
                done today · {activeHabits.length + sharedHabits.length} active
              </>
            ) : (
              <span>
                {activeHabits.length + sharedHabits.length} active · tap to check in on due days
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!showForm && (habits.length > 0 || sharedHabits.length > 0) && (
            <TactileButton
              onClick={openNewForm}
              className="min-h-[38px] px-3 rounded-xl system-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </TactileButton>
          )}
          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close recurring habits"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Subtle Today Completion Bar */}
      {todaySummary.dueCount > 0 && (
        <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
          <motion.div
            initial={false}
            animate={{ scaleX: todayPct / 100 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: '0% 50%' }}
            className="h-full w-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300"
          />
        </div>
      )}

      {/* Weekly Habit Review Summary */}
      {weeklyReview.totalActive > 0 && (
        <div className="border-t border-slate-800/70 pt-3">
          <button
            type="button"
            onClick={() => setShowWeeklyReview((v) => !v)}
            aria-expanded={showWeeklyReview}
            className="w-full flex items-center justify-between gap-2 text-left text-xs cursor-pointer group"
          >
            <span className="text-slate-300 group-hover:text-white transition-colors font-medium">
              Weekly Habit Review ·{' '}
              <span className="font-mono text-sky-300 tabular-nums">
                {weeklyReview.overallRatePct}% 7d rate
              </span>
              {weeklyReview.slipping.length > 0 && (
                <span className="text-amber-300 ml-1.5">
                  · {weeklyReview.slipping.length} slipping
                </span>
              )}
            </span>
            <span className="text-[11px] text-slate-400">
              {showWeeklyReview ? 'Hide' : 'View'}
            </span>
          </button>

          {showWeeklyReview && (
            <div className="mt-3 space-y-2.5 text-xs">
              {weeklyReview.stuck.length > 0 && (
                <p className="text-slate-300">
                  <span className="text-emerald-300 font-semibold">Sticking:</span>{' '}
                  {weeklyReview.stuck.map((s) => `${s.habit.title} (${s.ratePct}%)`).join(', ')}
                </p>
              )}
              {weeklyReview.slipping.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-amber-300 font-semibold">Slipping — suggested tweaks:</p>
                  <ul className="space-y-1 pl-3 border-l border-amber-500/35">
                    {weeklyReview.slipping.map((item) => (
                      <li key={item.habit.id} className="text-slate-300">
                        <strong className="text-slate-100">{item.habit.title}</strong>:{' '}
                        <span className="text-slate-400">{item.suggestedTweak}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-slate-400">No slipping habits this week. Keep the rhythm steady.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-emerald-500/35 bg-slate-950/75 p-4 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              {editingId ? 'Edit Habit' : 'New Habit'}
            </h3>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {isPaired && !editingId && onCreateSharedHabit && (
            <div className="inline-flex rounded-xl border border-slate-800 bg-[#060a14] p-1 gap-1">
              <button
                type="button"
                onClick={() => setHabitScope('personal')}
                className={cn(
                  'min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                  habitScope === 'personal'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => setHabitScope('shared')}
                className={cn(
                  'min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5',
                  habitScope === 'shared'
                    ? 'bg-violet-500/25 border border-violet-400/45 text-violet-100'
                    : 'text-slate-400 hover:text-slate-200'
                )}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Shared with {partnerName ?? 'Partner'}</span>
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400" htmlFor="habit-title-input">
              Habit name
            </label>
            <input
              id="habit-title-input"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 30 Anki cards, Drink 2L water, 15m mobility"
              className="system-input w-full min-h-[44px] px-3.5"
            />
          </div>

          {/* Adaptive Starter Preset & Trigger Cue */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400" htmlFor="habit-trigger-cue">
                Trigger cue (optional)
              </label>
              <input
                id="habit-trigger-cue"
                type="text"
                maxLength={80}
                value={triggerCue}
                onChange={(e) => setTriggerCue(e.target.value)}
                placeholder="e.g., After morning shift, After coffee"
                className="system-input w-full min-h-[40px] px-3 text-xs"
              />
            </div>

            <div className="space-y-1.5 flex flex-col justify-end">
              <button
                type="button"
                onClick={() => {
                  setEstimatedMinutes('5');
                  setDifficulty('E');
                  setShiftPolicy('light_on_post_call');
                }}
                className="btn-secondary min-h-[40px] px-3.5 text-xs text-emerald-200 border-emerald-400/35 cursor-pointer text-center"
              >
                Start Tiny (5m · E-Rank · Shift-Safe)
              </button>
            </div>
          </div>

          {/* Time of Day Grouping Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs text-slate-400">Time of day</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {HABIT_TIME_OF_DAY_ORDER.map((slot) => {
                const Icon = TIME_GROUP_ICONS[slot];
                const active = timeOfDay === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeOfDay(slot)}
                    className={cn(
                      'min-h-[38px] rounded-lg border px-2.5 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                      active
                        ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                    )}
                  >
                    <Icon className={cn('w-3.5 h-3.5', active ? 'text-sky-300' : TIME_GROUP_ACCENT[slot])} />
                    <span>{HABIT_TIME_OF_DAY_LABELS[slot]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={cn('grid gap-2.5', habitScope === 'shared' ? 'grid-cols-1' : 'grid-cols-2')}>
            {habitScope !== 'shared' && (
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Type</span>
                <select
                  value={questType}
                  onChange={(e) => {
                    const nextType = e.target.value === 'main' ? 'main' : 'side';
                    setQuestType(nextType);
                    if (nextType === 'side') {
                      setGoalId('side_quest');
                    } else if (activeGoals.length > 0 && goalId === 'side_quest') {
                      setGoalId(activeGoals[0].id);
                    }
                  }}
                  className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100"
                >
                  <option value="side">Side Quest</option>
                  <option value="main" disabled={activeGoals.length === 0}>
                    Main Goal
                  </option>
                </select>
              </label>
            )}

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Rank</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as TaskDifficulty)}
                className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
              >
                {DIFFICULTIES.map((rk) => (
                  <option key={rk} value={rk}>
                    {rk}-Rank (+{DIFFICULTY_TABLE[rk].baseXp} XP)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              {showAdvanced ? 'Hide optional stat & duration' : 'More options (stat, duration)'}
            </button>
            {showAdvanced && (
              <div className="grid grid-cols-2 gap-2.5 pt-2.5">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-400">Stat</span>
                  <select
                    value={primaryStat}
                    onChange={(e) => setPrimaryStat(e.target.value as 'AUTO' | AttributeKey)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
                  >
                    <option value="AUTO">Auto</option>
                    {ATTRIBUTE_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {k} ({ATTRIBUTE_DEFINITIONS[k].label})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-slate-400">Est. min</span>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(e.target.value)}
                    placeholder="15"
                    className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
                  />
                </label>
              </div>
            )}
          </div>

          {questType === 'main' && activeGoals.length > 0 && (
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Link to Goal</span>
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100"
              >
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Schedule */}
          <div className="space-y-2">
            <span className="block text-xs text-slate-400">Repeat Schedule</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['daily', 'weekdays', 'custom'] as HabitScheduleMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setScheduleMode(mode)}
                  className={`min-h-[38px] rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer ${
                    scheduleMode === mode
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {mode === 'daily' ? 'Daily' : mode === 'weekdays' ? 'Weekdays' : 'Custom'}
                </button>
              ))}
            </div>
            {scheduleMode === 'custom' && (
              <div className="grid grid-cols-7 gap-1 pt-1">
                {DAY_OF_WEEK_LABELS.map(({ day, short, label }) => {
                  const active = customDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-label={label}
                      aria-pressed={active}
                      onClick={() => toggleCustomDay(day)}
                      className={`min-h-[38px] rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                          : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      {short}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] text-slate-500">{HABIT_SCHEDULE_LABELS[scheduleMode]}</p>
          </div>

          {/* Shift-Aware Rule (Personal habits only) */}
          {habitScope !== 'shared' && (
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
                <span>Shift Calendar rule</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {(['light_on_post_call', 'skip_call_24h', 'always'] as HabitShiftPolicy[]).map(
                  (policy) => (
                    <button
                      key={policy}
                      type="button"
                      onClick={() => setShiftPolicy(policy)}
                      className={`min-h-[40px] rounded-lg border px-2.5 py-1.5 text-[11px] text-left leading-tight transition-colors cursor-pointer ${
                        shiftPolicy === policy
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {HABIT_SHIFT_POLICY_LABELS[policy]}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[44px] rounded-xl system-btn-primary text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Habit'}
          </button>
        </form>
      )}

      {/* Empty State */}
      {habits.length === 0 && sharedHabits.length === 0 ? (
        <div className="border-t border-slate-800/75 pt-8 pb-4 text-center space-y-3">
          <Repeat className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-100">No recurring habits yet</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Group daily routines by morning, afternoon, or evening and track 7-day streaks with one-tap check-ins.
            </p>
          </div>
          {!showForm && (
            <TactileButton
              onClick={openNewForm}
              className="btn-primary min-h-[40px] px-5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Habit</span>
            </TactileButton>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Grouped by Time of Day */}
          {groupedActiveHabits.map(({ slot, label, items, sharedItems: slotShared }) => {
            const GroupIcon = TIME_GROUP_ICONS[slot];
            const donePersonal = items.filter(
              (h) => todayTaskByHabitId.get(h.id)?.completed
            ).length;
            const doneShared = slotShared.filter((sh) => {
              const dates = (currentUid ? sh.memberProgress?.[currentUid]?.completedDates : undefined) ?? [];
              return dates.includes(effectiveToday);
            }).length;
            const totalInGroup = items.length + slotShared.length;
            return (
              <div key={slot} className="space-y-1">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-300 flex items-center gap-1.5">
                    <GroupIcon className={cn('w-3.5 h-3.5', TIME_GROUP_ACCENT[slot])} />
                    <span>{label}</span>
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {donePersonal + doneShared}/{totalInGroup}
                  </span>
                </div>
                <div className="divide-y divide-slate-800/75 border-t border-b border-slate-800/75">
                  {slotShared.map((sh) => renderSharedHabitRow(sh))}
                  {items.map((habit) => renderHabitRow(habit))}
                </div>
              </div>
            );
          })}

          {/* Paused Group */}
          {pausedHabits.length > 0 && (
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between gap-2 pb-1">
                <h3 className="text-xs font-medium text-slate-500">Paused</h3>
                <span className="font-mono text-[11px] tabular-nums text-slate-600">
                  {pausedHabits.length}
                </span>
              </div>
              <div className="divide-y divide-slate-800/60 border-t border-b border-slate-800/60">
                {pausedHabits.map((habit) => renderHabitRow(habit))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (embedded) return panelContent;

  return (
    <AnimatedModalShell
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      zIndexClass="z-[55]"
      ariaLabel="Recurring Habits"
    >
      {panelContent}
    </AnimatedModalShell>
  );
};
