export type TaskDifficulty = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export type HunterRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS';

export type QuestType = 'main' | 'side';

export type AvatarId =
  | 'shadow_monarch'
  | 'blood_knight'
  | 'light_hunter'
  | 'dai_hero'
  | 'vladilena_milize';

export interface AvatarOption {
  id: AvatarId;
  label: string;
  subtitle: string;
  imagePath: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  {
    id: 'shadow_monarch',
    label: 'Shadow Monarch',
    subtitle: 'Sung Jin-Woo Crest',
    imagePath: '/src/assets/images/avatar_shadow_monarch_1796311881491.jpg',
  },
  {
    id: 'blood_knight',
    label: 'Crimson Commander',
    subtitle: 'Igris Helm',
    imagePath: '/src/assets/images/avatar_blood_knight_1796311881416.jpg',
  },
  {
    id: 'light_hunter',
    label: 'Sword Dancer',
    subtitle: 'Cha Hae-In Crest',
    imagePath: '/src/assets/images/avatar_light_hunter_1796311884098.jpg',
  },
  {
    id: 'dai_hero',
    label: 'Dai',
    subtitle: 'Dragon Quest Crest',
    imagePath: '/src/assets/images/avatar_dai_hero_1796320895001.jpg',
  },
  {
    id: 'vladilena_milize',
    label: 'Vladilena Milizé',
    subtitle: '86 Handler One',
    imagePath: '/src/assets/images/avatar_vladilena_milize_1796320894607.jpg',
  },
];

export function normalizeAvatarId(avatarId?: string): AvatarId {
  const match = AVATAR_OPTIONS.find((a) => a.id === avatarId);
  return match ? match.id : 'shadow_monarch';
}

export function getAvatarOption(avatarId?: string): AvatarOption {
  return AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
}

export interface RankTier {
  rank: HunterRank;
  title: string;
  minLevel: number;
  maxLevel: number | null;
  minXp: number;
  accentColor: string;
  description: string;
}

export interface DifficultyConfig {
  difficulty: TaskDifficulty;
  label: string;
  estimatedMinutes: string;
  baseXp: number;
  baseRewardPoints: number;
  penaltyXpLoss: number;
}

export type AttributeKey = 'STR' | 'AGI' | 'VIT' | 'INT' | 'PER';

export interface AttributeState {
  level: number;
  xp: number; // 0..99 (flat 100 XP per level)
}

export type HunterAttributes = Record<AttributeKey, AttributeState>;

export interface RecentStatGain {
  id: string;
  taskTitle: string;
  stat: AttributeKey;
  xp: number;
  leveledUp: boolean;
  newLevel: number;
  timestamp: string;
}

export interface DailyTask {
  id: string;
  goalId: string;
  questType?: QuestType;
  habitId?: string;
  title: string;
  difficulty: TaskDifficulty;
  scheduledDate: string; // YYYY-MM-DD
  completed: boolean;
  completedAt?: string;
  isRecoveryQuest?: boolean;
  xpAwarded?: number;
  rewardPointsAwarded?: number;
  primaryStat?: AttributeKey;
  statXpAwarded?: number;
  pinned?: boolean;
  estimatedMinutes?: number;
  timeSlotLabel?: string;
  placementReason?: string;
}

export interface Goal {
  id: string;
  title: string;
  category: 'Fitness' | 'Career' | 'Skill' | 'Mindset' | 'Finance' | 'Creative';
  targetDays: number;
  completedSteps: number;
  totalSteps: number;
  unitLabel?: string;
  targetUnits?: number;
  completedUnits?: number;
  paused?: boolean;
  pausedAt?: string;
  createdAt: string;
  completedAt?: string;
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  cost: number;
  category: 'Leisure' | 'Entertainment' | 'Social' | 'System Buff';
  redeemedCount: number;
}

export type PenaltyMode = 'warning' | 'choice' | 'dimension' | 'recovery';

export const PENALTY_DIMENSION_DURATION_MS = 30 * 60 * 1000;

export interface PenaltyState {
  active: boolean;
  mode?: PenaltyMode;
  triggeredDate: string;
  missedTasksCount: number;
  missedRanks?: TaskDifficulty[];
  xpDeducted: number;
  pendingPenaltyXp?: number;
  recoveryTarget: number;
  recoveryCompleted: number;
  reason: string;
  dimensionExpiresAt?: number;
  dimensionSystemTask?: { task: string; minutes: number } | null;
  dimensionPartnerTask?: string | null;
}

export const PENALTY_DIMENSION_TASKS = [
  {
    id: 'pushups_50',
    title: '50 Push-ups',
    detail: 'Complete 50 clean push-ups (broken into sets if needed) to stabilize your body.',
  },
  {
    id: 'phone_off_read_20',
    title: 'Turn off your phone and read for 20 minutes',
    detail: 'Disconnect completely from screens and read a book or study material for 20 minutes.',
  },
] as const;

export interface BadgeDefinition {
  id: string;
  name: string;
  titleReward: string;
  description: string;
  requirementLabel: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Monarch';
}

export interface TitleDefinition {
  id: string;
  title: string;
  rarity: 'Starter' | 'Common' | 'Rare' | 'Epic' | 'Monarch' | 'National';
  conditionText: string;
  badgeId?: string;
  isUnlocked: (profile: HunterProfile, level: number, rank: HunterRank) => boolean;
  getProgressLabel: (profile: HunterProfile, level: number) => string;
}

export type RankCountMap = Partial<Record<TaskDifficulty, number>>;

export interface DailyHistoryEntry {
  completed: number;
  total: number;
  xpNet: number;
  xpGained?: number;
  xpLost?: number;
  missed?: number;
  penaltyDimensionsEntered?: number;
  maxStreak?: number;
  rankCompleted?: RankCountMap;
  rankMissed?: RankCountMap;
  categoryCompleted?: Record<string, number>;
  categoryMissed?: Record<string, number>;
}

export interface MonthStartSnapshot {
  monthKey: string; // YYYY-MM
  level: number;
  rank: HunterRank;
}

export interface RankStatPair {
  completed: number;
  missed: number;
}

export interface WeeklyRateStat {
  weekLabel: string;
  completed: number;
  total: number;
  ratePct: number;
}

export interface RestructuredGoalSnapshot {
  goalId: string;
  goalTitle: string;
  missedCount: number;
  movedTaskCount: number;
  previousEndDate: string;
  targetEndDate: string;
  extendedDays: number;
}

export interface WeeklyEvaluationStats {
  weekKey: string;
  completionRatePct: number;
  bestStreak: number;
  weakestCategory: string;
  restructuredGoals?: RestructuredGoalSnapshot[];
}

export interface MonthlyEvaluationStats {
  monthKey: string;
  monthLabel: string;
  xpGained: number;
  xpLost: number;
  questsByRank: Record<TaskDifficulty, RankStatPair>;
  weeklyCompletionRates: WeeklyRateStat[];
  bestStreak: number;
  penaltyDimensionsEntered: number;
  goalsCompleted: number;
  goalsStalled: number;
  levelChange: {
    startLevel: number;
    endLevel: number;
    delta: number;
    startRank: HunterRank;
    endRank: HunterRank;
  };
}

export interface WeeklyEvaluationAIOutput {
  assessment: string;
  boss_quest: {
    title: string;
    rank: 'S';
  };
}

export interface MonthlyEvaluationAIOutput {
  assessment: string;
  strongest_area: string;
  weakest_area: string;
  trend: 'up' | 'flat' | 'down';
  next_month_focus: string;
  boss_quest: {
    title: string;
    rank: 'S';
  };
}

export interface WeeklyEvaluationRecord {
  id: string;
  type: 'weekly';
  periodKey: string;
  generatedDate: string;
  bossQuestAdded: boolean;
  stats: WeeklyEvaluationStats;
  aiResult: WeeklyEvaluationAIOutput;
}

export interface MonthlyEvaluationRecord {
  id: string;
  type: 'monthly';
  periodKey: string;
  generatedDate: string;
  bossQuestAdded: boolean;
  stats: MonthlyEvaluationStats;
  aiResult: MonthlyEvaluationAIOutput;
}

export type SystemEvaluationRecord = WeeklyEvaluationRecord | MonthlyEvaluationRecord;

