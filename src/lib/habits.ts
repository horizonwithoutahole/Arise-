import {
  AttributeKey,
  DailyTask,
  Goal,
  QuestType,
  TaskDifficulty,
} from './systemEngine';
import { computeDayAvailability, ShiftRotaState } from './shiftRotaEngine';

export type HabitScheduleMode = 'daily' | 'weekdays' | 'custom';

export type HabitShiftPolicy = 'always' | 'skip_call_24h' | 'light_on_post_call';

export interface RecurringHabit {
  id: string;
  title: string;
  questType: QuestType;
  goalId: string; // 'side_quest' when side, or a Goal id when main
  difficulty: TaskDifficulty;
  primaryStat?: AttributeKey;
  estimatedMinutes?: number;
  scheduleMode: HabitScheduleMode;
  customDays: number[]; // 0=Sun..6=Sat
  shiftPolicy: HabitShiftPolicy;
  paused: boolean;
  createdAt: string;
}

export const DAY_OF_WEEK_LABELS: Array<{ day: number; short: string; label: string }> = [
  { day: 1, short: 'M', label: 'Mon' },
  { day: 2, short: 'T', label: 'Tue' },
  { day: 3, short: 'W', label: 'Wed' },
  { day: 4, short: 'T', label: 'Thu' },
  { day: 5, short: 'F', label: 'Fri' },
  { day: 6, short: 'S', label: 'Sat' },
  { day: 0, short: 'S', label: 'Sun' },
];

export const HABIT_SCHEDULE_LABELS: Record<HabitScheduleMode, string> = {
  daily: 'Every day',
  weekdays: 'Weekdays (Mon–Fri)',
  custom: 'Custom days',
};

export const HABIT_SHIFT_POLICY_LABELS: Record<HabitShiftPolicy, string> = {
  always: 'Always schedule',
  skip_call_24h: 'Skip on 24h Call',
  light_on_post_call: 'Skip 24h Call · Light Post-call',
};

export function sanitizeHabitId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return cleaned || `habit_${Date.now()}`;
}

export function buildHabitTaskId(habitId: string, dateKey: string): string {
  const safeHabit = sanitizeHabitId(habitId).slice(0, 64);
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : 'unknown';
  return `habit_${safeHabit}_${safeDate}`;
}

export function getWeekdayFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return new Date().getDay();
  }
  return new Date(y, m - 1, d).getDay();
}

export function formatHabitScheduleLabel(habit: Pick<RecurringHabit, 'scheduleMode' | 'customDays'>): string {
  if (habit.scheduleMode === 'daily') return 'Daily';
  if (habit.scheduleMode === 'weekdays') return 'Mon–Fri';
  const order = [1, 2, 3, 4, 5, 6, 0];
  const dayNames: Record<number, string> = {
    0: 'Sun',
    1: 'Mon',
    2: 'Tue',
    3: 'Wed',
    4: 'Thu',
    5: 'Fri',
    6: 'Sat',
  };
  const selected = order.filter((d) => habit.customDays.includes(d));
  if (selected.length === 0) return 'No days';
  if (selected.length === 7) return 'Daily';
  return selected.map((d) => dayNames[d]).join(', ');
}

export function shouldHabitRunOnDate(
  habit: RecurringHabit,
  dateKey: string,
  rota: ShiftRotaState,
  goals: Goal[] = []
): {
  run: boolean;
  difficulty: TaskDifficulty;
  estimatedMinutes?: number;
  placementReason?: string;
} {
  if (habit.paused) {
    return { run: false, difficulty: habit.difficulty };
  }

  // If linked to a Main goal that is paused, skip generating new instances until resumed
  if (habit.questType === 'main' && habit.goalId && habit.goalId !== 'side_quest') {
    const parentGoal = goals.find((g) => g.id === habit.goalId);
    if (parentGoal?.paused) {
      return { run: false, difficulty: habit.difficulty };
    }
  }

  const weekday = getWeekdayFromDateKey(dateKey);
  if (habit.scheduleMode === 'weekdays' && (weekday === 0 || weekday === 6)) {
    return { run: false, difficulty: habit.difficulty };
  }
  if (habit.scheduleMode === 'custom' && !habit.customDays.includes(weekday)) {
    return { run: false, difficulty: habit.difficulty };
  }

  const avail = computeDayAvailability({ dateKey, rota });

  if (
    (habit.shiftPolicy === 'skip_call_24h' || habit.shiftPolicy === 'light_on_post_call') &&
    avail.shiftType === 'call_24h'
  ) {
    return { run: false, difficulty: habit.difficulty };
  }

  if (habit.shiftPolicy === 'light_on_post_call' && avail.isPostCall) {
    const lightDiff: TaskDifficulty =
      habit.difficulty === 'E' ? 'E' : 'D';
    const maxLightMin = Math.max(10, rota.settings.lightReviewMaxMinutes || 35);
    const est = habit.estimatedMinutes
      ? Math.min(habit.estimatedMinutes, maxLightMin)
      : Math.min(20, maxLightMin);
    return {
      run: true,
      difficulty: lightDiff,
      estimatedMinutes: est,
      placementReason: `Recurring habit (light post-call version · max ${maxLightMin}m)`,
    };
  }

  return {
    run: true,
    difficulty: habit.difficulty,
    ...(typeof habit.estimatedMinutes === 'number' && habit.estimatedMinutes > 0
      ? { estimatedMinutes: Math.min(720, Math.max(1, Math.round(habit.estimatedMinutes))) }
      : {}),
    placementReason: `Recurring habit · ${formatHabitScheduleLabel(habit)}`,
  };
}

