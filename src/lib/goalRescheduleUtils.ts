import { DailyTask, Goal, TaskDifficulty } from './systemEngine';

export interface ShiftDayOption {
  dateKey: string;
  label: string;
  subLabel: string;
  offsetDays: number;
}

export interface ParsedUnitRange {
  unitLabel: string;
  start: number;
  end: number;
  total: number;
  remainderTitle: string;
}

export interface SplitTaskSessionDraft {
  title: string;
  difficulty: TaskDifficulty;
  scheduledDate: string;
}

export interface RescheduledTaskMove {
  taskId: string;
  title: string;
  oldDate: string;
  newDate: string;
}

export interface RestructuredGoalSummary {
  goalId: string;
  goalTitle: string;
  missedCount: number;
  movedTaskCount: number;
  previousEndDate: string;
  targetEndDate: string;
  extendedDays: number;
  rescheduledTasks: RescheduledTaskMove[];
}

const RANK_ORDER: TaskDifficulty[] = ['E', 'D', 'C', 'B', 'A', 'S'];

const REGULAR_RANK_OPTIONS: Array<{
  rank: Exclude<TaskDifficulty, 'S'>;
  label: string;
  minutesRange: string;
  midpointMinutes: number;
}> = [
  { rank: 'E', label: 'Trivial', minutesRange: '5–15 min', midpointMinutes: 10 },
  { rank: 'D', label: 'Easy', minutesRange: '15–30 min', midpointMinutes: 25 },
  { rank: 'C', label: 'Moderate', minutesRange: '30–60 min', midpointMinutes: 45 },
  { rank: 'B', label: 'Hard', minutesRange: '1–2 hrs', midpointMinutes: 90 },
  { rank: 'A', label: 'Intense', minutesRange: '2–4 hrs', midpointMinutes: 180 },
];

export function getRegularRankOptions() {
  return REGULAR_RANK_OPTIONS;
}

export function getSuggestedSplitDifficulty(
  difficulty: TaskDifficulty,
  parts: number
): Exclude<TaskDifficulty, 'S'> {
  if (difficulty === 'S') return parts >= 3 ? 'C' : 'B';
  const currentIdx = RANK_ORDER.indexOf(difficulty);
  if (currentIdx <= 0) return 'E';
  const drop = parts >= 4 ? 2 : 1;
  const nextIdx = Math.max(0, Math.min(4, currentIdx - drop));
  return RANK_ORDER[nextIdx] as Exclude<TaskDifficulty, 'S'>;
}

export function getHigherDifficulty(
  difficulty: TaskDifficulty
): Exclude<TaskDifficulty, 'S'> {
  const idx = RANK_ORDER.indexOf(difficulty);
  if (idx < 0) return 'C';
  return RANK_ORDER[Math.min(4, idx + 1)] as Exclude<TaskDifficulty, 'S'>;
}

export function toLocalDateFromKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return new Date();
  }
  return new Date(y, m - 1, d);
}

export function formatDateKeyLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const d = toLocalDateFromKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return formatDateKeyLocal(d);
}

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const a = toLocalDateFromKey(fromKey);
  const b = toLocalDateFromKey(toKey);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatShortDateLabel(dateKey: string, todayKey: string): string {
  const diff = diffDaysBetweenKeys(todayKey, dateKey);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const d = toLocalDateFromKey(dateKey);
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function getShiftDayOptions(todayKey: string, daysAhead = 6): ShiftDayOption[] {
  const count = Math.max(1, Math.min(14, Math.round(daysAhead)));
  const options: ShiftDayOption[] = [];
  for (let offset = 1; offset <= count; offset++) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    const d = toLocalDateFromKey(dateKey);
    const weekday = d.toLocaleDateString(undefined, { weekday: 'short' });
    const monthDay = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    options.push({
      dateKey,
      label: offset === 1 ? 'Tomorrow' : weekday,
      subLabel: monthDay,
      offsetDays: offset,
    });
  }
  return options;
}