export interface HunterProfile {
  displayName: string;
  equippedTitle: string;
  avatarId?: AvatarId;
  hunterId?: string;
  totalXp: number;
  rewardPoints: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string; // YYYY-MM-DD
  lastRolloverDate: string; // YYYY-MM-DD
  lastEvaluationDate?: string; // YYYY-MM-DD (shared dedup across weekly/monthly)
  lastWeeklyEvalDate?: string; // YYYY-MM-DD
  lastMonthlyEvalMonth?: string; // YYYY-MM
  monthStartSnapshot?: MonthStartSnapshot;
  tasksCompleted: number;
  goalsCompleted: number;
  penaltiesCleared: number;
  streakShields: number;
  unlockedBadgeIds: string[];
  partnerTaskBank?: string[];
  penalty: PenaltyState | null;
  dailyHistory: Record<string, DailyHistoryEntry>;
  attributes?: HunterAttributes;
  recentStatGains?: RecentStatGain[];
  claimedBossWeeks?: string[];
}

export const DIFFICULTY_TABLE: Record<TaskDifficulty, DifficultyConfig> = {
  E: {
    difficulty: 'E',
    label: 'Trivial',
    estimatedMinutes: '5–15 min',
    baseXp: 25,
    baseRewardPoints: 10,
    penaltyXpLoss: 15,
  },
  D: {
    difficulty: 'D',
    label: 'Easy',
    estimatedMinutes: '15–30 min',
    baseXp: 50,
    baseRewardPoints: 20,
    penaltyXpLoss: 30,
  },
  C: {
    difficulty: 'C',
    label: 'Moderate',
    estimatedMinutes: '30–60 min',
    baseXp: 100,
    baseRewardPoints: 40,
    penaltyXpLoss: 60,
  },
  B: {
    difficulty: 'B',
    label: 'Hard',
    estimatedMinutes: '1–2 hrs',
    baseXp: 200,
    baseRewardPoints: 75,
    penaltyXpLoss: 120,
  },
  A: {
    difficulty: 'A',
    label: 'Intense',
    estimatedMinutes: '2–4 hrs',
    baseXp: 350,
    baseRewardPoints: 130,
    penaltyXpLoss: 210,
  },
  S: {
    difficulty: 'S',
    label: 'Boss Milestone',
    estimatedMinutes: 'Deep Focus',
    baseXp: 600,
    baseRewardPoints: 250,
    penaltyXpLoss: 360,
  },
};

/**
 * Progressive RPG level curve.
 * Level 1 starts at 0 XP. Clearing Level L -> L+1 requires 100 * (L^1.35) XP.
 */
export function cumulativeXpForLevel(targetLevel: number): number {
  let total = 0;
  for (let lvl = 1; lvl < targetLevel; lvl++) {
    total += Math.floor(100 * Math.pow(lvl, 1.35));
  }
  return total;
}

export const LEVELS_PER_RANK = 5;

export const RANK_TIERS: RankTier[] = [
  {
    rank: 'E',
    title: 'Awakened Novice',
    minLevel: 1,
    maxLevel: 5,
    minXp: cumulativeXpForLevel(1),
    accentColor: '#64748B',
    description: 'Levels 1–5. Newly awakened to the System; building foundational daily habits.',
  },
  {
    rank: 'D',
    title: 'Gate Runner',
    minLevel: 6,
    maxLevel: 10,
    minXp: cumulativeXpForLevel(6),
    accentColor: '#38BDF8',
    description: 'Levels 6–10. Consistent daily quest execution with growing momentum.',
  },
  {
    rank: 'C',
    title: 'Dungeon Raider',
    minLevel: 11,
    maxLevel: 15,
    minXp: cumulativeXpForLevel(11),
    accentColor: '#0EA5E9',
    description: 'Levels 11–15. Reliable under pressure; tackles moderate & hard goals.',
  },
  {
    rank: 'B',
    title: 'Shadow Vanguard',
    minLevel: 16,
    maxLevel: 20,
    minXp: cumulativeXpForLevel(16),
    accentColor: '#6366F1',
    description: 'Levels 16–20. Elite habit discipline across multi-week streaks.',
  },
  {
    rank: 'A',
    title: "Monarch's Spear",
    minLevel: 21,
    maxLevel: 25,
    minXp: cumulativeXpForLevel(21),
    accentColor: '#8B5CF6',
    description: 'Levels 21–25. Top-tier hunter rarely missing a daily objective.',
  },
  {
    rank: 'S',
    title: 'Shadow Monarch',
    minLevel: 26,
    maxLevel: 30,
    minXp: cumulativeXpForLevel(26),
    accentColor: '#A855F7',
    description: 'Levels 26–30. Mastery over daily quests, goals, and self-command.',
  },
  {
    rank: 'SS',
    title: 'National Sovereign',
    minLevel: 31,
    maxLevel: null,
    minXp: cumulativeXpForLevel(31),
    accentColor: '#C084FC',
    description: 'Level 31+. Pinnacle rank transcending every System threshold.',
  },
];

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'first_awakening',
    name: 'First Awakening',
    titleReward: 'First Stepper',
    description: 'Completed your very first quest inside the System.',
    requirementLabel: '1 Quest Completed',
    rarity: 'Common',
  },
  {
    id: 'double_dungeon',
    name: 'Double Dungeon Survivor',
    titleReward: 'Iron Survivor',
    description: 'Escaped the Penalty Dimension or cleared a Penalty Quest.',
    requirementLabel: '1 Penalty Survived',
    rarity: 'Rare',
  },
  {
    id: 'wolf_slayer',
    name: 'Wolf Slayer',
    titleReward: 'Wolf Slayer',
    description: 'Maintained a flawless daily completion streak for 7 consecutive days.',
    requirementLabel: '7-Day Streak',
    rarity: 'Rare',
  },
  {
    id: 'gate_breaker',
    name: 'Red Gate Breaker',
    titleReward: 'Gate Breaker',
    description: 'Conquered an A-Rank or S-Rank difficulty milestone.',
    requirementLabel: 'Complete A or S Quest',
    rarity: 'Epic',
  },
  {
    id: 'centurion',
    name: 'Shadow Centurion',
    titleReward: 'Centurion of Discipline',
    description: 'Completed 100 daily quests across your journey.',
    requirementLabel: '100 Quests Completed',
    rarity: 'Epic',
  },
  {
    id: 'monarch_ascendant',
    name: 'Arise',
    titleReward: 'Shadow Monarch',
    description: 'Cleared 25 levels to ascend to S-Rank (Level 26).',
    requirementLabel: 'Reach S-Rank (Lv 26)',
    rarity: 'Monarch',
  },
  {
    id: 'national_sovereign',
    name: 'Ruler of Shadows',
    titleReward: 'National Sovereign',
    description: 'Cleared 30 levels to reach the supreme SS-Rank (Level 31).',
    requirementLabel: 'Reach SS-Rank (Lv 31)',
    rarity: 'Monarch',
  },
];

