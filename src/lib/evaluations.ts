import {
  DailyHistoryEntry,
  DailyTask,
  getLevelProgress,
  getLocalDateKey,
  getRankFromXp,
  Goal,
  HunterProfile,
  HunterRank,
  MonthlyEvaluationStats,
  RankStatPair,
  SystemEvaluationRecord,
  TaskDifficulty,
  WeeklyEvaluationStats,
  WeeklyRateStat,
} from './systemEngine';

const ALL_RANKS: TaskDifficulty[] = ['E', 'D', 'C', 'B', 'A', 'S'];

export function getMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return monthKey;
  }
  if (m === 1) {
    return `${y - 1}-12`;
  }
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function getTaskCategoryLabel(task: DailyTask, goals: Goal[]): string {
  if ((task.questType ?? (task.goalId === 'side_quest' ? 'side' : 'main')) === 'side') {
    return 'Side Quest';
  }
  const parent = goals.find((g) => g.id === task.goalId);
  return parent?.category ?? 'Skill';
}

export function recordDailyActivity(
  history: Record<string, DailyHistoryEntry>,
  dateKey: string,
  patch: {
    completedDelta?: number;
    missedDelta?: number;
    totalHint?: number;
    xpGainedDelta?: number;
    xpLostDelta?: number;
    penaltyDimensionsEnteredDelta?: number;
    streakValue?: number;
    rankCompleted?: TaskDifficulty;
    rankMissed?: TaskDifficulty;
    categoryCompleted?: string;
    categoryMissed?: string;
  }
): Record<string, DailyHistoryEntry> {
  const existing: DailyHistoryEntry = history[dateKey] ?? {
    completed: 0,
    total: 0,
    xpNet: 0,
  };

  const completed = Math.max(0, existing.completed + (patch.completedDelta ?? 0));
  const missed = Math.max(0, (existing.missed ?? 0) + (patch.missedDelta ?? 0));
  const xpGained = Math.max(
    0,
    (existing.xpGained ?? Math.max(0, existing.xpNet)) + (patch.xpGainedDelta ?? 0)
  );
  const xpLost = Math.max(
    0,
    (existing.xpLost ?? Math.max(0, -existing.xpNet)) + (patch.xpLostDelta ?? 0)
  );
  const xpNet = existing.xpNet + (patch.xpGainedDelta ?? 0) - (patch.xpLostDelta ?? 0);
  const total = Math.max(existing.total, patch.totalHint ?? 0, completed + missed);

  const nextRankCompleted = { ...(existing.rankCompleted ?? {}) };
  if (patch.rankCompleted) {
    nextRankCompleted[patch.rankCompleted] = (nextRankCompleted[patch.rankCompleted] ?? 0) + 1;
  }

  const nextRankMissed = { ...(existing.rankMissed ?? {}) };
  if (patch.rankMissed) {
    nextRankMissed[patch.rankMissed] = (nextRankMissed[patch.rankMissed] ?? 0) + 1;
  }

  const nextCategoryCompleted = { ...(existing.categoryCompleted ?? {}) };
  if (patch.categoryCompleted) {
    nextCategoryCompleted[patch.categoryCompleted] =
      (nextCategoryCompleted[patch.categoryCompleted] ?? 0) + 1;
  }

  const nextCategoryMissed = { ...(existing.categoryMissed ?? {}) };
  if (patch.categoryMissed) {
    nextCategoryMissed[patch.categoryMissed] =
      (nextCategoryMissed[patch.categoryMissed] ?? 0) + 1;
  }

  const nextMaxStreak = Math.max(existing.maxStreak ?? 0, patch.streakValue ?? 0);
  const nextPenaltyDims =
    (existing.penaltyDimensionsEntered ?? 0) + (patch.penaltyDimensionsEnteredDelta ?? 0);

  return {
    ...history,
    [dateKey]: {
      completed,
      total,
      xpNet,
      xpGained,
      xpLost,
      missed,
      penaltyDimensionsEntered: nextPenaltyDims,
      maxStreak: nextMaxStreak,
      rankCompleted: nextRankCompleted,
      rankMissed: nextRankMissed,
      categoryCompleted: nextCategoryCompleted,
      categoryMissed: nextCategoryMissed,
    },
  };
}