/**
 * Parses leading numeric unit ranges from goal-breakdown titles, e.g.:
 * - "Pages 1–100: Read Atomic Habits"
 * - "Questions 41-80: Timed UWorld block"
 * - "Chapter 3: Environment Design"
 * - "Pages 101–150 (Session 1/2): Read"
 */
export function parseTaskUnitRange(title: string): ParsedUnitRange | null {
  const trimmed = title.trim();
  const rangeMatch = trimmed.match(
    /^([A-Za-z][A-Za-z\s]{1,20}?)\s+(\d+(?:\.\d+)?)\s*[–—-]\s*(\d+(?:\.\d+)?)(?:\s*\((?:Session|Part)\s*\d+\/\d+\))?\s*(?::|—|-)?\s*(.*)$/i
  );
  if (rangeMatch) {
    const unitLabel = rangeMatch[1].trim();
    const start = Number(rangeMatch[2]);
    const end = Number(rangeMatch[3]);
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      return {
        unitLabel,
        start,
        end,
        total: end - start + 1,
        remainderTitle: rangeMatch[4].trim(),
      };
    }
  }

  // Single unit with count, e.g. "Read 100 pages today" or "Solve 80 questions"
  const verbUnitMatch = trimmed.match(
    /^((?:Read|Solve|Complete|Review|Write|Do|Study|Practice|Watch)\s+)(\d+(?:\.\d+)?)\s+(pages|page|questions|question|problems|problem|chapters|chapter|cards|card|lessons|lesson|videos|video|minutes|minute|mins|min|hours|hour|miles|km)\b\s*(.*)$/i
  );
  if (verbUnitMatch) {
    const qty = Number(verbUnitMatch[2]);
    if (Number.isFinite(qty) && qty >= 2) {
      return {
        unitLabel: verbUnitMatch[3].trim(),
        start: 1,
        end: qty,
        total: qty,
        remainderTitle: `${verbUnitMatch[1].trim()} ${verbUnitMatch[4].trim()}`.trim(),
      };
    }
  }

  return null;
}