export const TITLE_CATALOG: TitleDefinition[] = [
  {
    id: 'starter_awakened',
    title: 'The Awakened',
    rarity: 'Starter',
    conditionText: 'Default title granted upon awakening to the System.',
    isUnlocked: () => true,
    getProgressLabel: () => 'Unlocked',
  },
  {
    id: 'first_stepper',
    title: 'First Stepper',
    rarity: 'Common',
    conditionText: 'Complete at least 1 Main Quest or Side Quest.',
    badgeId: 'first_awakening',
    isUnlocked: (p) => p.tasksCompleted >= 1 || p.unlockedBadgeIds.includes('first_awakening'),
    getProgressLabel: (p) => `${Math.min(1, p.tasksCompleted)} / 1 quest`,
  },
  {
    id: 'iron_survivor',
    title: 'Iron Survivor',
    rarity: 'Rare',
    conditionText: 'Survive and clear the Penalty Dimension once after 3 missed quests.',
    badgeId: 'double_dungeon',
    isUnlocked: (p) => p.penaltiesCleared >= 1 || p.unlockedBadgeIds.includes('double_dungeon'),
    getProgressLabel: (p) => `${Math.min(1, p.penaltiesCleared)} / 1 penalty cleared`,
  },
  {
    id: 'wolf_slayer',
    title: 'Wolf Slayer',
    rarity: 'Rare',
    conditionText: 'Build a 7-day consecutive daily quest streak.',
    badgeId: 'wolf_slayer',
    isUnlocked: (p) =>
      p.longestStreak >= 7 || p.currentStreak >= 7 || p.unlockedBadgeIds.includes('wolf_slayer'),
    getProgressLabel: (p) => `${Math.min(7, Math.max(p.currentStreak, p.longestStreak))} / 7 days`,
  },
  {
    id: 'gate_breaker',
    title: 'Gate Breaker',
    rarity: 'Epic',
    conditionText: 'Complete any A-Rank or S-Rank difficulty quest.',
    badgeId: 'gate_breaker',
    isUnlocked: (p) => p.unlockedBadgeIds.includes('gate_breaker'),
    getProgressLabel: (p) =>
      p.unlockedBadgeIds.includes('gate_breaker') ? '1 / 1 A/S quest' : '0 / 1 A/S quest',
  },
  {
    id: 'centurion',
    title: 'Centurion of Discipline',
    rarity: 'Epic',
    conditionText: 'Complete 100 total quests (Main or Side Quests).',
    badgeId: 'centurion',
    isUnlocked: (p) => p.tasksCompleted >= 100 || p.unlockedBadgeIds.includes('centurion'),
    getProgressLabel: (p) => `${Math.min(100, p.tasksCompleted)} / 100 quests`,
  },
  {
    id: 'shadow_monarch',
    title: 'Shadow Monarch',
    rarity: 'Monarch',
    conditionText: 'Clear 25 levels to ascend to S-Rank (Level 26+).',
    badgeId: 'monarch_ascendant',
    isUnlocked: (p, level, rank) =>
      level >= 26 ||
      rank === 'S' ||
      rank === 'SS' ||
      p.unlockedBadgeIds.includes('monarch_ascendant'),
    getProgressLabel: (_p, level) => `Level ${Math.min(26, level)} / 26`,
  },
  {
    id: 'national_sovereign',
    title: 'National Sovereign',
    rarity: 'National',
    conditionText: 'Clear 30 levels to ascend to the ultimate SS-Rank (Level 31+).',
    badgeId: 'national_sovereign',
    isUnlocked: (p, level, rank) =>
      level >= 31 || rank === 'SS' || p.unlockedBadgeIds.includes('national_sovereign'),
    getProgressLabel: (_p, level) => `Level ${Math.min(31, level)} / 31`,
  },
];

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLevelProgress(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpForThisLevel: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, totalXp);
  let level = 1;
  let accumulated = 0;

  while (true) {
    const costForNext = Math.floor(100 * Math.pow(level, 1.35));
    if (accumulated + costForNext > safeXp) {
      const xpIntoLevel = safeXp - accumulated;
      return {
        level,
        currentLevelXp: accumulated,
        nextLevelXp: accumulated + costForNext,
        xpIntoLevel,
        xpForThisLevel: costForNext,
        progressPercent: Math.min(100, Math.round((xpIntoLevel / costForNext) * 100)),
      };
    }
    accumulated += costForNext;
    level += 1;
    if (level > 999) break;
  }

  return {
    level: 999,
    currentLevelXp: accumulated,
    nextLevelXp: accumulated,
    xpIntoLevel: 0,
    xpForThisLevel: 1,
    progressPercent: 100,
  };
}

export function getRankFromXp(totalXp: number): RankTier {
  const { level } = getLevelProgress(totalXp);
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (level >= RANK_TIERS[i].minLevel) {
      return RANK_TIERS[i];
    }
  }
  return RANK_TIERS[0];
}

export function getNextRank(currentRank: HunterRank): RankTier | null {
  const idx = RANK_TIERS.findIndex((r) => r.rank === currentRank);
  if (idx === -1 || idx === RANK_TIERS.length - 1) return null;
  return RANK_TIERS[idx + 1];
}

export function getRankAdvancementInfo(totalXp: number): {
  currentRank: RankTier;
  nextRank: RankTier | null;
  level: number;
  levelsIntoCurrentRank: number;
  levelsRemainingForNextRank: number;
  rankProgressPercent: number;
} {
  const { level } = getLevelProgress(totalXp);
  const currentRank = getRankFromXp(totalXp);
  const nextRank = getNextRank(currentRank.rank);

  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      level,
      levelsIntoCurrentRank: LEVELS_PER_RANK,
      levelsRemainingForNextRank: 0,
      rankProgressPercent: 100,
    };
  }

  const levelsIntoCurrentRank = (level - currentRank.minLevel) % LEVELS_PER_RANK;
  const levelsRemainingForNextRank = Math.max(0, nextRank.minLevel - level);
  const rankProgressPercent = Math.min(
    100,
    Math.round((levelsIntoCurrentRank / LEVELS_PER_RANK) * 100)
  );

  return {
    currentRank,
    nextRank,
    level,
    levelsIntoCurrentRank,
    levelsRemainingForNextRank,
    rankProgressPercent,
  };
}

/**
 * Streak bonus multiplier: +5% per active streak day, capped at +50% (1.5x).
 */
export function getStreakMultiplier(streakDays: number): number {
  const bonus = Math.min(Math.max(0, streakDays) * 0.05, 0.5);
  return Number((1 + bonus).toFixed(2));
}

export function calculateTaskReward(
  difficulty: TaskDifficulty,
  streakDays: number,
  isPenaltyActive: boolean
): {
  xp: number;
  rewardPoints: number;
  multiplier: number;
} {
  const config = DIFFICULTY_TABLE[difficulty];
  const multiplier = getStreakMultiplier(streakDays);
  const penaltyFactor = isPenaltyActive ? 0.5 : 1;
  const xp = Math.max(10, Math.round(config.baseXp * multiplier * penaltyFactor));
  const rewardPoints = Math.round(config.baseRewardPoints * (isPenaltyActive ? 0.5 : 1));
  return { xp, rewardPoints, multiplier };
}

const DIFFICULTY_ORDER: TaskDifficulty[] = ['E', 'D', 'C', 'B', 'A', 'S'];

export function shiftDifficultyRank(
  difficulty: TaskDifficulty,
  delta: -1 | 0 | 1
): TaskDifficulty {
  if (delta === 0) return difficulty;
  const idx = DIFFICULTY_ORDER.indexOf(difficulty);
  if (idx === -1) return difficulty;
  const nextIdx = Math.min(DIFFICULTY_ORDER.length - 1, Math.max(0, idx + delta));
  return DIFFICULTY_ORDER[nextIdx];
}

export function evaluateUnlockedBadges(
  profile: HunterProfile,
  completedTaskDifficulty?: TaskDifficulty
): string[] {
  const unlocked = new Set(profile.unlockedBadgeIds);
  const rank = getRankFromXp(profile.totalXp).rank;

  if (profile.tasksCompleted >= 1) unlocked.add('first_awakening');
  if (profile.penaltiesCleared >= 1) unlocked.add('double_dungeon');
  if (profile.currentStreak >= 7 || profile.longestStreak >= 7) unlocked.add('wolf_slayer');
  if (completedTaskDifficulty === 'A' || completedTaskDifficulty === 'S') {
    unlocked.add('gate_breaker');
  }
  if (profile.tasksCompleted >= 100) unlocked.add('centurion');
  if (rank === 'S' || rank === 'SS') unlocked.add('monarch_ascendant');
  if (rank === 'SS') unlocked.add('national_sovereign');

  return Array.from(unlocked);
}

export interface RolloverResult {
  updatedProfile: HunterProfile;
  penaltyTriggered: boolean;
  choiceTriggered: boolean;
  xpLost: number;
  shieldConsumed: boolean;
  missedTasksCount: number;
}

/**
 * Evaluates missed tasks from previous days up to `todayKey` (YYYY-MM-DD).
 * Accumulates missed quests; upon reaching 3 missed quests, triggers the 2-option Penalty Judgment
 * (Deduct XP vs Enter Penalty Dimension).
 */