function getDateWindowKeys(endDate: Date, daysCount: number): string[] {
  const keys: string[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(endDate.getDate() - i);
    keys.push(getLocalDateKey(d));
  }
  return keys;
}

function computeWindowCompletion(
  dayKeys: string[],
  profile: HunterProfile,
  tasks: DailyTask[]
): { completed: number; total: number; ratePct: number } {
  let completed = 0;
  let total = 0;

  for (const dayKey of dayKeys) {
    const hist = profile.dailyHistory?.[dayKey];
    const dayTasks = tasks.filter((t) => t.scheduledDate === dayKey && !t.isRecoveryQuest);
    const taskDone = dayTasks.filter((t) => t.completed).length;
    const taskTotal = dayTasks.length;

    const dayCompleted = Math.max(hist?.completed ?? 0, taskDone);
    const dayMissed = hist?.missed ?? 0;
    const dayTotal = Math.max(hist?.total ?? 0, taskTotal, dayCompleted + dayMissed);

    completed += dayCompleted;
    total += dayTotal;
  }

  const ratePct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  return { completed, total, ratePct };
}

export function computeWeeklyEvaluationStats(
  profile: HunterProfile,
  tasks: DailyTask[],
  goals: Goal[],
  endDate: Date = new Date()
): WeeklyEvaluationStats {
  const weekKey = getLocalDateKey(endDate);
  const dayKeys = getDateWindowKeys(endDate, 7);
  const { ratePct } = computeWindowCompletion(dayKeys, profile, tasks);

  let bestStreak = 0;
  for (const dayKey of dayKeys) {
    const dayMax = profile.dailyHistory?.[dayKey]?.maxStreak ?? 0;
    if (dayMax > bestStreak) bestStreak = dayMax;
  }
  if (bestStreak === 0 && dayKeys.includes(profile.lastActiveDate)) {
    bestStreak = profile.currentStreak;
  }
  bestStreak = Math.max(bestStreak, profile.currentStreak);

  const catTotals: Record<string, { completed: number; missedOrOpen: number }> = {};
  const addCat = (cat: string, doneDelta: number, missDelta: number) => {
    if (!catTotals[cat]) {
      catTotals[cat] = { completed: 0, missedOrOpen: 0 };
    }
    catTotals[cat].completed += doneDelta;
    catTotals[cat].missedOrOpen += missDelta;
  };

  for (const dayKey of dayKeys) {
    const hist = profile.dailyHistory?.[dayKey];
    const dayTasks = tasks.filter((t) => t.scheduledDate === dayKey && !t.isRecoveryQuest);

    if (hist?.categoryCompleted) {
      for (const [cat, count] of Object.entries(hist.categoryCompleted)) {
        addCat(cat, count, 0);
      }
    } else {
      for (const t of dayTasks) {
        if (t.completed) {
          addCat(getTaskCategoryLabel(t, goals), 1, 0);
        }
      }
    }

    if (hist?.categoryMissed) {
      for (const [cat, count] of Object.entries(hist.categoryMissed)) {
        addCat(cat, 0, count);
      }
    }
    // Include currently pending tasks in the window as incomplete attempts for category weakness
    for (const t of dayTasks) {
      if (!t.completed) {
        addCat(getTaskCategoryLabel(t, goals), 0, 1);
      }
    }
  }

  let weakestCategory: string = goals[0]?.category ?? 'Skill';
  let lowestRate = Infinity;
  let highestMissed = -1;

  for (const [cat, counts] of Object.entries(catTotals)) {
    const total = counts.completed + counts.missedOrOpen;
    if (total === 0) continue;
    const rate = counts.completed / total;
    if (
      rate < lowestRate - 0.001 ||
      (Math.abs(rate - lowestRate) <= 0.001 && counts.missedOrOpen > highestMissed)
    ) {
      lowestRate = rate;
      highestMissed = counts.missedOrOpen;
      weakestCategory = cat;
    }
  }

  return {
    weekKey,
    completionRatePct: ratePct,
    bestStreak,
    weakestCategory,
  };
}