export function buildMaterializedHabitTask(
  habit: RecurringHabit,
  dateKey: string,
  rota: ShiftRotaState,
  goals: Goal[] = []
): DailyTask | null {
  const decision = shouldHabitRunOnDate(habit, dateKey, rota, goals);
  if (!decision.run) return null;

  const parentExists =
    habit.questType === 'main' &&
    habit.goalId !== 'side_quest' &&
    goals.some((g) => g.id === habit.goalId);
  const resolvedQuestType: QuestType = parentExists ? 'main' : 'side';
  const resolvedGoalId = resolvedQuestType === 'main' ? habit.goalId : 'side_quest';

  return {
    id: buildHabitTaskId(habit.id, dateKey),
    goalId: resolvedGoalId,
    questType: resolvedQuestType,
    habitId: habit.id,
    title: habit.title.trim().slice(0, 160),
    difficulty: decision.difficulty,
    scheduledDate: dateKey,
    completed: false,
    isRecoveryQuest: false,
    xpAwarded: 0,
    rewardPointsAwarded: 0,
    ...(habit.primaryStat ? { primaryStat: habit.primaryStat } : {}),
    ...(typeof decision.estimatedMinutes === 'number'
      ? { estimatedMinutes: decision.estimatedMinutes }
      : {}),
    ...(decision.placementReason ? { placementReason: decision.placementReason } : {}),
  };
}

// ============================================================================
// Goal Real-Unit Progress Helpers
// ============================================================================

export function roundUnitValue(val: number): number {
  return Math.round(val * 100) / 100;
}

export function clampUnitValue(val: number, maxUnits: number): number {
  if (!Number.isFinite(val)) return 0;
  const safeMax = Math.max(1, Number.isFinite(maxUnits) ? maxUnits : 1);
  return roundUnitValue(Math.max(0, Math.min(safeMax, val)));
}

export function applyUnitDelta(
  currentCompleted: number,
  delta: number,
  targetUnits: number
): number {
  return clampUnitValue((Number(currentCompleted) || 0) + (Number(delta) || 0), targetUnits);
}

export function computeGoalUnitProgress(goal: Pick<Goal, 'unitLabel' | 'targetUnits' | 'completedUnits'>): {
  hasUnits: boolean;
  unitLabel: string;
  completedUnits: number;
  targetUnits: number;
  remainingUnits: number;
  percent: number;
  quickDeltas: number[];
} {
  const targetUnits =
    typeof goal.targetUnits === 'number' && Number.isFinite(goal.targetUnits) && goal.targetUnits > 0
      ? roundUnitValue(goal.targetUnits)
      : 0;
  const unitLabel = (goal.unitLabel || 'units').trim().slice(0, 32) || 'units';
  if (targetUnits <= 0) {
    return {
      hasUnits: false,
      unitLabel,
      completedUnits: 0,
      targetUnits: 0,
      remainingUnits: 0,
      percent: 0,
      quickDeltas: [1, 5, 10],
    };
  }
  const completedUnits = clampUnitValue(goal.completedUnits ?? 0, targetUnits);
  const remainingUnits = roundUnitValue(Math.max(0, targetUnits - completedUnits));
  const percent = Math.min(100, Math.round((completedUnits / targetUnits) * 100));

  const quickDeltas =
    targetUnits >= 500
      ? [20, 40, 80]
      : targetUnits >= 100
        ? [10, 25, 50]
        : targetUnits >= 20
          ? [1, 5, 10]
          : [1, 2, 5];

  return {
    hasUnits: true,
    unitLabel,
    completedUnits,
    targetUnits,
    remainingUnits,
    percent,
    quickDeltas,
  };
}