export function evaluateDailyRollover(
  profile: HunterProfile,
  tasks: DailyTask[],
  todayKey: string = getLocalDateKey(),
  goals: Goal[] = []
): RolloverResult {
  if (profile.lastRolloverDate >= todayKey) {
    return {
      updatedProfile: profile,
      penaltyTriggered: false,
      choiceTriggered: false,
      xpLost: 0,
      shieldConsumed: false,
      missedTasksCount: 0,
    };
  }

  const pausedGoalIds = new Set(goals.filter((g) => g.paused).map((g) => g.id));
  const overdueIncomplete = tasks.filter(
    (t) =>
      !t.completed &&
      !t.isRecoveryQuest &&
      !pausedGoalIds.has(t.goalId) &&
      t.scheduledDate < todayKey &&
      t.scheduledDate >= profile.lastRolloverDate
  );

  if (overdueIncomplete.length === 0) {
    return {
      updatedProfile: {
        ...profile,
        lastRolloverDate: todayKey,
      },
      penaltyTriggered: false,
      choiceTriggered: false,
      xpLost: 0,
      shieldConsumed: false,
      missedTasksCount: 0,
    };
  }

  if (profile.streakShields > 0) {
    return {
      updatedProfile: {
        ...profile,
        streakShields: profile.streakShields - 1,
        lastRolloverDate: todayKey,
      },
      penaltyTriggered: false,
      choiceTriggered: false,
      xpLost: 0,
      shieldConsumed: true,
      missedTasksCount: overdueIncomplete.length,
    };
  }

  const nextHistory: Record<string, DailyHistoryEntry> = { ...(profile.dailyHistory || {}) };
  for (const t of overdueIncomplete) {
    const dayKey = t.scheduledDate || todayKey;
    const prevDay: DailyHistoryEntry = nextHistory[dayKey] ?? {
      completed: 0,
      total: 0,
      xpNet: 0,
    };
    const cat =
      (t.questType ?? (t.goalId === 'side_quest' ? 'side' : 'main')) === 'side'
        ? 'Side Quest'
        : goals.find((g) => g.id === t.goalId)?.category ?? 'Skill';
    const nextRankMissed = { ...(prevDay.rankMissed ?? {}) };
    nextRankMissed[t.difficulty] = (nextRankMissed[t.difficulty] ?? 0) + 1;
    const nextCatMissed = { ...(prevDay.categoryMissed ?? {}) };
    nextCatMissed[cat] = (nextCatMissed[cat] ?? 0) + 1;
    const missed = (prevDay.missed ?? 0) + 1;
    nextHistory[dayKey] = {
      ...prevDay,
      missed,
      total: Math.max(prevDay.total, prevDay.completed + missed),
      rankMissed: nextRankMissed,
      categoryMissed: nextCatMissed,
    };
  }

  const prevWarnings =
    profile.penalty?.mode === 'warning' ? profile.penalty.missedTasksCount : 0;
  const prevPendingXp =
    profile.penalty?.mode === 'warning' ? (profile.penalty.pendingPenaltyXp ?? 0) : 0;
  const prevRanks =
    profile.penalty?.mode === 'warning' && Array.isArray(profile.penalty.missedRanks)
      ? profile.penalty.missedRanks
      : [];

  const newBatchXp = overdueIncomplete.reduce(
    (sum, task) => sum + DIFFICULTY_TABLE[task.difficulty].penaltyXpLoss,
    0
  );
  const totalMissed = prevWarnings + overdueIncomplete.length;
  const totalPendingXp = Math.min(1000, prevPendingXp + newBatchXp);
  const combinedRanks = [...prevRanks, ...overdueIncomplete.map((t) => t.difficulty)].slice(-20);

  if (totalMissed >= 3) {
    const penaltyState: PenaltyState = {
      active: true,
      mode: 'choice',
      triggeredDate: todayKey,
      missedTasksCount: totalMissed,
      missedRanks: combinedRanks,
      xpDeducted: 0,
      pendingPenaltyXp: totalPendingXp,
      recoveryTarget: 1,
      recoveryCompleted: 0,
      reason: `Missed ${totalMissed} pending quests. Choose XP deduction or enter the Penalty Dimension.`,
    };

    return {
      updatedProfile: {
        ...profile,
        currentStreak: 0,
        lastRolloverDate: todayKey,
        penalty: penaltyState,
        dailyHistory: nextHistory,
      },
      penaltyTriggered: true,
      choiceTriggered: true,
      xpLost: totalPendingXp,
      shieldConsumed: false,
      missedTasksCount: totalMissed,
    };
  }

  const warningState: PenaltyState = {
    active: false,
    mode: 'warning',
    triggeredDate: todayKey,
    missedTasksCount: totalMissed,
    missedRanks: combinedRanks,
    xpDeducted: 0,
    pendingPenaltyXp: totalPendingXp,
    recoveryTarget: 1,
    recoveryCompleted: 0,
    reason: `${totalMissed}/3 missed quest warnings accumulated (${totalPendingXp} XP at stake).`,
  };

  return {
    updatedProfile: {
      ...profile,
      lastRolloverDate: todayKey,
      penalty: warningState,
      dailyHistory: nextHistory,
    },
    penaltyTriggered: false,
    choiceTriggered: false,
    xpLost: 0,
    shieldConsumed: false,
    missedTasksCount: totalMissed,
  };
}

// ============================================================================
// Auto-Leveling Attribute System (Flat 100 XP / Level, No Manual Allocation)
// ============================================================================

export const ATTRIBUTE_KEYS: AttributeKey[] = ['STR', 'AGI', 'VIT', 'INT', 'PER'];

export const STAT_XP_PER_LEVEL = 100;

export const MAX_RECENT_STAT_GAINS = 12;

export const STAT_XP_BY_DIFFICULTY: Record<TaskDifficulty, number> = {
  E: 10,
  D: 20,
  C: 30,
  B: 45,
  A: 65,
  S: 100,
};

export interface AttributeDefinition {
  key: AttributeKey;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  softBgClass: string;
  borderClass: string;
  activeGlowClass: string;
  textClass: string;
  barStyle: string;
  tagClass: string;
}

export const ATTRIBUTE_DEFINITIONS: Record<AttributeKey, AttributeDefinition> = {
  STR: {
    key: 'STR',
    label: 'Strength',
    shortLabel: 'STR',
    description: 'Workouts, exercise, physical discipline',
    accentHex: '#EF4444',
    softBgClass: 'bg-red-500/18 text-red-400 border-red-500/35',
    borderClass: 'border-red-500/40',
    activeGlowClass: 'shadow-[0_0_24px_-10px_rgba(239,68,68,0.55)]',
    textClass: 'text-red-400',
    barStyle: 'linear-gradient(90deg, #DC2626 0%, #EF4444 65%, #F87171 100%)',
    tagClass: 'border-red-500/40 bg-red-500/12 text-red-300',
  },
  AGI: {
    key: 'AGI',
    label: 'Agility',
    shortLabel: 'AGI',
    description: 'Habits, speed, reaction, quick tasks',
    accentHex: '#38BDF8',
    softBgClass: 'bg-sky-500/18 text-sky-400 border-sky-500/35',
    borderClass: 'border-sky-500/40',
    activeGlowClass: 'shadow-[0_0_24px_-10px_rgba(56,189,248,0.55)]',
    textClass: 'text-sky-400',
    barStyle: 'linear-gradient(90deg, #0284C7 0%, #38BDF8 65%, #7DD3FC 100%)',
    tagClass: 'border-sky-500/40 bg-sky-500/12 text-sky-300',
  },
  VIT: {
    key: 'VIT',
    label: 'Vitality',
    shortLabel: 'VIT',
    description: 'Sleep, nutrition, recovery, endurance',
    accentHex: '#22C55E',
    softBgClass: 'bg-emerald-500/18 text-emerald-400 border-emerald-500/35',
    borderClass: 'border-emerald-500/40',
    activeGlowClass: 'shadow-[0_0_24px_-10px_rgba(34,197,94,0.55)]',
    textClass: 'text-emerald-400',
    barStyle: 'linear-gradient(90deg, #16A34A 0%, #22C55E 65%, #4ADE80 100%)',
    tagClass: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  },
  INT: {
    key: 'INT',
    label: 'Intelligence',
    shortLabel: 'INT',
    description: 'Study, deep work, coding, reading',
    accentHex: '#A855F7',
    softBgClass: 'bg-purple-500/18 text-purple-400 border-purple-500/35',
    borderClass: 'border-purple-500/40',
    activeGlowClass: 'shadow-[0_0_24px_-10px_rgba(168,85,247,0.55)]',
    textClass: 'text-purple-400',
    barStyle: 'linear-gradient(90deg, #9333EA 0%, #A855F7 65%, #C084FC 100%)',
    tagClass: 'border-purple-500/40 bg-purple-500/12 text-purple-300',
  },
  PER: {
    key: 'PER',
    label: 'Perception',
    shortLabel: 'PER',
    description: 'Mindfulness, focus, planning, attention',
    accentHex: '#F59E0B',
    softBgClass: 'bg-amber-500/18 text-amber-400 border-amber-500/35',
    borderClass: 'border-amber-500/40',
    activeGlowClass: 'shadow-[0_0_24px_-10px_rgba(245,158,11,0.55)]',
    textClass: 'text-amber-400',
    barStyle: 'linear-gradient(90deg, #D97706 0%, #F59E0B 65%, #FCD34D 100%)',
    tagClass: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  },
};