export function resolveMonthlyTargetKey(
  now: Date,
  evaluations: SystemEvaluationRecord[]
): { targetMonthKey: string; triggerMonthKey: string } {
  const triggerMonthKey = getMonthKey(now);
  if (now.getDate() === 1) {
    const prevMonthKey = getPreviousMonthKey(triggerMonthKey);
    const prevAlreadyEvaluated = evaluations.some(
      (ev) => ev.type === 'monthly' && ev.periodKey === prevMonthKey
    );
    if (!prevAlreadyEvaluated) {
      return { targetMonthKey: prevMonthKey, triggerMonthKey };
    }
  }
  return { targetMonthKey: triggerMonthKey, triggerMonthKey };
}

export function computeMonthlyEvaluationStats(params: {
  monthKey: string;
  profile: HunterProfile;
  tasks: DailyTask[];
  goals: Goal[];
  todayDate?: Date;
  includeCurrentWeekRate?: boolean;
}): MonthlyEvaluationStats {
  const { monthKey, profile, tasks, goals, todayDate = new Date(), includeCurrentWeekRate = true } = params;
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInMonth =
    Number.isFinite(year) && Number.isFinite(month)
      ? new Date(year, month, 0).getDate()
      : 30;

  const monthPrefix = `${monthKey}-`;
  const monthDays: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    monthDays.push(`${monthPrefix}${String(day).padStart(2, '0')}`);
  }

  const questsByRank: Record<TaskDifficulty, RankStatPair> = {
    E: { completed: 0, missed: 0 },
    D: { completed: 0, missed: 0 },
    C: { completed: 0, missed: 0 },
    B: { completed: 0, missed: 0 },
    A: { completed: 0, missed: 0 },
    S: { completed: 0, missed: 0 },
  };

  let xpGained = 0;
  let xpLost = 0;
  let penaltyDimensionsEntered = 0;
  let bestStreak = 0;
  const todayKey = getLocalDateKey(todayDate);

  for (const dayKey of monthDays) {
    const hist = profile.dailyHistory?.[dayKey];
    const dayTasks = tasks.filter((t) => t.scheduledDate === dayKey && !t.isRecoveryQuest);

    if (hist) {
      const gained = hist.xpGained !== undefined ? hist.xpGained : Math.max(0, hist.xpNet);
      const lost = hist.xpLost !== undefined ? hist.xpLost : Math.max(0, -hist.xpNet);
      xpGained += gained;
      xpLost += lost;
      penaltyDimensionsEntered += hist.penaltyDimensionsEntered ?? 0;
      if ((hist.maxStreak ?? 0) > bestStreak) {
        bestStreak = hist.maxStreak ?? 0;
      }

      if (hist.rankCompleted) {
        for (const rank of ALL_RANKS) {
          questsByRank[rank].completed += hist.rankCompleted[rank] ?? 0;
        }
      } else {
        for (const t of dayTasks) {
          if (t.completed) {
            questsByRank[t.difficulty].completed += 1;
          }
        }
      }

      if (hist.rankMissed) {
        for (const rank of ALL_RANKS) {
          questsByRank[rank].missed += hist.rankMissed[rank] ?? 0;
        }
      } else if (dayKey < todayKey) {
        for (const t of dayTasks) {
          if (!t.completed) {
            questsByRank[t.difficulty].missed += 1;
          }
        }
      }
    } else {
      for (const t of dayTasks) {
        if (t.completed) {
          questsByRank[t.difficulty].completed += 1;
          xpGained += t.xpAwarded ?? 0;
        } else if (dayKey < todayKey) {
          questsByRank[t.difficulty].missed += 1;
        }
      }
    }
  }

  if (monthKey === getMonthKey(todayDate)) {
    bestStreak = Math.max(bestStreak, profile.currentStreak);
  }

  const weekBuckets: Array<{ label: string; keys: string[] }> = [
    { label: 'Week 1 (1–7)', keys: monthDays.slice(0, 7) },
    { label: 'Week 2 (8–14)', keys: monthDays.slice(7, 14) },
    { label: 'Week 3 (15–21)', keys: monthDays.slice(14, 21) },
    { label: `Week 4 (22–${daysInMonth})`, keys: monthDays.slice(21) },
  ];

  const weeklyCompletionRates: WeeklyRateStat[] = weekBuckets
    .filter((b) => b.keys.length > 0)
    .map((bucket) => {
      const stats = computeWindowCompletion(bucket.keys, profile, tasks);
      return {
        weekLabel: bucket.label,
        completed: stats.completed,
        total: stats.total,
        ratePct: stats.ratePct,
      };
    });

  if (includeCurrentWeekRate) {
    const trailing7Keys = getDateWindowKeys(todayDate, 7);
    const trailingStats = computeWindowCompletion(trailing7Keys, profile, tasks);
    weeklyCompletionRates.push({
      weekLabel: 'Latest 7-Day Week',
      completed: trailingStats.completed,
      total: trailingStats.total,
      ratePct: trailingStats.ratePct,
    });
  }

  const completedGoalCount = goals.filter((g) => g.completedSteps >= g.totalSteps).length;
  const goalsCompleted = Math.max(completedGoalCount, profile.goalsCompleted);

  const sevenDaysAgo = new Date(todayDate);
  sevenDaysAgo.setDate(todayDate.getDate() - 7);
  const sevenDaysAgoKey = getLocalDateKey(sevenDaysAgo);

  let goalsStalled = 0;
  for (const g of goals) {
    if (g.completedSteps >= g.totalSteps) continue;
    const goalTasks = tasks.filter((t) => t.goalId === g.id);
    const hasRecentCompletion = goalTasks.some(
      (t) => t.completed && t.scheduledDate >= sevenDaysAgoKey
    );
    const createdDay = g.createdAt.slice(0, 10);
    if (!hasRecentCompletion && (createdDay < todayKey || goalTasks.some((t) => !t.completed && t.scheduledDate < todayKey))) {
      goalsStalled += 1;
    } else if (!hasRecentCompletion && goalTasks.length === 0) {
      goalsStalled += 1;
    }
  }

  const currentLevel = getLevelProgress(profile.totalXp).level;
  const currentRank = getRankFromXp(profile.totalXp).rank;
  const startSnap = profile.monthStartSnapshot;
  let startLevel = currentLevel;
  let startRank: HunterRank = currentRank;

  if (startSnap && startSnap.monthKey === monthKey) {
    startLevel = startSnap.level;
    startRank = startSnap.rank;
  } else {
    const earliestHistoryKey = Object.keys(profile.dailyHistory || {}).sort()[0];
    if (!earliestHistoryKey || earliestHistoryKey.startsWith(monthPrefix)) {
      startLevel = 1;
      startRank = 'E';
    }
  }

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    xpGained,
    xpLost,
    questsByRank,
    weeklyCompletionRates,
    bestStreak,
    penaltyDimensionsEntered,
    goalsCompleted,
    goalsStalled,
    levelChange: {
      startLevel,
      endLevel: currentLevel,
      delta: currentLevel - startLevel,
      startRank,
      endRank: currentRank,
    },
  };
}

