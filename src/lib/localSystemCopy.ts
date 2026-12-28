import { DailyTask, HunterProfile, TaskDifficulty } from './systemEngine';
import { BriefingResultPayload, EvaluationResultPayload, PenaltyTaskResultPayload } from './aiClient';

const RANK_WEIGHT: Record<TaskDifficulty, number> = {
  E: 1,
  D: 2,
  C: 3,
  B: 4,
  A: 5,
  S: 6,
};

export function buildLocalBriefing(params: {
  profile: HunterProfile;
  todayTasks: DailyTask[];
  shiftLabel?: string;
}): BriefingResultPayload {
  const pending = params.todayTasks.filter((t) => !t.completed);
  const completed = params.todayTasks.length - pending.length;

  if (pending.length === 0) {
    return {
      message:
        completed > 0
          ? `[SYSTEM] All ${completed} quests cleared today. Streak stands at ${params.profile.currentStreak} days.`
          : `[SYSTEM] No quests scheduled yet today. Add one priority quest to lock in today's streak.`,
      focusQuestTitle: null,
    };
  }

  const sorted = [...pending].sort(
    (a, b) => (RANK_WEIGHT[b.difficulty] ?? 1) - (RANK_WEIGHT[a.difficulty] ?? 1)
  );
  const focus = sorted[0];
  const shiftNote = params.shiftLabel ? ` (${params.shiftLabel})` : '';
  return {
    message: `[SYSTEM] ${pending.length} pending today${shiftNote}. Start with "${focus.title}" (${focus.difficulty}-Rank) to secure momentum.`,
    focusQuestTitle: focus.title,
  };
}

export function buildLocalEodEvaluation(params: {
  todayTasks: DailyTask[];
  missedTodayCount: number;
  streak: number;
}): EvaluationResultPayload {
  const total = params.todayTasks.length;
  const completed = params.todayTasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  let difficulty_change: -1 | 0 | 1 = 0;
  if (params.missedTodayCount >= 2 || (total >= 3 && completionPct < 50)) {
    difficulty_change = -1;
  } else if (total >= 3 && completed === total && params.missedTodayCount === 0 && params.streak >= 2) {
    difficulty_change = 1;
  }

  const pendingByBucket = new Map<string, number>();
  for (const t of params.todayTasks) {
    if (!t.completed) {
      const bucket = t.primaryStat ?? (t.goalId === 'side_quest' ? 'Side Quests' : 'Main Quests');
      pendingByBucket.set(bucket, (pendingByBucket.get(bucket) ?? 0) + 1);
    }
  }
  const topWeakBucket = [...pendingByBucket.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  if (total === 0) {
    return {
      verdict: '[SYSTEM] No quests logged today. Queue 1-2 concrete tasks for tomorrow.',
      weakest_point: 'No daily target set',
      difficulty_change: 0,
    };
  }

  if (completed === total && params.missedTodayCount === 0) {
    return {
      verdict: `[SYSTEM] Full clear: ${completed}/${total} quests done. Streak holds at ${params.streak} days.`,
      weakest_point: 'None — full completion',
      difficulty_change,
    };
  }

  return {
    verdict: `[SYSTEM] ${completed}/${total} quests completed (${completionPct}%), ${pending} remaining. ${
      difficulty_change === -1
        ? 'Load eased by 1 rank for tomorrow.'
        : 'Clear or lighten tomorrow early.'
    }`,
    weakest_point: topWeakBucket ? `${topWeakBucket} backlog` : 'Unfinished priority quests',
    difficulty_change,
  };
}

export function buildLocalPenaltyBriefing(missedCount: number, xpAtRisk: number): string {
  return `[SYSTEM] ${missedCount} missed quests recorded. Clear a timed recovery trial or accept -${xpAtRisk} XP to reset.`;
}

const PENALTY_TRIAL_POOL: Array<{ task: string; minutes: number; minWeight: number }> = [
  { task: '15-minute phone-free deep focus block', minutes: 15, minWeight: 0 },
  { task: '20-minute timed review of your top priority', minutes: 20, minWeight: 2 },
  { task: '15-minute brisk walk + stretch reset', minutes: 15, minWeight: 0 },
  { task: '25-minute distraction-free sprint on overdue work', minutes: 25, minWeight: 4 },
  { task: '10-minute desk reset and clear tomorrow list', minutes: 10, minWeight: 0 },
];

export function buildLocalPenaltyTask(missedRanks: TaskDifficulty[]): PenaltyTaskResultPayload {
  const avgWeight =
    missedRanks.length > 0
      ? missedRanks.reduce((sum, r) => sum + (RANK_WEIGHT[r] ?? 2), 0) / missedRanks.length
      : 2;
  const eligible = PENALTY_TRIAL_POOL.filter((item) => avgWeight >= item.minWeight);
  const pool = eligible.length > 0 ? eligible : PENALTY_TRIAL_POOL;
  const idx = Math.floor(Date.now() / 60_000) % pool.length;
  return {
    task: pool[idx].task,
    minutes: pool[idx].minutes,
  };
}