export function createInitialAttributes(): HunterAttributes {
  return {
    STR: { level: 1, xp: 0 },
    AGI: { level: 1, xp: 0 },
    VIT: { level: 1, xp: 0 },
    INT: { level: 1, xp: 0 },
    PER: { level: 1, xp: 0 },
  };
}

export function normalizeAttributes(raw?: unknown): HunterAttributes {
  const base = createInitialAttributes();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  for (const key of ATTRIBUTE_KEYS) {
    const entry = obj[key];
    if (entry && typeof entry === 'object') {
      const e = entry as Record<string, unknown>;
      const level = Math.max(1, Math.min(999, Math.floor(Number(e.level) || 1)));
      const xp = Math.max(0, Math.min(STAT_XP_PER_LEVEL - 1, Math.floor(Number(e.xp) || 0)));
      base[key] = { level, xp };
    }
  }
  return base;
}

export function getTotalAttributeLevel(attrs?: HunterAttributes): number {
  const safe = normalizeAttributes(attrs);
  return ATTRIBUTE_KEYS.reduce((sum, key) => sum + safe[key].level, 0);
}

export function getHunterDisplayId(uid?: string, explicitId?: string): string {
  if (explicitId && /^\d{5}$/.test(explicitId)) return explicitId;
  const source = uid || 'local_hunter';
  let hash = 0;
  for (let i = 0; i < source.length; i++) {
    hash = (hash * 31 + source.charCodeAt(i)) % 99999;
  }
  const normalized = hash === 0 ? 194 : hash;
  return String(normalized).padStart(5, '0');
}

export function getStatXpForDifficulty(difficulty: TaskDifficulty): number {
  return STAT_XP_BY_DIFFICULTY[difficulty] ?? 20;
}

export function inferPrimaryStat(
  title: string,
  category?: Goal['category'] | string,
  questType?: QuestType
): AttributeKey {
  const text = (title || '').toLowerCase();

  // Check VIT first for recovery/sleep/hydration/stretch/walk so they don't misclassify as STR
  if (
    /\b(water|hydrat|drink|sleep|nap|bedtime|rest|recover|stretch|mobility|yoga|foam roll|nutrition|protein|meal|eat|vegetable|diet|vitamin|fast|posture|breathwork|walk|steps|sauna|cold shower)\b/.test(
      text
    )
  ) {
    return 'VIT';
  }

  // Physical strength & intense exercise
  if (
    /\b(workout|exercise|gym|lift|push-?up|pull-?up|squat|deadlift|bench|press|plank|run|running|jog|sprint|cardio|hiit|swim|bike|cycle|core|abs|bicep|training|strength|calisthenics|burpee|kettlebell|rep|sets)\b/.test(
      text
    )
  ) {
    return 'STR';
  }

  // Mindfulness, focus, reflection, planning
  if (
    /\b(meditat|mindful|journal|reflect|plan|review|gratitude|focus|attention|calm|breathing|no phone|screen-?free|declutter mind|visualize|audit|check-?in|strategy|priorit|observe|listen|note-?taking)\b/.test(
      text
    )
  ) {
    return 'PER';
  }

  // Study, reading, coding, deep intellectual work
  if (
    /\b(read|book|chapter|page|study|exam|quiz|question|flashcard|anki|code|coding|program|algorithm|leetcode|build|debug|math|science|course|lecture|lesson|learn|research|write|writing|essay|draft|article|deep work|finance|budget|invest|tax|design|sketch|draw|practice|language|vocab|spanish|japanese|memorize)\b/.test(
      text
    )
  ) {
    return 'INT';
  }

  // Habits, speed, chores, quick tasks
  if (
    /\b(organize|clean|tidy|desk|workspace|room|email|inbox|reply|message|errand|call|book appointment|laundry|dishes|grocery|shop|prep|pack|quick|fast|reset|habit|to-?do|sort|file|backup|update|fix|ship|send|schedule)\b/.test(
      text
    )
  ) {
    return 'AGI';
  }

  // Category fallback
  switch (category) {
    case 'Fitness':
      return 'STR';
    case 'Mindset':
      return 'PER';
    case 'Career':
    case 'Skill':
    case 'Finance':
    case 'Creative':
      return 'INT';
    case 'Side Quest':
      return 'AGI';
    default:
      break;
  }

  return questType === 'side' ? 'AGI' : 'INT';
}

export function getTaskPrimaryStat(task: DailyTask, goals: Goal[]): AttributeKey {
  if (task.primaryStat && ATTRIBUTE_KEYS.includes(task.primaryStat)) {
    return task.primaryStat;
  }
  const qType: QuestType = task.questType ?? (task.goalId === 'side_quest' ? 'side' : 'main');
  const category =
    qType === 'side'
      ? 'Side Quest'
      : goals.find((g) => g.id === task.goalId)?.category;
  return inferPrimaryStat(task.title, category, qType);
}

export function awardAttributeXp(
  attrs: HunterAttributes,
  stat: AttributeKey,
  xpGain: number
): {
  nextAttributes: HunterAttributes;
  prevLevel: number;
  newLevel: number;
  leveledUp: boolean;
  levelsGained: number;
} {
  const safe = normalizeAttributes(attrs);
  const current = safe[stat];
  const gain = Math.max(0, Math.round(xpGain));
  const combinedXp = current.xp + gain;
  const levelsGained = Math.floor(combinedXp / STAT_XP_PER_LEVEL);
  const nextXp = combinedXp % STAT_XP_PER_LEVEL;
  const nextLevel = Math.min(999, current.level + levelsGained);

  return {
    nextAttributes: {
      ...safe,
      [stat]: {
        level: nextLevel,
        xp: nextXp,
      },
    },
    prevLevel: current.level,
    newLevel: nextLevel,
    leveledUp: nextLevel > current.level,
    levelsGained,
  };
}

export function sanitizeRecentStatGains(items: unknown): RecentStatGain[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((entry): entry is RecentStatGain => {
      if (!entry || typeof entry !== 'object') return false;
      const e = entry as Record<string, unknown>;
      return (
        typeof e.taskTitle === 'string' &&
        typeof e.stat === 'string' &&
        ATTRIBUTE_KEYS.includes(e.stat as AttributeKey) &&
        typeof e.xp === 'number'
      );
    })
    .map((e, idx) => ({
      id: typeof e.id === 'string' && e.id.length > 0 ? e.id.slice(0, 80) : `sg_${idx}_${Date.now()}`,
      taskTitle: e.taskTitle.trim().slice(0, 120) || 'Quest',
      stat: e.stat,
      xp: Math.max(0, Math.min(1000, Math.round(Number(e.xp) || 0))),
      leveledUp: Boolean(e.leveledUp),
      newLevel: Math.max(1, Math.min(999, Math.round(Number(e.newLevel) || 1))),
      timestamp: typeof e.timestamp === 'string' && e.timestamp.length > 0 ? e.timestamp.slice(0, 40) : new Date().toISOString(),
    }))
    .slice(0, MAX_RECENT_STAT_GAINS);
}