function stripSessionTag(title: string): string {
  return title
    .replace(/\s*\((?:Session|Part)\s*\d+\/\d+\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatSliceNumber(val: number): string {
  return Number.isInteger(val) ? String(val) : String(Math.round(val * 10) / 10);
}

export function buildSplitTaskSessions(params: {
  task: DailyTask;
  parts: number;
  scheduleMode: 'same_day' | 'spread_days';
  sessionDifficulty: TaskDifficulty;
  todayKey: string;
}): SplitTaskSessionDraft[] {
  const parts = Math.min(4, Math.max(2, Math.round(params.parts)));
  const cleanTitle = stripSessionTag(params.task.title);
  const parsed = parseTaskUnitRange(cleanTitle);
  const baseDateKey =
    params.task.scheduledDate < params.todayKey ? params.todayKey : params.task.scheduledDate;

  const isBoss = /^\[BOSS\]/i.test(cleanTitle);
  const titleBody = isBoss ? cleanTitle.replace(/^\[BOSS\]\s*/i, '').trim() : cleanTitle;

  const sessions: SplitTaskSessionDraft[] = [];

  for (let i = 0; i < parts; i++) {
    const scheduledDate =
      params.scheduleMode === 'same_day'
        ? baseDateKey
        : addDaysToDateKey(baseDateKey, i);

    let sessionTitle: string;

    if (parsed && Number.isInteger(parsed.start) && Number.isInteger(parsed.end) && parsed.total >= parts) {
      // Exact integer unit split (e.g. Pages 1–100 / 2 => 1–50, 51–100)
      const sliceStart = parsed.start + Math.floor((i * parsed.total) / parts);
      const sliceEnd =
        i === parts - 1
          ? parsed.end
          : parsed.start + Math.floor(((i + 1) * parsed.total) / parts) - 1;

      const looksLikePrefix = new RegExp(`^${parsed.unitLabel}\\s+\\d`, 'i').test(titleBody);
      if (looksLikePrefix) {
        const tail = parsed.remainderTitle ? `: ${parsed.remainderTitle}` : '';
        sessionTitle = `${parsed.unitLabel} ${sliceStart}–${sliceEnd} (Session ${i + 1}/${parts})${tail}`;
      } else {
        const sliceCount = Math.max(1, sliceEnd - sliceStart + 1);
        const verbMatch = titleBody.match(/^([A-Za-z]+)/);
        const verb = verbMatch ? verbMatch[1] : 'Complete';
        const afterUnit = titleBody
          .replace(
            /^(?:Read|Solve|Complete|Review|Write|Do|Study|Practice|Watch)\s+\d+(?:\.\d+)?\s+[A-Za-z]+\s*/i,
            ''
          )
          .trim();
        const suffix = afterUnit ? ` ${afterUnit}` : '';
        sessionTitle = `${verb} ${sliceCount} ${parsed.unitLabel} (Session ${i + 1}/${parts})${suffix}`;
      }
    } else if (parsed && parsed.total >= 2) {
      const sliceCount = parsed.total / parts;
      const tail = parsed.remainderTitle ? `: ${parsed.remainderTitle}` : '';
      sessionTitle = `${parsed.unitLabel} ~${formatSliceNumber(sliceCount)} (Session ${i + 1}/${parts})${tail}`;
    } else {
      sessionTitle = `${titleBody} (Session ${i + 1}/${parts})`;
    }

    if (isBoss && !/^\[BOSS\]/i.test(sessionTitle)) {
      sessionTitle = `[BOSS] ${sessionTitle}`;
    }

    sessions.push({
      title: sessionTitle.slice(0, 160),
      difficulty: params.sessionDifficulty,
      scheduledDate,
    });
  }

  return sessions;
}

export function isLongTermGoalTask(task: DailyTask, goals: Goal[]): boolean {
  if (task.questType === 'side' || task.goalId === 'side_quest' || task.isRecoveryQuest) {
    return false;
  }
  return goals.some((g) => g.id === task.goalId);
}

/**
 * Finds the best existing target deadline for a goal based on its furthest scheduled task
 * or createdAt + targetDays.
 */
export function resolveGoalEndDate(
  goal: Goal,
  goalTasks: DailyTask[],
  todayKey: string
): string {
  const scheduledDates = goalTasks.map((t) => t.scheduledDate).filter(Boolean).sort();
  const furthestScheduled = scheduledDates[scheduledDates.length - 1];

  const createdKey = goal.createdAt && /^\d{4}-\d{2}-\d{2}/.test(goal.createdAt)
    ? goal.createdAt.slice(0, 10)
    : todayKey;
  const targetFromCreation = addDaysToDateKey(createdKey, Math.max(1, goal.targetDays) - 1);

  if (furthestScheduled && furthestScheduled >= targetFromCreation) {
    return furthestScheduled;
  }
  return targetFromCreation;
}

/**
 * Deterministically checks all active long-term goals for missed/overdue tasks
 * (`scheduledDate < todayKey && !completed`) that would delay goal completion,
 * and redistributes all remaining incomplete tasks evenly from `todayKey`
 * through the goal's deadline (extending only if overdue tasks would overload a single day).
 */
export function analyzeAndRestructureDelayedGoals(params: {
  goals: Goal[];
  tasks: DailyTask[];
  todayKey: string;
}): RestructuredGoalSummary[] {
  const { goals, tasks, todayKey } = params;
  const summaries: RestructuredGoalSummary[] = [];

  for (const goal of goals) {
    const goalTasks = tasks.filter(
      (t) =>
        t.goalId === goal.id &&
        !t.isRecoveryQuest &&
        (t.questType ?? 'main') === 'main'
    );
    if (goalTasks.length === 0) continue;

    const completedCount = Math.max(
      goal.completedSteps,
      goalTasks.filter((t) => t.completed).length
    );
    const totalCount = Math.max(goal.totalSteps, goalTasks.length);
    if (completedCount >= totalCount && goalTasks.every((t) => t.completed)) {
      continue;
    }

    const incompleteTasks = goalTasks
      .filter((t) => !t.completed)
      .sort((a, b) => {
        const aBoss = /^\[BOSS\]/i.test(a.title) || a.difficulty === 'S' ? 1 : 0;
        const bBoss = /^\[BOSS\]/i.test(b.title) || b.difficulty === 'S' ? 1 : 0;
        if (aBoss !== bBoss) return aBoss - bBoss;
        return a.scheduledDate.localeCompare(b.scheduledDate) || a.id.localeCompare(b.id);
      });

    const overdueTasks = incompleteTasks.filter((t) => t.scheduledDate < todayKey);
    if (overdueTasks.length === 0) continue;

    const previousEndDate = resolveGoalEndDate(goal, goalTasks, todayKey);
    let daysRemaining = diffDaysBetweenKeys(todayKey, previousEndDate) + 1;
    let extendedDays = 0;

    // Ensure at least 1 day per 2 remaining tasks (max 2 sessions/day) if deadline already passed or is too tight
    const minWindowForCount = Math.max(
      1,
      Math.min(Math.max(1, goal.targetDays), Math.ceil(incompleteTasks.length / 2))
    );
    if (daysRemaining < 1) {
      extendedDays = Math.max(1, Math.min(7, minWindowForCount)) - daysRemaining;
      daysRemaining = Math.max(1, Math.min(7, minWindowForCount));
    } else if (incompleteTasks.length > daysRemaining * 2) {
      const targetWindow = Math.min(daysRemaining + 7, Math.ceil(incompleteTasks.length / 2));
      extendedDays = Math.max(0, targetWindow - daysRemaining);
      daysRemaining = targetWindow;
    }

    const targetEndDate = addDaysToDateKey(todayKey, Math.max(0, daysRemaining - 1));
    const rescheduledTasks: RescheduledTaskMove[] = [];

    const hasTrailingBoss =
      incompleteTasks.length > 1 &&
      (/^\[BOSS\]/i.test(incompleteTasks[incompleteTasks.length - 1].title) ||
        incompleteTasks[incompleteTasks.length - 1].difficulty === 'S');

    const regularCount = hasTrailingBoss
      ? incompleteTasks.length - 1
      : incompleteTasks.length;

    incompleteTasks.forEach((task, idx) => {
      let newDate: string;
      if (hasTrailingBoss && idx === incompleteTasks.length - 1) {
        newDate = targetEndDate;
      } else if (daysRemaining <= 1 || regularCount <= 1) {
        newDate = todayKey;
      } else {
        const slot = Math.min(
          daysRemaining - 1,
          Math.floor((idx * daysRemaining) / regularCount)
        );
        newDate = addDaysToDateKey(todayKey, slot);
      }

      if (newDate !== task.scheduledDate) {
        rescheduledTasks.push({
          taskId: task.id,
          title: task.title,
          oldDate: task.scheduledDate,
          newDate,
        });
      }
    });

    if (rescheduledTasks.length > 0) {
      summaries.push({
        goalId: goal.id,
        goalTitle: goal.title,
        missedCount: overdueTasks.length,
        movedTaskCount: rescheduledTasks.length,
        previousEndDate,
        targetEndDate,
        extendedDays,
        rescheduledTasks,
      });
    }
  }

  return summaries;
}

/**
 * Counts how many active long-term goal tasks are currently overdue (`scheduledDate < todayKey`).
 */
export function getOverdueGoalTasks(
  tasks: DailyTask[],
  goals: Goal[],
  todayKey: string
): DailyTask[] {
  return tasks
    .filter(
      (t) =>
        !t.completed &&
        t.scheduledDate < todayKey &&
        isLongTermGoalTask(t, goals)
    )
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.id.localeCompare(b.id));
}