export function canRunMonthlyEvaluation(
  profile: HunterProfile,
  now: Date = new Date()
): { allowed: boolean; reason?: string } {
  const todayKey = getLocalDateKey(now);
  const monthKey = getMonthKey(now);

  if (profile.lastMonthlyEvalMonth === monthKey) {
    return {
      allowed: false,
      reason: `Monthly evaluation already generated for ${formatMonthLabel(monthKey)} (max 1 per month).`,
    };
  }
  if (profile.lastEvaluationDate === todayKey) {
    return {
      allowed: false,
      reason: 'An evaluation AI call was already completed today (dedup rule).',
    };
  }
  return { allowed: true };
}

export function canRunWeeklyEvaluation(
  profile: HunterProfile,
  now: Date = new Date()
): { allowed: boolean; reason?: string } {
  const todayKey = getLocalDateKey(now);
  if (now.getDay() !== 0) {
    return { allowed: false, reason: 'Weekly Evaluation runs on Sundays.' };
  }
  if (now.getDate() === 1) {
    return {
      allowed: false,
      reason: 'Skipped because Weekly Evaluation falls on the 1st of the month (Monthly takes priority).',
    };
  }
  if (profile.lastWeeklyEvalDate === todayKey) {
    return {
      allowed: false,
      reason: 'Weekly Evaluation already generated for this Sunday.',
    };
  }
  if (profile.lastEvaluationDate === todayKey) {
    return {
      allowed: false,
      reason: 'An evaluation AI call was already completed today (dedup rule).',
    };
  }
  return { allowed: true };
}