export function appendRecentStatGain(
  existing: RecentStatGain[] | undefined,
  entry: Omit<RecentStatGain, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
): RecentStatGain[] {
  const safe = sanitizeRecentStatGains(existing);
  const nextEntry: RecentStatGain = {
    id: entry.id || `sg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    taskTitle: entry.taskTitle.trim().slice(0, 120) || 'Quest',
    stat: entry.stat,
    xp: Math.max(0, Math.min(1000, Math.round(entry.xp))),
    leveledUp: entry.leveledUp,
    newLevel: Math.max(1, Math.min(999, Math.round(entry.newLevel))),
    timestamp: entry.timestamp || new Date().toISOString(),
  };
  return [nextEntry, ...safe].slice(0, MAX_RECENT_STAT_GAINS);
}

export function backfillAttributesFromHistory(
  profile: HunterProfile,
  tasks: DailyTask[],
  goals: Goal[]
): {
  attributes: HunterAttributes;
  recentStatGains: RecentStatGain[];
  backfilledCount: number;
} {
  let attrs = createInitialAttributes();
  let gains: RecentStatGain[] = [];
  let backfilledCount = 0;

  const completedTasks = tasks
    .filter((t) => t.completed)
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

  // Track counts already represented by the task list so dailyHistory doesn't double-count
  const taskListCatCounts: Record<string, number> = {};
  for (const t of completedTasks) {
    const stat = getTaskPrimaryStat(t, goals);
    const xp = t.statXpAwarded && t.statXpAwarded > 0 ? t.statXpAwarded : getStatXpForDifficulty(t.difficulty);
    const res = awardAttributeXp(attrs, stat, xp);
    attrs = res.nextAttributes;
    backfilledCount += 1;

    gains = appendRecentStatGain(gains, {
      id: `bf_${t.id}`,
      taskTitle: t.title,
      stat,
      xp,
      leveledUp: res.leveledUp,
      newLevel: res.newLevel,
      timestamp: t.completedAt || `${t.scheduledDate}T12:00:00.000Z`,
    });

    const cat =
      (t.questType ?? (t.goalId === 'side_quest' ? 'side' : 'main')) === 'side'
        ? 'Side Quest'
        : goals.find((g) => g.id === t.goalId)?.category ?? 'Skill';
    taskListCatCounts[cat] = (taskListCatCounts[cat] ?? 0) + 1;
  }

  // Incorporate extra historical completions from dailyHistory (e.g., deleted older tasks)
  const historyCatCounts: Record<string, number> = {};
  let historyTotalCompleted = 0;
  let historyCatSum = 0;
  const historyRankPool: Record<TaskDifficulty, number> = { E: 0, D: 0, C: 0, B: 0, A: 0, S: 0 };

  for (const entry of Object.values(profile.dailyHistory || {})) {
    historyTotalCompleted += Math.max(0, entry.completed || 0);
    if (entry.categoryCompleted) {
      for (const [cat, cnt] of Object.entries(entry.categoryCompleted)) {
        const safeCnt = Math.max(0, Number(cnt) || 0);
        historyCatCounts[cat] = (historyCatCounts[cat] ?? 0) + safeCnt;
        historyCatSum += safeCnt;
      }
    }
    if (entry.rankCompleted) {
      for (const [rk, cnt] of Object.entries(entry.rankCompleted)) {
        if (rk in historyRankPool) {
          historyRankPool[rk as TaskDifficulty] += Math.max(0, Number(cnt) || 0);
        }
      }
    }
  }

  // Compute average XP per completed quest from history rank breakdown (fallback: 20 = D-rank)
  let totalRankCount = 0;
  let totalRankXp = 0;
  for (const [rk, cnt] of Object.entries(historyRankPool)) {
    totalRankCount += cnt;
    totalRankXp += cnt * getStatXpForDifficulty(rk as TaskDifficulty);
  }
  const avgHistoryStatXp = totalRankCount > 0 ? Math.round(totalRankXp / totalRankCount) : 20;

  let extraAllocated = 0;
  for (const [cat, histCnt] of Object.entries(historyCatCounts)) {
    const excess = Math.max(0, histCnt - (taskListCatCounts[cat] ?? 0));
    if (excess > 0) {
      const stat = inferPrimaryStat('', cat, cat === 'Side Quest' ? 'side' : 'main');
      const xpToAdd = excess * avgHistoryStatXp;
      attrs = awardAttributeXp(attrs, stat, xpToAdd).nextAttributes;
      extraAllocated += excess;
      backfilledCount += excess;
    }
  }

  // If total history / profile.tasksCompleted exceeds categorized tasks, distribute remainder evenly across INT/AGI/STR/VIT/PER
  const accounted = completedTasks.length + extraAllocated;
  const targetTotal = Math.max(historyTotalCompleted, profile.tasksCompleted || 0, historyCatSum);
  const uncategorizedExcess = Math.max(0, targetTotal - accounted);
  if (uncategorizedExcess > 0) {
    for (let i = 0; i < uncategorizedExcess; i++) {
      const stat = ATTRIBUTE_KEYS[i % ATTRIBUTE_KEYS.length];
      attrs = awardAttributeXp(attrs, stat, avgHistoryStatXp).nextAttributes;
      backfilledCount += 1;
    }
  }

  return {
    attributes: attrs,
    recentStatGains: gains,
    backfilledCount,
  };
}

// ============================================================================
// Derived Passive Skills / Buffs, Equipment & Shadow Army (Real Milestones)
// ============================================================================

export interface PassiveSkillInfo {
  id: 'iron_will' | 'sprint' | 'endurance' | 'scholars_focus' | 'keen_eye';
  name: string;
  level: number;
  maxLevel: number;
  unlocked: boolean;
  subtitle: string;
  bonusLabel: string;
  progressLabel: string;
  accent: 'sky' | 'purple' | 'emerald' | 'amber' | 'red';
  featured: boolean;
}

export function getPassiveSkills(
  profile: HunterProfile,
  tasks: DailyTask[],
  goals: Goal[]
): PassiveSkillInfo[] {
  const attrs = normalizeAttributes(profile.attributes);
  const bestStreak = Math.max(profile.currentStreak, profile.longestStreak);
  const streakBonusPct = Math.round((getStreakMultiplier(profile.currentStreak) - 1) * 100);

  const ironLevel = bestStreak >= 30 ? 3 : bestStreak >= 14 ? 2 : bestStreak >= 5 ? 1 : 0;
  const ironNext = ironLevel === 0 ? 5 : ironLevel === 1 ? 14 : ironLevel === 2 ? 30 : 30;

  const agiCompleted = tasks.filter(
    (t) => t.completed && getTaskPrimaryStat(t, goals) === 'AGI'
  ).length;
  const sprintCount = Math.max(agiCompleted, Math.floor((attrs.AGI.level - 1) * 4));
  const sprintLevel =
    sprintCount >= 40 ? 4 : sprintCount >= 20 ? 3 : sprintCount >= 10 ? 2 : sprintCount >= 3 ? 1 : 0;
  const sprintNext =
    sprintLevel === 0 ? 3 : sprintLevel === 1 ? 10 : sprintLevel === 2 ? 20 : sprintLevel === 3 ? 40 : 40;

  const resilienceScore = profile.streakShields + profile.penaltiesCleared;
  const enduranceLevel =
    resilienceScore >= 6 ? 3 : resilienceScore >= 3 ? 2 : resilienceScore >= 1 ? 1 : 0;

  const intLevel =
    attrs.INT.level >= 20 ? 3 : attrs.INT.level >= 10 ? 2 : attrs.INT.level >= 3 ? 1 : 0;
  const perLevel =
    attrs.PER.level >= 20 ? 3 : attrs.PER.level >= 10 ? 2 : attrs.PER.level >= 3 ? 1 : 0;

  return [
    {
      id: 'iron_will',
      name: 'Iron Will',
      level: Math.max(1, ironLevel),
      maxLevel: 3,
      unlocked: ironLevel > 0,
      subtitle:
        ironLevel > 0
          ? `Maintained ${bestStreak}-day best streak`
          : 'Reach a 5-day streak to awaken',
      bonusLabel:
        profile.currentStreak > 0 ? `+${streakBonusPct}% XP` : ironLevel > 0 ? 'Streak Ready' : 'Locked',
      progressLabel:
        ironLevel >= 3 ? 'MAXED' : `${Math.min(bestStreak, ironNext)} / ${ironNext} days`,
      accent: 'sky',
      featured: true,
    },
    {
      id: 'sprint',
      name: 'Sprint',
      level: Math.max(1, sprintLevel),
      maxLevel: 4,
      unlocked: sprintLevel > 0,
      subtitle:
        sprintLevel > 0
          ? `Cleared ${sprintCount} quick/habit quests`
          : 'Complete 3 AGI quests to awaken',
      bonusLabel: sprintLevel > 0 ? `+${sprintLevel * 5}% Habit Pace` : 'Locked',
      progressLabel:
        sprintLevel >= 4 ? 'MAXED' : `${Math.min(sprintCount, sprintNext)} / ${sprintNext} AGI quests`,
      accent: 'sky',
      featured: true,
    },
    {
      id: 'endurance',
      name: 'Endurance',
      level: Math.max(1, enduranceLevel),
      maxLevel: 3,
      unlocked: profile.streakShields > 0 || profile.penaltiesCleared > 0,
      subtitle:
        profile.streakShields > 0
          ? `${profile.streakShields} Streak Shield${profile.streakShields === 1 ? '' : 's'} active`
          : profile.penaltiesCleared > 0
            ? `Cleared ${profile.penaltiesCleared} penalty trial${profile.penaltiesCleared === 1 ? '' : 's'}`
            : 'Buy a Shield or clear a penalty',
      bonusLabel:
        profile.streakShields > 0
          ? 'Streak Protected'
          : profile.penaltiesCleared > 0
            ? 'Trial Hardened'
            : 'Locked',
      progressLabel: `${resilienceScore} resilience`,
      accent: 'emerald',
      featured: true,
    },
    {
      id: 'scholars_focus',
      name: "Scholar's Focus",
      level: Math.max(1, intLevel),
      maxLevel: 3,
      unlocked: intLevel > 0,
      subtitle: 'Deep work & study consistency buff',
      bonusLabel: intLevel > 0 ? `INT Lv ${attrs.INT.level}` : 'Reach INT Lv 3',
      progressLabel: intLevel >= 3 ? 'MAXED' : `INT Lv ${attrs.INT.level} / ${intLevel === 0 ? 3 : intLevel === 1 ? 10 : 20}`,
      accent: 'purple',
      featured: false,
    },
    {
      id: 'keen_eye',
      name: 'Keen Eye',
      level: Math.max(1, perLevel),
      maxLevel: 3,
      unlocked: perLevel > 0,
      subtitle: 'Sharp planning & mindfulness passive',
      bonusLabel: perLevel > 0 ? `PER Lv ${attrs.PER.level}` : 'Reach PER Lv 3',
      progressLabel: perLevel >= 3 ? 'MAXED' : `PER Lv ${attrs.PER.level} / ${perLevel === 0 ? 3 : perLevel === 1 ? 10 : 20}`,
      accent: 'amber',
      featured: false,
    },
  ];
}

export interface EquipmentSlotItem {
  slot: 'Weapon' | 'Helm' | 'Armor' | 'Cloak' | 'Accessory';
  name: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Monarch';
  statTag: AttributeKey;
  bonusText: string;
  unlocked: boolean;
  requirementLabel: string;
  progressLabel: string;
  nextTierLabel?: string;
}

export function getEquipmentCatalog(
  profile: HunterProfile,
  goals: Goal[],
  totalAttrLevel: number
): EquipmentSlotItem[] {
  const rank = getRankFromXp(profile.totalXp).rank;
  const attrs = normalizeAttributes(profile.attributes);
  const completedGoalsCount = Math.max(
    profile.goalsCompleted,
    goals.filter((g) => g.totalSteps > 0 && g.completedSteps >= g.totalSteps).length
  );
  const bestStreak = Math.max(profile.currentStreak, profile.longestStreak);

  // Weapon — driven by tasks completed
  const weapon =
    profile.tasksCompleted >= 100
      ? { name: "Kamish's Wrath", rarity: 'Monarch' as const, bonusText: 'STR +12 · Boss Slayer', nextTierLabel: 'Max Tier Reached' }
      : profile.tasksCompleted >= 40
        ? { name: "Demon King's Daggers", rarity: 'Legendary' as const, bonusText: 'STR +8 · Swift Strike', nextTierLabel: '100 quests → Kamish’s Wrath' }
        : profile.tasksCompleted >= 15
          ? { name: "Knight Killer", rarity: 'Epic' as const, bonusText: 'STR +5 · Armor Pierce', nextTierLabel: '40 quests → Demon King’s Daggers' }
          : profile.tasksCompleted >= 1
            ? { name: "Rasaka's Fang", rarity: 'Rare' as const, bonusText: 'STR +2 · Starter Blade', nextTierLabel: '15 quests → Knight Killer' }
            : { name: 'Rusted Iron Dagger', rarity: 'Common' as const, bonusText: 'Complete 1 quest to equip', nextTierLabel: '1 quest → Rasaka’s Fang' };

  // Helm — driven by Hunter Rank
  const helmUnlocked = profile.totalXp > 0;
  const helm =
    rank === 'SS' || rank === 'S'
      ? { name: 'Crown of the Shadow Sovereign', rarity: 'Monarch' as const, bonusText: 'INT +10 · Command Aura', nextTierLabel: 'Max Tier Reached' }
      : rank === 'A' || rank === 'B'
        ? { name: "Red Knight's Helm", rarity: 'Epic' as const, bonusText: 'INT +6 · Unshaken Focus', nextTierLabel: 'S-Rank → Sovereign Crown' }
        : rank === 'C' || rank === 'D'
          ? { name: 'Gate Raider Visor', rarity: 'Rare' as const, bonusText: 'INT +3 · Tactical Sight', nextTierLabel: 'B-Rank → Red Knight’s Helm' }
          : { name: 'Awakened Recruit Helm', rarity: 'Common' as const, bonusText: 'INT +1 · Beginner Guard', nextTierLabel: 'D-Rank → Gate Raider Visor' };

  // Armor — driven by Vitality level or penalties survived
  const armorUnlocked = attrs.VIT.level >= 2 || profile.penaltiesCleared >= 1 || profile.tasksCompleted >= 5;
  const armor =
    attrs.VIT.level >= 15 || profile.penaltiesCleared >= 3
      ? { name: 'Obsidian Sovereign Plate', rarity: 'Legendary' as const, bonusText: 'VIT +10 · Penalty Ward', nextTierLabel: 'Max Tier Reached' }
      : attrs.VIT.level >= 6 || profile.penaltiesCleared >= 1
        ? { name: 'Warden Chestplate', rarity: 'Epic' as const, bonusText: 'VIT +5 · Trial Tested', nextTierLabel: 'VIT Lv 15 → Sovereign Plate' }
        : { name: 'Reinforced Hunter Vest', rarity: 'Rare' as const, bonusText: 'VIT +2 · Daily Resilience', nextTierLabel: 'VIT Lv 6 → Warden Chestplate' };

  // Cloak — driven by streak
  const cloakUnlocked = bestStreak >= 3;
  const cloak =
    bestStreak >= 30
      ? { name: 'Shroud of Endless Shadows', rarity: 'Monarch' as const, bonusText: 'AGI +10 · Unbroken Tempo', nextTierLabel: 'Max Tier Reached' }
      : bestStreak >= 7
        ? { name: 'Midnight Runner Cloak', rarity: 'Epic' as const, bonusText: 'AGI +6 · 7-Day Momentum', nextTierLabel: '30d streak → Endless Shadows' }
        : { name: 'Phantom Wind Mantle', rarity: 'Rare' as const, bonusText: 'AGI +3 · Streak Flow', nextTierLabel: '7d streak → Midnight Cloak' };

  // Accessory — driven by completed goals or total attribute level
  const accUnlocked = completedGoalsCount >= 1 || totalAttrLevel >= 12;
  const accessory =
    completedGoalsCount >= 5 || totalAttrLevel >= 50
      ? { name: "Monarch's Signet Ring", rarity: 'Legendary' as const, bonusText: 'PER +10 · Goal Mastery', nextTierLabel: 'Max Tier Reached' }
      : completedGoalsCount >= 2 || totalAttrLevel >= 25
        ? { name: 'High-Orc Shaman Amulet', rarity: 'Epic' as const, bonusText: 'PER +5 · Sharp Intuition', nextTierLabel: '5 goals → Monarch’s Signet' }
        : { name: 'Awakened Stone Pendant', rarity: 'Rare' as const, bonusText: 'PER +2 · Clear Aim', nextTierLabel: '2 goals → Shaman Amulet' };

  return [
    {
      slot: 'Weapon',
      name: weapon.name,
      rarity: weapon.rarity,
      statTag: 'STR',
      bonusText: weapon.bonusText,
      unlocked: profile.tasksCompleted >= 1,
      requirementLabel: 'Tasks Completed',
      progressLabel: `${profile.tasksCompleted} quests cleared`,
      nextTierLabel: weapon.nextTierLabel,
    },
    {
      slot: 'Helm',
      name: helm.name,
      rarity: helm.rarity,
      statTag: 'INT',
      bonusText: helm.bonusText,
      unlocked: helmUnlocked,
      requirementLabel: 'Hunter Rank',
      progressLabel: `${rank}-Rank achieved`,
      nextTierLabel: helm.nextTierLabel,
    },
    {
      slot: 'Armor',
      name: armor.name,
      rarity: armor.rarity,
      statTag: 'VIT',
      bonusText: armor.bonusText,
      unlocked: armorUnlocked,
      requirementLabel: 'Vitality & Trials',
      progressLabel: `VIT Lv ${attrs.VIT.level} · ${profile.penaltiesCleared} trials cleared`,
      nextTierLabel: armor.nextTierLabel,
    },
    {
      slot: 'Cloak',
      name: cloak.name,
      rarity: cloak.rarity,
      statTag: 'AGI',
      bonusText: cloak.bonusText,
      unlocked: cloakUnlocked,
      requirementLabel: 'Daily Streak',
      progressLabel: `Best ${bestStreak}d streak`,
      nextTierLabel: cloak.nextTierLabel,
    },
    {
      slot: 'Accessory',
      name: accessory.name,
      rarity: accessory.rarity,
      statTag: 'PER',
      bonusText: accessory.bonusText,
      unlocked: accUnlocked,
      requirementLabel: 'Completed Goals',
      progressLabel: `${completedGoalsCount} goal${completedGoalsCount === 1 ? '' : 's'} · Total Lv ${totalAttrLevel}`,
      nextTierLabel: accessory.nextTierLabel,
    },
  ];
}

export interface ShadowSoldier {
  id: string;
  name: string;
  originTitle: string;
  grade: 'Soldier' | 'Knight' | 'Elite Knight' | 'Commander' | 'Marshal';
  stat: AttributeKey;
  source: 'goal' | 'milestone';
  extractedDate?: string;
}

export interface ShadowMilestonePreview {
  id: string;
  name: string;
  grade: ShadowSoldier['grade'];
  stat: AttributeKey;
  condition: string;
  progressLabel: string;
}

function getShadowGradeFromGoal(goal: Goal): ShadowSoldier['grade'] {
  if (goal.targetDays >= 90 || goal.totalSteps >= 60) return 'Marshal';
  if (goal.targetDays >= 45 || goal.totalSteps >= 30) return 'Commander';
  if (goal.targetDays >= 21 || goal.totalSteps >= 14) return 'Elite Knight';
  if (goal.targetDays >= 7 || goal.totalSteps >= 5) return 'Knight';
  return 'Soldier';
}

export function deriveShadowArmy(
  profile: HunterProfile,
  goals: Goal[],
  tasks: DailyTask[]
): {
  shadows: ShadowSoldier[];
  lockedMilestones: ShadowMilestonePreview[];
} {
  const shadows: ShadowSoldier[] = [];
  const lockedMilestones: ShadowMilestonePreview[] = [];

  // 1. Goal-extracted Shadows (every completed goal extracts a shadow soldier)
  for (const goal of goals) {
    if (goal.totalSteps > 0 && goal.completedSteps >= goal.totalSteps) {
      shadows.push({
        id: `shadow_goal_${goal.id}`,
        name: goal.title.length > 26 ? `${goal.title.slice(0, 26).trim()}…` : goal.title,
        originTitle: `${goal.category} Goal · ${goal.completedSteps}/${goal.totalSteps} steps`,
        grade: getShadowGradeFromGoal(goal),
        stat: inferPrimaryStat(goal.title, goal.category, 'main'),
        source: 'goal',
        extractedDate: goal.completedAt?.slice(0, 10) || goal.createdAt.slice(0, 10),
      });
    }
  }

  // 2. Iconic milestone shadows tied to real achievements
  const hasHighRankTask = tasks.some(
    (t) => t.completed && (t.difficulty === 'A' || t.difficulty === 'S')
  );
  const igrisUnlocked =
    profile.penaltiesCleared >= 1 ||
    hasHighRankTask ||
    profile.unlockedBadgeIds.includes('gate_breaker') ||
    profile.unlockedBadgeIds.includes('double_dungeon');

  if (igrisUnlocked) {
    shadows.push({
      id: 'shadow_milestone_igris',
      name: 'Igris, Blood-Red',
      originTitle: 'Penalty Trial or A/S-Rank Quest Cleared',
      grade: 'Commander',
      stat: 'STR',
      source: 'milestone',
    });
  } else {
    lockedMilestones.push({
      id: 'lock_igris',
      name: 'Igris, Blood-Red',
      grade: 'Commander',
      stat: 'STR',
      condition: 'Clear 1 Penalty Trial or finish an A/S-Rank quest',
      progressLabel: `${profile.penaltiesCleared} trial · ${hasHighRankTask ? 1 : 0} A/S`,
    });
  }

  const bestStreak = Math.max(profile.currentStreak, profile.longestStreak);
  if (bestStreak >= 7) {
    shadows.push({
      id: 'shadow_milestone_iron',
      name: 'Iron, Shieldbearer',
      originTitle: `7-Day Streak Achieved (Best: ${bestStreak}d)`,
      grade: 'Elite Knight',
      stat: 'VIT',
      source: 'milestone',
    });
  } else {
    lockedMilestones.push({
      id: 'lock_iron',
      name: 'Iron, Shieldbearer',
      grade: 'Elite Knight',
      stat: 'VIT',
      condition: 'Reach a 7-day consecutive quest streak',
      progressLabel: `${Math.min(7, bestStreak)} / 7 days`,
    });
  }

  if (profile.tasksCompleted >= 25) {
    shadows.push({
      id: 'shadow_milestone_tank',
      name: 'Tank, Alpha Beast',
      originTitle: `${profile.tasksCompleted} Total Quests Completed`,
      grade: 'Knight',
      stat: 'AGI',
      source: 'milestone',
    });
  } else {
    lockedMilestones.push({
      id: 'lock_tank',
      name: 'Tank, Alpha Beast',
      grade: 'Knight',
      stat: 'AGI',
      condition: 'Complete 25 total quests',
      progressLabel: `${Math.min(25, profile.tasksCompleted)} / 25 quests`,
    });
  }

  return { shadows, lockedMilestones };
}

export interface ActiveEquipmentBonuses {
  xpBonusPercent: number;
  bonusRewardPoints: number;
  unlockedGearCount: number;
  shadowCount: number;
  summaryLabel: string;
}

export function computeActiveEquipmentBonuses(
  profile: HunterProfile,
  goals: Goal[]
): ActiveEquipmentBonuses {
  const gear = getEquipmentCatalog(profile, goals, getTotalAttributeLevel(profile.attributes));
  const unlockedGear = gear.filter((item) => item.unlocked);
  const highTierGear = unlockedGear.filter(
    (item) =>
      item.rarity === 'Epic' ||
      item.rarity === 'Legendary' ||
      item.rarity === 'Monarch' ||
      item.rarity === 'Rare'
  );
  const xpBonusPercent = Math.min(15, highTierGear.length * 3);

  const { shadows } = deriveShadowArmy(profile, goals, []);
  const bonusRewardPoints = Math.min(10, shadows.length * 2);

  const parts: string[] = [];
  if (xpBonusPercent > 0) parts.push(`+${xpBonusPercent}% Quest XP`);
  if (bonusRewardPoints > 0) parts.push(`+${bonusRewardPoints} pts/quest`);

  return {
    xpBonusPercent,
    bonusRewardPoints,
    unlockedGearCount: unlockedGear.length,
    shadowCount: shadows.length,
    summaryLabel:
      parts.length > 0
        ? parts.join(' · ')
        : 'Unlock Rare+ gear or Shadow Soldiers to activate passive quest bonuses',
  };
}


