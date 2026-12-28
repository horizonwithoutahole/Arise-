import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ATTRIBUTE_KEYS,
  AttributeKey,
  AvatarId,
  createInitialAttributes,
  DailyHistoryEntry,
  DailyTask,
  getHunterDisplayId,
  getLevelProgress,
  getLocalDateKey,
  getRankFromXp,
  Goal,
  HunterProfile,
  HunterRank,
  inferPrimaryStat,
  normalizeAttributes,
  normalizeAvatarId,
  QuestType,
  RewardItem,
  sanitizeRecentStatGains,
  SystemEvaluationRecord,
} from './systemEngine';
import {
  DEFAULT_ROTA_SETTINGS,
  isBuiltInShift,
  normalizeRotaSettings,
  PaintedShiftType,
  RotaSettings,
  SHIFT_ENTRY_ID_REGEX,
} from './shiftRotaEngine';
import {
  HabitScheduleMode,
  HabitShiftPolicy,
  RecurringHabit,
  roundUnitValue,
  sanitizeHabitId,
} from './habits';

export interface NotificationPrefs {
  enabled: boolean;
  reminderTime: string; // HH:MM
  eodEnabled: boolean;
  eodTime: string; // HH:MM
}

export interface CloudHunterProfile extends HunterProfile {
  uid: string;
  avatarId: AvatarId;
  notificationPrefs: NotificationPrefs;
}

export interface PublicHunterCard {
  cardId: string;
  ownerId: string;
  displayName: string;
  equippedTitle: string;
  avatarId?: AvatarId;
  rank: HunterRank;
  level: number;
  totalXp: number;
  currentStreak: number;
  longestStreak: number;
  tasksCompleted: number;
  unlockedBadgeIds: string[];
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  return cleaned || `item_${Date.now()}`;
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export function pruneDailyHistory(
  history: Record<string, DailyHistoryEntry>
): Record<string, DailyHistoryEntry> {
  const keys = Object.keys(history || {}).sort().slice(-60);
  const pruned: Record<string, DailyHistoryEntry> = {};
  for (const k of keys) {
    pruned[k] = history[k];
  }
  return pruned;
}

export function buildDefaultRewards(ownerId: string): RewardItem[] {
  return [
    {
      id: sanitizeId('reward_gaming_1h'),
      title: '1 Hour Video Games',
      description: 'Guilt-free gaming session after clearing your daily quests.',
      cost: 60,
      category: 'Entertainment',
      redeemedCount: 0,
    },
    {
      id: sanitizeId('reward_episode_night'),
      title: '2 Anime / Show Episodes',
      description: 'Relax with your favorite series without rushing.',
      cost: 45,
      category: 'Entertainment',
      redeemedCount: 0,
    },
    {
      id: sanitizeId('reward_going_out'),
      title: 'Coffee or Going Out',
      description: 'Grab specialty coffee, dessert, or meet friends outside.',
      cost: 120,
      category: 'Social',
      redeemedCount: 0,
    },
    {
      id: sanitizeId('reward_cheat_meal'),
      title: 'Favorite Takeout Meal',
      description: 'Treat yourself to a favorite meal you have been craving.',
      cost: 150,
      category: 'Leisure',
      redeemedCount: 0,
    },
    {
      id: sanitizeId('reward_streak_shield'),
      title: 'Streak Shield Buff',
      description: 'Protects your active streak and blocks 1 missed-day XP penalty.',
      cost: 200,
      category: 'System Buff',
      redeemedCount: 0,
    },
  ];
}

export function createInitialProfile(uid: string, displayName: string): CloudHunterProfile {
  const today = getLocalDateKey();
  return {
    uid,
    displayName: (displayName || 'Hunter').trim().slice(0, 80) || 'Hunter',
    equippedTitle: 'The Awakened',
    avatarId: 'shadow_monarch',
    hunterId: getHunterDisplayId(uid),
    totalXp: 0,
    rewardPoints: 40,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: today,
    lastRolloverDate: today,
    lastEvaluationDate: undefined,
    lastWeeklyEvalDate: undefined,
    lastMonthlyEvalMonth: undefined,
    monthStartSnapshot: {
      monthKey: today.slice(0, 7),
      level: 1,
      rank: 'E',
    },
    tasksCompleted: 0,
    goalsCompleted: 0,
    penaltiesCleared: 0,
    streakShields: 0,
    unlockedBadgeIds: [],
    partnerTaskBank: [],
    penalty: null,
    dailyHistory: {},
    attributes: createInitialAttributes(),
    recentStatGains: [],
    claimedBossWeeks: [],
    notificationPrefs: {
      enabled: true,
      reminderTime: '18:00',
      eodEnabled: true,
      eodTime: '21:00',
    },
  };
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_RE = /^\d{4}-\d{2}$/;
const TIME_HHMM_RE = /^\d{2}:\d{2}$/;
const VALID_RANKS = new Set<HunterRank>(['E', 'D', 'C', 'B', 'A', 'S', 'SS']);
const VALID_DIFFICULTIES = new Set<DailyTask['difficulty']>(['E', 'D', 'C', 'B', 'A', 'S']);
const VALID_GOAL_CATEGORIES = new Set<Goal['category']>([
  'Fitness',
  'Career',
  'Skill',
  'Mindset',
  'Finance',
  'Creative',
]);
const VALID_REWARD_CATEGORIES = new Set<RewardItem['category']>([
  'Leisure',
  'Entertainment',
  'Social',
  'System Buff',
]);
const VALID_PENALTY_MODES = new Set(['warning', 'choice', 'dimension', 'recovery']);

function sanitizeDateKey(val: unknown, fallback: string): string {
  return typeof val === 'string' && DATE_KEY_RE.test(val) ? val : fallback;
}

function sanitizeOptionalDateKey(val: unknown): string | null {
  return typeof val === 'string' && DATE_KEY_RE.test(val) ? val : null;
}

function sanitizeOptionalMonthKey(val: unknown): string | null {
  return typeof val === 'string' && MONTH_KEY_RE.test(val) ? val : null;
}

function sanitizeNotificationPrefs(
  raw: unknown,
  fallback: NotificationPrefs
): NotificationPrefs {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const reminderTime =
    typeof obj.reminderTime === 'string' && TIME_HHMM_RE.test(obj.reminderTime)
      ? obj.reminderTime
      : fallback.reminderTime;
  const eodTime =
    typeof obj.eodTime === 'string' && TIME_HHMM_RE.test(obj.eodTime)
      ? obj.eodTime
      : fallback.eodTime;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    reminderTime,
    eodEnabled: typeof obj.eodEnabled === 'boolean' ? obj.eodEnabled : fallback.eodEnabled,
    eodTime,
  };
}

function sanitizeMonthStartSnapshot(
  raw: unknown,
  fallback: HunterProfile['monthStartSnapshot'] | null
): { monthKey: string; level: number; rank: HunterRank } | null {
  const candidate = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (candidate) {
    const mk =
      typeof candidate.monthKey === 'string' && MONTH_KEY_RE.test(candidate.monthKey)
        ? candidate.monthKey
        : null;
    const rank =
      typeof candidate.rank === 'string' && VALID_RANKS.has(candidate.rank as HunterRank)
        ? (candidate.rank as HunterRank)
        : null;
    const level = Math.min(999, Math.max(1, Math.round(Number(candidate.level) || 1)));
    if (mk && rank) {
      return { monthKey: mk, level, rank };
    }
  }
  if (fallback && MONTH_KEY_RE.test(fallback.monthKey) && VALID_RANKS.has(fallback.rank)) {
    return {
      monthKey: fallback.monthKey,
      level: Math.min(999, Math.max(1, Math.round(fallback.level))),
      rank: fallback.rank,
    };
  }
  return null;
}

function sanitizePenaltyState(raw: unknown, fallbackDate: string): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const clean: Record<string, unknown> = {
    active: Boolean(p.active),
    triggeredDate: sanitizeDateKey(p.triggeredDate, fallbackDate),
    missedTasksCount: Math.min(100, Math.max(0, Math.round(Number(p.missedTasksCount) || 0))),
    xpDeducted: Math.min(10000, Math.max(0, Math.round(Number(p.xpDeducted) || 0))),
    recoveryTarget: Math.min(10, Math.max(1, Math.round(Number(p.recoveryTarget) || 1))),
    recoveryCompleted: Math.min(10, Math.max(0, Math.round(Number(p.recoveryCompleted) || 0))),
    reason: typeof p.reason === 'string' ? p.reason.trim().slice(0, 200) : '',
  };
  if (typeof p.mode === 'string' && VALID_PENALTY_MODES.has(p.mode)) {
    clean.mode = p.mode;
  }
  if (Array.isArray(p.missedRanks)) {
    clean.missedRanks = p.missedRanks
      .filter((r): r is DailyTask['difficulty'] => typeof r === 'string' && VALID_DIFFICULTIES.has(r as DailyTask['difficulty']))
      .slice(0, 20);
  }
  if (typeof p.pendingPenaltyXp === 'number' && Number.isFinite(p.pendingPenaltyXp)) {
    clean.pendingPenaltyXp = Math.min(10000, Math.max(0, Math.round(p.pendingPenaltyXp)));
  }
  if (p.dimensionExpiresAt === null) {
    clean.dimensionExpiresAt = null;
  } else if (typeof p.dimensionExpiresAt === 'number' && Number.isFinite(p.dimensionExpiresAt)) {
    clean.dimensionExpiresAt = Math.min(9999999999999, Math.max(0, Math.round(p.dimensionExpiresAt)));
  }
  if (p.dimensionSystemTask === null) {
    clean.dimensionSystemTask = null;
  } else if (p.dimensionSystemTask && typeof p.dimensionSystemTask === 'object') {
    const st = p.dimensionSystemTask as Record<string, unknown>;
    const taskText = typeof st.task === 'string' ? st.task.trim().slice(0, 160) : '';
    if (taskText.length > 0) {
      clean.dimensionSystemTask = {
        task: taskText,
        minutes: Math.min(30, Math.max(1, Math.round(Number(st.minutes) || 15))),
      };
    }
  }
  if (p.dimensionPartnerTask === null) {
    clean.dimensionPartnerTask = null;
  } else if (typeof p.dimensionPartnerTask === 'string') {
    clean.dimensionPartnerTask = p.dimensionPartnerTask.trim().slice(0, 120);
  }
  return clean;
}

export function sanitizePartnerTaskBank(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => (typeof item === 'string' ? item.trim().slice(0, 100) : ''))
    .filter((item) => item.length > 0)
    .slice(0, 30);
}

export async function checkCloudProfileExists(uid: string): Promise<boolean> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureCloudUserInitialized(
  uid: string,
  displayName: string,
  overrides?: {
    avatarId?: AvatarId;
    notificationPrefs?: NotificationPrefs;
    seedFromLocal?: {
      profile: CloudHunterProfile;
      goals: Goal[];
      tasks: DailyTask[];
      rewards: RewardItem[];
    };
  }
): Promise<void> {
  let currentPath = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) return;

    const today = getLocalDateKey();
    const init = createInitialProfile(uid, displayName);
    const localSeed = overrides?.seedFromLocal;
    const lp = localSeed?.profile;

    const safeUnlockedBadges = Array.isArray(lp?.unlockedBadgeIds)
      ? lp.unlockedBadgeIds
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id) => id.trim().slice(0, 64))
          .slice(0, 30)
      : init.unlockedBadgeIds;

    // 1. Commit user document FIRST so subcollection rules' exists(/users/{uid}) passes
    currentPath = `users/${uid}`;
    await setDoc(userRef, {
      uid: init.uid,
      displayName: (lp?.displayName || init.displayName).trim().slice(0, 80) || 'Hunter',
      equippedTitle: (lp?.equippedTitle || init.equippedTitle).trim().slice(0, 60) || 'The Awakened',
      avatarId: normalizeAvatarId(overrides?.avatarId ?? lp?.avatarId ?? init.avatarId),
      hunterId: getHunterDisplayId(uid, lp?.hunterId),
      totalXp: Math.min(100000000, Math.max(0, Math.round(Number(lp?.totalXp ?? init.totalXp) || 0))),
      rewardPoints: Math.min(10000000, Math.max(0, Math.round(Number(lp?.rewardPoints ?? init.rewardPoints) || 0))),
      currentStreak: Math.min(10000, Math.max(0, Math.round(Number(lp?.currentStreak ?? init.currentStreak) || 0))),
      longestStreak: Math.min(10000, Math.max(0, Math.round(Number(lp?.longestStreak ?? init.longestStreak) || 0))),
      lastActiveDate: sanitizeDateKey(lp?.lastActiveDate, init.lastActiveDate),
      lastRolloverDate: sanitizeDateKey(lp?.lastRolloverDate, init.lastRolloverDate),
      lastEvaluationDate: sanitizeOptionalDateKey(lp?.lastEvaluationDate),
      lastWeeklyEvalDate: sanitizeOptionalDateKey(lp?.lastWeeklyEvalDate),
      lastMonthlyEvalMonth: sanitizeOptionalMonthKey(lp?.lastMonthlyEvalMonth),
      monthStartSnapshot: sanitizeMonthStartSnapshot(lp?.monthStartSnapshot, init.monthStartSnapshot ?? null),
      tasksCompleted: Math.min(1000000, Math.max(0, Math.round(Number(lp?.tasksCompleted ?? init.tasksCompleted) || 0))),
      goalsCompleted: Math.min(100000, Math.max(0, Math.round(Number(lp?.goalsCompleted ?? init.goalsCompleted) || 0))),
      penaltiesCleared: Math.min(100000, Math.max(0, Math.round(Number(lp?.penaltiesCleared ?? init.penaltiesCleared) || 0))),
      streakShields: Math.min(99, Math.max(0, Math.round(Number(lp?.streakShields ?? init.streakShields) || 0))),
      unlockedBadgeIds: safeUnlockedBadges,
      partnerTaskBank: sanitizePartnerTaskBank(lp?.partnerTaskBank),
      penalty: sanitizePenaltyState(lp?.penalty, today),
      dailyHistory: pruneDailyHistory(lp?.dailyHistory ?? {}),
      attributes: lp?.attributes ? normalizeAttributes(lp.attributes) : createInitialAttributes(),
      recentStatGains: sanitizeRecentStatGains(lp?.recentStatGains),
      claimedBossWeeks: Array.isArray(lp?.claimedBossWeeks)
        ? lp.claimedBossWeeks
            .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
            .map((w) => w.trim().slice(0, 64))
            .slice(-20)
        : [],
      notificationPrefs: sanitizeNotificationPrefs(
        overrides?.notificationPrefs ?? lp?.notificationPrefs,
        init.notificationPrefs
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Commit goals BEFORE tasks so task rules' exists(/users/{uid}/goals/{goalId}) passes
    currentPath = `users/${uid}/goals`;
    const goalIdMap = new Map<string, string>();
    const seenGoalIds = new Set<string>();
    if (localSeed && localSeed.goals.length > 0) {
      const goalOps: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
      for (const g of localSeed.goals) {
        const cleanGoalId = sanitizeId(g.id);
        goalIdMap.set(g.id, cleanGoalId);
        if (seenGoalIds.has(cleanGoalId)) continue;
        seenGoalIds.add(cleanGoalId);
        const safeCategory = VALID_GOAL_CATEGORIES.has(g.category) ? g.category : 'Fitness';
        const goalPayload: Record<string, unknown> = {
          id: cleanGoalId,
          ownerId: uid,
          title: (g.title || '').trim().slice(0, 120) || 'Goal',
          category: safeCategory,
          targetDays: Math.min(365, Math.max(1, Math.round(Number(g.targetDays) || 30))),
          completedSteps: Math.min(1000, Math.max(0, Math.round(Number(g.completedSteps) || 0))),
          totalSteps: Math.min(1000, Math.max(1, Math.round(Number(g.totalSteps) || 1))),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (typeof g.unitLabel === 'string' && g.unitLabel.trim().length > 0) {
          goalPayload.unitLabel = g.unitLabel.trim().slice(0, 32);
        }
        if (typeof g.targetUnits === 'number' && g.targetUnits > 0) {
          goalPayload.targetUnits = Math.min(100000, roundUnitValue(g.targetUnits));
        }
        if (typeof g.completedUnits === 'number' && g.completedUnits >= 0) {
          goalPayload.completedUnits = Math.min(100000, roundUnitValue(g.completedUnits));
        }
        if (typeof g.paused === 'boolean') {
          goalPayload.paused = g.paused;
        }
        if (typeof g.pausedAt === 'string' && DATE_KEY_RE.test(g.pausedAt)) {
          goalPayload.pausedAt = g.pausedAt;
        }
        goalOps.push((b) => b.set(doc(db, 'users', uid, 'goals', cleanGoalId), goalPayload));
      }
      for (let i = 0; i < goalOps.length; i += 400) {
        const goalsBatch = writeBatch(db);
        for (const op of goalOps.slice(i, i + 400)) op(goalsBatch);
        await goalsBatch.commit();
      }
    } else {
      const starterGoalId = sanitizeId('goal_strength_base');
      goalIdMap.set('starter', starterGoalId);
      seenGoalIds.add(starterGoalId);
      await setDoc(doc(db, 'users', uid, 'goals', starterGoalId), {
        id: starterGoalId,
        ownerId: uid,
        title: 'Daily Conditioning Protocol',
        category: 'Fitness',
        targetDays: 30,
        completedSteps: 0,
        totalSteps: 3,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 3. Commit tasks and rewards now that user & goals exist in Firestore (chunked under 500-op limit)
    currentPath = `users/${uid}/tasks`;
    const taskWrites: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    const seenTaskIds = new Set<string>();

    if (localSeed && localSeed.tasks.length > 0) {
      for (const t of localSeed.tasks) {
        const cleanTaskId = sanitizeId(t.id);
        if (seenTaskIds.has(cleanTaskId)) continue;
        seenTaskIds.add(cleanTaskId);

        const isRecovery = Boolean(t.isRecoveryQuest);
        const rawType: QuestType = t.questType ?? (t.goalId === 'side_quest' ? 'side' : 'main');
        const hasValidGoal = goalIdMap.has(t.goalId);
        // Never reference a non-existent goal doc (e.g. deleted local goal) — convert orphaned main quests to side quests
        const qType: QuestType = !isRecovery && (rawType === 'side' || !hasValidGoal) ? 'side' : rawType;
        const mappedGoalId = isRecovery
          ? goalIdMap.get(t.goalId) ?? 'recovery_quest'
          : qType === 'side'
            ? 'side_quest'
            : goalIdMap.get(t.goalId)!;
        const safeDifficulty = VALID_DIFFICULTIES.has(t.difficulty) ? t.difficulty : 'E';

        taskWrites.push((b) =>
          b.set(doc(db, 'users', uid, 'tasks', cleanTaskId), {
            id: cleanTaskId,
            ownerId: uid,
            goalId: mappedGoalId,
            questType: qType,
            ...(t.habitId ? { habitId: sanitizeHabitId(t.habitId) } : {}),
            title: (t.title || '').trim().slice(0, 160) || 'Quest',
            difficulty: safeDifficulty,
            scheduledDate: sanitizeDateKey(t.scheduledDate, today),
            completed: Boolean(t.completed),
            isRecoveryQuest: isRecovery,
            xpAwarded: Math.min(10000, Math.max(0, Math.round(Number(t.xpAwarded) || 0))),
            rewardPointsAwarded: Math.min(10000, Math.max(0, Math.round(Number(t.rewardPointsAwarded) || 0))),
            ...(t.primaryStat && ATTRIBUTE_KEYS.includes(t.primaryStat)
              ? { primaryStat: t.primaryStat }
              : {}),
            ...(typeof t.statXpAwarded === 'number' && t.statXpAwarded >= 0
              ? { statXpAwarded: Math.min(1000, Math.round(t.statXpAwarded)) }
              : {}),
            ...(typeof t.pinned === 'boolean' ? { pinned: t.pinned } : {}),
            ...(typeof t.estimatedMinutes === 'number' && t.estimatedMinutes >= 1
              ? { estimatedMinutes: Math.min(720, Math.round(t.estimatedMinutes)) }
              : {}),
            ...(typeof t.timeSlotLabel === 'string' && t.timeSlotLabel.trim().length > 0
              ? { timeSlotLabel: t.timeSlotLabel.trim().slice(0, 32) }
              : {}),
            ...(typeof t.placementReason === 'string' && t.placementReason.trim().length > 0
              ? { placementReason: t.placementReason.trim().slice(0, 160) }
              : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    } else {
      const starterGoalId = goalIdMap.get('starter') ?? sanitizeId('goal_strength_base');
      const starterTasks: Array<{
        id: string;
        goalId: string;
        questType: QuestType;
        title: string;
        difficulty: DailyTask['difficulty'];
      }> = [
        {
          id: 'task_starter_hydrate',
          goalId: starterGoalId,
          questType: 'main',
          title: 'Drink 1L water and stretch for 10 minutes',
          difficulty: 'E',
        },
        {
          id: 'task_starter_focus',
          goalId: starterGoalId,
          questType: 'main',
          title: '25-minute distraction-free deep work sprint',
          difficulty: 'D',
        },
        {
          id: 'task_starter_workout',
          goalId: starterGoalId,
          questType: 'main',
          title: '30-minute strength or cardio session',
          difficulty: 'C',
        },
        {
          id: 'task_starter_side',
          goalId: 'side_quest',
          questType: 'side',
          title: 'Organize workspace and clear top 3 quick to-dos',
          difficulty: 'E',
        },
      ];

      for (const t of starterTasks) {
        taskWrites.push((b) =>
          b.set(doc(db, 'users', uid, 'tasks', t.id), {
            id: t.id,
            ownerId: uid,
            goalId: t.goalId,
            questType: t.questType,
            title: t.title,
            difficulty: t.difficulty,
            scheduledDate: today,
            completed: false,
            isRecoveryQuest: false,
            xpAwarded: 0,
            rewardPointsAwarded: 0,
            primaryStat: inferPrimaryStat(
              t.title,
              t.questType === 'side' ? 'Side Quest' : 'Fitness',
              t.questType
            ),
            statXpAwarded: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    for (let i = 0; i < taskWrites.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of taskWrites.slice(i, i + 400)) {
        op(batch);
      }
      await batch.commit();
    }

    currentPath = `users/${uid}/rewards`;
    const rewardWrites: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    const seenRewardIds = new Set<string>();
    const rewardsToCreate =
      localSeed && localSeed.rewards.length > 0 ? localSeed.rewards : buildDefaultRewards(uid);
    for (const reward of rewardsToCreate) {
      const cleanRewardId = sanitizeId(reward.id);
      if (seenRewardIds.has(cleanRewardId)) continue;
      seenRewardIds.add(cleanRewardId);
      const safeRewardCat = VALID_REWARD_CATEGORIES.has(reward.category)
        ? reward.category
        : 'Leisure';
      rewardWrites.push((b) =>
        b.set(doc(db, 'users', uid, 'rewards', cleanRewardId), {
          id: cleanRewardId,
          ownerId: uid,
          title: (reward.title || '').trim().slice(0, 100) || 'Reward',
          description: (reward.description || '').trim().slice(0, 240),
          cost: Math.min(100000, Math.max(1, Math.round(Number(reward.cost) || 50))),
          category: safeRewardCat,
          redeemedCount: Math.min(100000, Math.max(0, Math.round(Number(reward.redeemedCount) || 0))),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (let i = 0; i < rewardWrites.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of rewardWrites.slice(i, i + 400)) {
        op(batch);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, currentPath);
  }
}

export function subscribeUserData(
  uid: string,
  callbacks: {
    onProfile: (profile: CloudHunterProfile | null) => void;
    onGoals: (goals: Goal[]) => void;
    onTasks: (tasks: DailyTask[]) => void;
    onRewards: (rewards: RewardItem[]) => void;
    onEvaluations?: (evaluations: SystemEvaluationRecord[]) => void;
  }
): () => void {
  const userPath = `users/${uid}`;
  const goalsPath = `users/${uid}/goals`;
  const tasksPath = `users/${uid}/tasks`;
  const rewardsPath = `users/${uid}/rewards`;
  const evaluationsPath = `users/${uid}/evaluations`;

  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onProfile(null);
        return;
      }
      const d = snap.data();
      callbacks.onProfile({
        uid: String(d.uid),
        displayName: String(d.displayName ?? 'Hunter'),
        equippedTitle: String(d.equippedTitle ?? 'The Awakened'),
        avatarId: normalizeAvatarId(d.avatarId ? String(d.avatarId) : undefined),
        hunterId: d.hunterId ? String(d.hunterId) : getHunterDisplayId(String(d.uid)),
        totalXp: Number(d.totalXp ?? 0),
        rewardPoints: Number(d.rewardPoints ?? 0),
        currentStreak: Number(d.currentStreak ?? 0),
        longestStreak: Number(d.longestStreak ?? 0),
        lastActiveDate: String(d.lastActiveDate ?? getLocalDateKey()),
        lastRolloverDate: String(d.lastRolloverDate ?? getLocalDateKey()),
        lastEvaluationDate: d.lastEvaluationDate ? String(d.lastEvaluationDate) : undefined,
        lastWeeklyEvalDate: d.lastWeeklyEvalDate ? String(d.lastWeeklyEvalDate) : undefined,
        lastMonthlyEvalMonth: d.lastMonthlyEvalMonth ? String(d.lastMonthlyEvalMonth) : undefined,
        monthStartSnapshot:
          d.monthStartSnapshot && typeof d.monthStartSnapshot === 'object'
            ? {
                monthKey: String(d.monthStartSnapshot.monthKey ?? getLocalDateKey().slice(0, 7)),
                level: Number(d.monthStartSnapshot.level ?? 1),
                rank: (d.monthStartSnapshot.rank ?? 'E') as HunterRank,
              }
            : undefined,
        tasksCompleted: Number(d.tasksCompleted ?? 0),
        goalsCompleted: Number(d.goalsCompleted ?? 0),
        penaltiesCleared: Number(d.penaltiesCleared ?? 0),
        streakShields: Number(d.streakShields ?? 0),
        unlockedBadgeIds: Array.isArray(d.unlockedBadgeIds) ? d.unlockedBadgeIds : [],
        partnerTaskBank: sanitizePartnerTaskBank(d.partnerTaskBank),
        penalty: d.penalty ?? null,
        dailyHistory: d.dailyHistory ?? {},
        attributes: d.attributes ? normalizeAttributes(d.attributes) : undefined,
        recentStatGains: sanitizeRecentStatGains(d.recentStatGains),
        claimedBossWeeks: Array.isArray(d.claimedBossWeeks)
          ? d.claimedBossWeeks.filter((w: unknown) => typeof w === 'string' && w.length <= 16).slice(-20)
          : [],
        notificationPrefs: {
          enabled: Boolean(d.notificationPrefs?.enabled ?? true),
          reminderTime: String(d.notificationPrefs?.reminderTime ?? '18:00'),
          eodEnabled: Boolean(d.notificationPrefs?.eodEnabled ?? true),
          eodTime: String(d.notificationPrefs?.eodTime ?? '21:00'),
        },
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, userPath)
  );

  const unsubGoals = onSnapshot(
    query(collection(db, 'users', uid, 'goals'), where('ownerId', '==', uid)),
    (snap) => {
      const list: Goal[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title ?? ''),
          category: (d.category ?? 'Skill') as Goal['category'],
          targetDays: Number(d.targetDays ?? 14),
          completedSteps: Number(d.completedSteps ?? 0),
          totalSteps: Number(d.totalSteps ?? 1),
          unitLabel:
            typeof d.unitLabel === 'string' && d.unitLabel.trim()
              ? d.unitLabel.trim().slice(0, 32)
              : undefined,
          targetUnits:
            typeof d.targetUnits === 'number' && Number.isFinite(d.targetUnits) && d.targetUnits > 0
              ? roundUnitValue(d.targetUnits)
              : undefined,
          completedUnits:
            typeof d.completedUnits === 'number' && Number.isFinite(d.completedUnits) && d.completedUnits >= 0
              ? roundUnitValue(d.completedUnits)
              : undefined,
          paused: Boolean(d.paused),
          pausedAt: typeof d.pausedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.pausedAt) ? d.pausedAt : undefined,
          createdAt: d.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
        };
      });
      callbacks.onGoals(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, goalsPath)
  );

  const unsubTasks = onSnapshot(
    query(collection(db, 'users', uid, 'tasks'), where('ownerId', '==', uid)),
    (snap) => {
      const list: DailyTask[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          goalId: String(d.goalId ?? ''),
          questType: (d.questType ?? (d.goalId === 'side_quest' ? 'side' : 'main')) as QuestType,
          habitId:
            typeof d.habitId === 'string' && d.habitId.trim()
              ? d.habitId.trim().slice(0, 128)
              : undefined,
          title: String(d.title ?? ''),
          difficulty: (d.difficulty ?? 'D') as DailyTask['difficulty'],
          scheduledDate: String(d.scheduledDate ?? getLocalDateKey()),
          completed: Boolean(d.completed),
          isRecoveryQuest: Boolean(d.isRecoveryQuest),
          xpAwarded: Number(d.xpAwarded ?? 0),
          rewardPointsAwarded: Number(d.rewardPointsAwarded ?? 0),
          primaryStat:
            d.primaryStat && ATTRIBUTE_KEYS.includes(d.primaryStat as AttributeKey)
              ? (d.primaryStat as AttributeKey)
              : undefined,
          statXpAwarded:
            typeof d.statXpAwarded === 'number' ? Number(d.statXpAwarded) : undefined,
          pinned: Boolean(d.pinned),
          estimatedMinutes:
            typeof d.estimatedMinutes === 'number' && d.estimatedMinutes > 0
              ? Number(d.estimatedMinutes)
              : undefined,
          timeSlotLabel:
            typeof d.timeSlotLabel === 'string' && d.timeSlotLabel.trim()
              ? d.timeSlotLabel.trim().slice(0, 32)
              : undefined,
          placementReason:
            typeof d.placementReason === 'string' && d.placementReason.trim()
              ? d.placementReason.trim().slice(0, 160)
              : undefined,
        };
      });
      callbacks.onTasks(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, tasksPath)
  );

  const unsubRewards = onSnapshot(
    query(collection(db, 'users', uid, 'rewards'), where('ownerId', '==', uid)),
    (snap) => {
      const list: RewardItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title ?? ''),
          description: String(d.description ?? ''),
          cost: Number(d.cost ?? 50),
          category: (d.category ?? 'Leisure') as RewardItem['category'],
          redeemedCount: Number(d.redeemedCount ?? 0),
        };
      });
      callbacks.onRewards(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, rewardsPath)
  );

  const unsubEvaluations = callbacks.onEvaluations
    ? onSnapshot(
        query(collection(db, 'users', uid, 'evaluations'), where('ownerId', '==', uid)),
        (snap) => {
          const list: SystemEvaluationRecord[] = snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                type: d.type === 'monthly' ? 'monthly' : 'weekly',
                periodKey: String(d.periodKey ?? ''),
                generatedDate: String(d.generatedDate ?? ''),
                bossQuestAdded: Boolean(d.bossQuestAdded),
                stats: d.stats,
                aiResult: d.aiResult,
              } as SystemEvaluationRecord;
            })
            .sort((a, b) => b.generatedDate.localeCompare(a.generatedDate));
          callbacks.onEvaluations?.(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, evaluationsPath)
      )
    : () => {};

  return () => {
    unsubProfile();
    unsubGoals();
    unsubTasks();
    unsubRewards();
    unsubEvaluations();
  };
}

export async function updateCloudProfileSettings(
  uid: string,
  settings: {
    displayName: string;
    equippedTitle: string;
    avatarId: AvatarId;
    notificationPrefs: NotificationPrefs;
  }
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: settings.displayName.trim().slice(0, 80) || 'Hunter',
      equippedTitle: settings.equippedTitle.trim().slice(0, 60) || 'The Awakened',
      avatarId: normalizeAvatarId(settings.avatarId),
      notificationPrefs: settings.notificationPrefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudPartnerTaskBank(
  uid: string,
  partnerTaskBank: string[]
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      partnerTaskBank: sanitizePartnerTaskBank(partnerTaskBank),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudProgression(
  uid: string,
  profile: CloudHunterProfile
) {
  const path = `users/${uid}`;
  try {
    const today = getLocalDateKey();
    const safeUnlockedBadges = Array.isArray(profile.unlockedBadgeIds)
      ? profile.unlockedBadgeIds
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id) => id.trim().slice(0, 64))
          .slice(0, 30)
      : [];
    await updateDoc(doc(db, 'users', uid), {
      totalXp: Math.min(100000000, Math.max(0, Math.round(Number(profile.totalXp) || 0))),
      rewardPoints: Math.min(10000000, Math.max(0, Math.round(Number(profile.rewardPoints) || 0))),
      currentStreak: Math.min(10000, Math.max(0, Math.round(Number(profile.currentStreak) || 0))),
      longestStreak: Math.min(10000, Math.max(0, Math.round(Number(profile.longestStreak) || 0))),
      lastActiveDate: sanitizeDateKey(profile.lastActiveDate, today),
      lastRolloverDate: sanitizeDateKey(profile.lastRolloverDate, today),
      lastEvaluationDate: sanitizeOptionalDateKey(profile.lastEvaluationDate),
      lastWeeklyEvalDate: sanitizeOptionalDateKey(profile.lastWeeklyEvalDate),
      lastMonthlyEvalMonth: sanitizeOptionalMonthKey(profile.lastMonthlyEvalMonth),
      monthStartSnapshot: sanitizeMonthStartSnapshot(profile.monthStartSnapshot, null),
      tasksCompleted: Math.min(1000000, Math.max(0, Math.round(Number(profile.tasksCompleted) || 0))),
      goalsCompleted: Math.min(100000, Math.max(0, Math.round(Number(profile.goalsCompleted) || 0))),
      penaltiesCleared: Math.min(100000, Math.max(0, Math.round(Number(profile.penaltiesCleared) || 0))),
      streakShields: Math.max(0, Math.min(99, Math.round(Number(profile.streakShields) || 0))),
      unlockedBadgeIds: safeUnlockedBadges,
      penalty: sanitizePenaltyState(profile.penalty, today),
      dailyHistory: pruneDailyHistory(profile.dailyHistory),
      hunterId: getHunterDisplayId(uid, profile.hunterId),
      attributes: normalizeAttributes(profile.attributes),
      recentStatGains: sanitizeRecentStatGains(profile.recentStatGains),
      claimedBossWeeks: Array.isArray(profile.claimedBossWeeks)
        ? profile.claimedBossWeeks
            .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
            .map((w) => w.trim().slice(0, 64))
            .slice(-20)
        : [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudEvaluation(
  uid: string,
  record: SystemEvaluationRecord
) {
  const evalId = sanitizeId(record.id);
  const path = `users/${uid}/evaluations/${evalId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'evaluations', evalId), {
      id: evalId,
      ownerId: uid,
      type: record.type,
      periodKey: record.periodKey,
      generatedDate: record.generatedDate,
      bossQuestAdded: record.bossQuestAdded,
      stats: record.stats,
      aiResult: record.aiResult,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markCloudEvaluationBossAdded(uid: string, evaluationId: string) {
  const evalId = sanitizeId(evaluationId);
  const path = `users/${uid}/evaluations/${evalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'evaluations', evalId), {
      bossQuestAdded: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudGoalWithTasks(
  uid: string,
  goal: Omit<Goal, 'id' | 'createdAt' | 'completedSteps' | 'totalSteps'>,
  steps: Array<{
    title: string;
    difficulty: DailyTask['difficulty'];
    dayOffset: number;
    primaryStat?: AttributeKey;
    estimatedMinutes?: number;
    timeSlotLabel?: string;
    placementReason?: string;
  }>
) {
  const path = `users/${uid}/goals`;
  try {
    const goalId = makeId('goal');
    const goalRef = doc(db, 'users', uid, 'goals', goalId);

    // Commit goal FIRST so task create rule's exists(/users/{uid}/goals/{goalId}) passes
    const cappedSteps = steps.slice(0, 1000);
    const goalPayload: Record<string, unknown> = {
      id: goalId,
      ownerId: uid,
      title: goal.title.trim().slice(0, 120),
      category: goal.category,
      targetDays: Math.min(365, Math.max(1, Math.round(goal.targetDays))),
      completedSteps: 0,
      totalSteps: Math.max(1, cappedSteps.length),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof goal.unitLabel === 'string' && goal.unitLabel.trim()) {
      goalPayload.unitLabel = goal.unitLabel.trim().slice(0, 32);
    }
    if (typeof goal.targetUnits === 'number' && Number.isFinite(goal.targetUnits) && goal.targetUnits > 0) {
      const safeTarget = Math.min(100000, Math.max(0.1, roundUnitValue(goal.targetUnits)));
      goalPayload.targetUnits = safeTarget;
      goalPayload.completedUnits = Math.min(
        safeTarget,
        Math.max(0, roundUnitValue(goal.completedUnits ?? 0))
      );
    }
    await setDoc(goalRef, goalPayload);

    const baseDate = new Date();
    for (let i = 0; i < cappedSteps.length; i += 400) {
      const chunk = cappedSteps.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const s of chunk) {
        const taskId = makeId('task');
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() + Math.max(0, Math.min(365, s.dayOffset)));
        const taskDoc: Record<string, unknown> = {
          id: taskId,
          ownerId: uid,
          goalId,
          questType: 'main',
          title: s.title.trim().slice(0, 160),
          difficulty: s.difficulty,
          scheduledDate: getLocalDateKey(d),
          completed: false,
          isRecoveryQuest: false,
          xpAwarded: 0,
          rewardPointsAwarded: 0,
          primaryStat:
            s.primaryStat && ATTRIBUTE_KEYS.includes(s.primaryStat)
              ? s.primaryStat
              : inferPrimaryStat(s.title, goal.category, 'main'),
          statXpAwarded: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (typeof s.estimatedMinutes === 'number' && s.estimatedMinutes > 0) {
          taskDoc.estimatedMinutes = Math.min(720, Math.max(1, Math.round(s.estimatedMinutes)));
        }
        if (typeof s.timeSlotLabel === 'string' && s.timeSlotLabel.trim()) {
          taskDoc.timeSlotLabel = s.timeSlotLabel.trim().slice(0, 32);
        }
        if (typeof s.placementReason === 'string' && s.placementReason.trim()) {
          taskDoc.placementReason = s.placementReason.trim().slice(0, 160);
        }
        batch.set(doc(db, 'users', uid, 'tasks', taskId), taskDoc);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createCloudTask(
  uid: string,
  task: {
    goalId: string;
    questType: QuestType;
    title: string;
    difficulty: DailyTask['difficulty'];
    scheduledDate: string;
    isRecoveryQuest: boolean;
    primaryStat?: AttributeKey;
  }
) {
  const taskId = makeId('task');
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
      id: taskId,
      ownerId: uid,
      goalId: sanitizeId(task.goalId),
      questType: task.questType,
      title: task.title.trim().slice(0, 160),
      difficulty: task.difficulty,
      scheduledDate: task.scheduledDate,
      completed: false,
      isRecoveryQuest: task.isRecoveryQuest,
      xpAwarded: 0,
      rewardPointsAwarded: 0,
      primaryStat:
        task.primaryStat && ATTRIBUTE_KEYS.includes(task.primaryStat)
          ? task.primaryStat
          : inferPrimaryStat(
              task.title,
              task.questType === 'side' ? 'Side Quest' : undefined,
              task.questType
            ),
      statXpAwarded: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function completeCloudTask(
  uid: string,
  task: DailyTask,
  xpAwarded: number,
  rewardPointsAwarded: number,
  parentGoal: Goal | undefined,
  primaryStat?: AttributeKey,
  statXpAwarded?: number
): Promise<{ alreadyCompleted: boolean }> {
  const cleanTaskId = sanitizeId(task.id);
  const path = `users/${uid}/tasks/${cleanTaskId}`;
  const inFlightKey = `${uid}:${cleanTaskId}`;
  try {
    // Wait for any in-flight habit task materialization before reading/updating
    const pendingCreate = inFlightHabitTasks.get(inFlightKey);
    if (pendingCreate) {
      await pendingCreate.catch(() => undefined);
    }

    const taskRef = doc(db, 'users', uid, 'tasks', cleanTaskId);
    const taskSnap = await getDoc(taskRef);

    const safeXp = Math.min(10000, Math.max(0, Math.round(Number(xpAwarded) || 0)));
    const safeRewardPoints = Math.min(
      10000,
      Math.max(0, Math.round(Number(rewardPointsAwarded) || 0))
    );
    const safeStatXp =
      typeof statXpAwarded === 'number' && Number.isFinite(statXpAwarded) && statXpAwarded >= 0
        ? Math.min(1000, Math.round(statXpAwarded))
        : 0;
    const safePrimaryStat =
      primaryStat && ATTRIBUTE_KEYS.includes(primaryStat)
        ? primaryStat
        : inferPrimaryStat(
            task.title,
            task.questType === 'side' ? 'Side Quest' : undefined,
            task.questType
          );

    // If the task is already marked completed on the server (e.g. double-tap or synced across tabs),
    // return gracefully instead of issuing a duplicate update that violates existing().completed == false.
    if (taskSnap.exists() && Boolean(taskSnap.data()?.completed)) {
      return { alreadyCompleted: true };
    }

    let validParentGoalDoc = false;
    let cleanGoalIdForUpdate: string | null = null;
    if (parentGoal) {
      cleanGoalIdForUpdate = sanitizeId(parentGoal.id);
      const goalSnap = await getDoc(doc(db, 'users', uid, 'goals', cleanGoalIdForUpdate));
      validParentGoalDoc = goalSnap.exists();
    }

    const batch = writeBatch(db);

    if (!taskSnap.exists()) {
      // Task hasn't been persisted yet (e.g. habit materialized on-the-fly) — create it directly as completed.
      const isRecovery = Boolean(task.isRecoveryQuest);
      const requestedMain =
        !isRecovery &&
        (task.questType ?? (task.goalId === 'side_quest' ? 'side' : 'main')) === 'main' &&
        task.goalId !== 'side_quest';
      let resolvedGoalId = 'side_quest';
      let resolvedQuestType: QuestType = 'side';
      if (isRecovery) {
        resolvedGoalId = sanitizeId(task.goalId || 'recovery_quest');
        resolvedQuestType = 'main';
      } else if (requestedMain) {
        const candidateGoalId = sanitizeId(task.goalId);
        const goalExists =
          validParentGoalDoc && cleanGoalIdForUpdate === candidateGoalId
            ? true
            : (await getDoc(doc(db, 'users', uid, 'goals', candidateGoalId))).exists();
        if (goalExists) {
          resolvedGoalId = candidateGoalId;
          resolvedQuestType = 'main';
        }
      }

      const safeDifficulty = VALID_DIFFICULTIES.has(task.difficulty) ? task.difficulty : 'E';
      const createPayload: Record<string, unknown> = {
        id: cleanTaskId,
        ownerId: uid,
        goalId: resolvedGoalId,
        questType: resolvedQuestType,
        title: (task.title || '').trim().slice(0, 160) || 'Quest',
        difficulty: safeDifficulty,
        scheduledDate: sanitizeDateKey(task.scheduledDate, getLocalDateKey()),
        completed: true,
        isRecoveryQuest: isRecovery,
        xpAwarded: safeXp,
        rewardPointsAwarded: safeRewardPoints,
        primaryStat: safePrimaryStat,
        statXpAwarded: safeStatXp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (task.habitId) {
        createPayload.habitId = sanitizeHabitId(task.habitId);
      }
      if (typeof task.estimatedMinutes === 'number' && task.estimatedMinutes >= 1) {
        createPayload.estimatedMinutes = Math.min(720, Math.round(task.estimatedMinutes));
      }
      if (typeof task.placementReason === 'string' && task.placementReason.trim()) {
        createPayload.placementReason = task.placementReason.trim().slice(0, 160);
      }
      batch.set(taskRef, createPayload);
    } else {
      batch.update(taskRef, {
        completed: true,
        xpAwarded: safeXp,
        rewardPointsAwarded: safeRewardPoints,
        primaryStat: safePrimaryStat,
        statXpAwarded: safeStatXp,
        updatedAt: serverTimestamp(),
      });
    }

    if (parentGoal && validParentGoalDoc && cleanGoalIdForUpdate) {
      batch.update(doc(db, 'users', uid, 'goals', cleanGoalIdForUpdate), {
        completedSteps: Math.min(
          1000,
          Math.max(0, Math.min(parentGoal.totalSteps, parentGoal.completedSteps + 1))
        ),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { alreadyCompleted: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudTaskDifficulties(
  uid: string,
  updates: Array<{ taskId: string; difficulty: DailyTask['difficulty'] }>
) {
  if (updates.length === 0) return;
  const path = `users/${uid}/tasks`;
  try {
    for (let i = 0; i < updates.length; i += 400) {
      const batch = writeBatch(db);
      for (const u of updates.slice(i, i + 400)) {
        batch.update(doc(db, 'users', uid, 'tasks', u.taskId), {
          difficulty: u.difficulty,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rescheduleCloudTasks(
  uid: string,
  updates: Array<{ taskId: string; scheduledDate: string }>
) {
  if (updates.length === 0) return;
  const path = `users/${uid}/tasks`;
  try {
    for (let i = 0; i < updates.length; i += 400) {
      const batch = writeBatch(db);
      for (const u of updates.slice(i, i + 400)) {
        batch.update(doc(db, 'users', uid, 'tasks', u.taskId), {
          scheduledDate: u.scheduledDate,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rescheduleCloudTasksWithSlots(
  uid: string,
  updates: Array<{
    taskId: string;
    scheduledDate: string;
    timeSlotLabel?: string;
    placementReason?: string;
    estimatedMinutes?: number;
  }>
) {
  if (updates.length === 0) return;
  const path = `users/${uid}/tasks`;
  try {
    for (let i = 0; i < updates.length; i += 400) {
      const batch = writeBatch(db);
      for (const u of updates.slice(i, i + 400)) {
        const payload: Record<string, unknown> = {
          scheduledDate: u.scheduledDate,
          updatedAt: serverTimestamp(),
        };
        if (typeof u.timeSlotLabel === 'string') {
          payload.timeSlotLabel = u.timeSlotLabel.trim().slice(0, 32);
        }
        if (typeof u.placementReason === 'string') {
          payload.placementReason = u.placementReason.trim().slice(0, 160);
        }
        if (typeof u.estimatedMinutes === 'number' && u.estimatedMinutes > 0) {
          payload.estimatedMinutes = Math.min(720, Math.max(1, Math.round(u.estimatedMinutes)));
        }
        batch.update(doc(db, 'users', uid, 'tasks', u.taskId), payload);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudTaskDetails(
  uid: string,
  taskId: string,
  patch: {
    title?: string;
    difficulty?: DailyTask['difficulty'];
    scheduledDate?: string;
    pinned?: boolean;
    estimatedMinutes?: number;
    timeSlotLabel?: string;
    placementReason?: string;
  }
) {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof patch.title === 'string' && patch.title.trim()) {
      payload.title = patch.title.trim().slice(0, 160);
    }
    if (patch.difficulty) {
      payload.difficulty = patch.difficulty;
    }
    if (patch.scheduledDate) {
      payload.scheduledDate = patch.scheduledDate;
    }
    if (typeof patch.pinned === 'boolean') {
      payload.pinned = patch.pinned;
    }
    if (typeof patch.estimatedMinutes === 'number' && patch.estimatedMinutes > 0) {
      payload.estimatedMinutes = Math.min(720, Math.max(1, Math.round(patch.estimatedMinutes)));
    }
    if (typeof patch.timeSlotLabel === 'string') {
      payload.timeSlotLabel = patch.timeSlotLabel.trim().slice(0, 32);
    }
    if (typeof patch.placementReason === 'string') {
      payload.placementReason = patch.placementReason.trim().slice(0, 160);
    }
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function splitCloudTask(
  uid: string,
  originalTask: DailyTask,
  firstSession: {
    title: string;
    difficulty: DailyTask['difficulty'];
    scheduledDate: string;
  },
  extraSessions: Array<{
    title: string;
    difficulty: DailyTask['difficulty'];
    scheduledDate: string;
  }>,
  parentGoal: Goal | undefined
) {
  const path = `users/${uid}/tasks/${originalTask.id}`;
  try {
    const batch = writeBatch(db);
    const qType: QuestType =
      originalTask.questType ?? (originalTask.goalId === 'side_quest' ? 'side' : 'main');
    const resolvedStat =
      originalTask.primaryStat && ATTRIBUTE_KEYS.includes(originalTask.primaryStat)
        ? originalTask.primaryStat
        : inferPrimaryStat(
            originalTask.title,
            parentGoal?.category ?? (qType === 'side' ? 'Side Quest' : undefined),
            qType
          );

    batch.update(doc(db, 'users', uid, 'tasks', originalTask.id), {
      title: firstSession.title.trim().slice(0, 160),
      difficulty: firstSession.difficulty,
      scheduledDate: firstSession.scheduledDate,
      updatedAt: serverTimestamp(),
    });

    for (const session of extraSessions) {
      const taskId = makeId('task');
      batch.set(doc(db, 'users', uid, 'tasks', taskId), {
        id: taskId,
        ownerId: uid,
        goalId: sanitizeId(originalTask.goalId),
        questType: qType,
        title: session.title.trim().slice(0, 160),
        difficulty: session.difficulty,
        scheduledDate: session.scheduledDate,
        completed: false,
        isRecoveryQuest: Boolean(originalTask.isRecoveryQuest),
        xpAwarded: 0,
        rewardPointsAwarded: 0,
        primaryStat: resolvedStat,
        statXpAwarded: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (parentGoal && extraSessions.length > 0) {
      batch.update(doc(db, 'users', uid, 'goals', parentGoal.id), {
        totalSteps: Math.min(1000, Math.max(1, parentGoal.totalSteps + extraSessions.length)),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudTask(uid: string, taskId: string) {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteCloudGoalAndTasks(uid: string, goalId: string, tasks: DailyTask[]) {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    const refs = [
      doc(db, 'users', uid, 'goals', goalId),
      ...tasks
        .filter((item) => item.goalId === goalId)
        .map((t) => doc(db, 'users', uid, 'tasks', t.id)),
    ];
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudReward(
  uid: string,
  reward: Omit<RewardItem, 'id' | 'redeemedCount'>
) {
  const rewardId = makeId('reward');
  const path = `users/${uid}/rewards/${rewardId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'rewards', rewardId), {
      id: rewardId,
      ownerId: uid,
      title: reward.title.trim().slice(0, 100),
      description: reward.description.trim().slice(0, 240),
      cost: Math.min(100000, Math.max(1, Math.round(reward.cost))),
      category: reward.category,
      redeemedCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function redeemCloudReward(uid: string, reward: RewardItem) {
  const path = `users/${uid}/rewards/${reward.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'rewards', reward.id), {
      redeemedCount: reward.redeemedCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudReward(uid: string, rewardId: string) {
  const path = `users/${uid}/rewards/${rewardId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'rewards', rewardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function publishHunterCard(
  uid: string,
  profile: HunterProfile
): Promise<string> {
  const cardId = sanitizeId(uid);
  const path = `hunterCards/${cardId}`;
  const rank = getRankFromXp(profile.totalXp).rank;
  const level = getLevelProgress(profile.totalXp).level;

  try {
    const existingSnap = await getDoc(doc(db, 'hunterCards', cardId));
    const payload = {
      cardId,
      ownerId: uid,
      displayName: profile.displayName.trim().slice(0, 80) || 'Hunter',
      equippedTitle: profile.equippedTitle.trim().slice(0, 60) || 'The Awakened',
      avatarId: normalizeAvatarId(profile.avatarId),
      rank,
      level,
      totalXp: Math.max(0, profile.totalXp),
      currentStreak: Math.max(0, profile.currentStreak),
      longestStreak: Math.max(0, profile.longestStreak),
      tasksCompleted: Math.max(0, profile.tasksCompleted),
      unlockedBadgeIds: profile.unlockedBadgeIds.slice(0, 30),
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'hunterCards', cardId), payload);
    } else {
      await setDoc(doc(db, 'hunterCards', cardId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return cardId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicHunterCard(cardId: string): Promise<PublicHunterCard | null> {
  const cleanId = sanitizeId(cardId);
  const path = `hunterCards/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'hunterCards', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      cardId: String(d.cardId),
      ownerId: String(d.ownerId),
      displayName: String(d.displayName ?? 'Hunter'),
      equippedTitle: String(d.equippedTitle ?? 'The Awakened'),
      avatarId: normalizeAvatarId(d.avatarId ? String(d.avatarId) : undefined),
      rank: (d.rank ?? 'E') as HunterRank,
      level: Number(d.level ?? 1),
      totalXp: Number(d.totalXp ?? 0),
      currentStreak: Number(d.currentStreak ?? 0),
      longestStreak: Number(d.longestStreak ?? 0),
      tasksCompleted: Number(d.tasksCompleted ?? 0),
      unlockedBadgeIds: Array.isArray(d.unlockedBadgeIds) ? d.unlockedBadgeIds : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function resetCloudUserProgress(
  uid: string,
  profile: CloudHunterProfile,
  goals: Goal[],
  tasks: DailyTask[],
  rewards: RewardItem[],
  evaluations: SystemEvaluationRecord[] = []
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    // 1. Delete existing tasks, goals, rewards, and evaluations safely in chunks under Firestore's 500-op limit
    const refsToDelete = [
      ...tasks.map((t) => doc(db, 'users', uid, 'tasks', t.id)),
      ...goals.map((g) => doc(db, 'users', uid, 'goals', g.id)),
      ...rewards.map((r) => doc(db, 'users', uid, 'rewards', r.id)),
      ...evaluations.map((ev) => doc(db, 'users', uid, 'evaluations', sanitizeId(ev.id))),
    ];

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const chunk = refsToDelete.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    // 2. Reset title & progression while preserving displayName, avatarId, and notificationPrefs
    const fresh = createInitialProfile(uid, profile.displayName);
    await updateCloudProfileSettings(uid, {
      displayName: profile.displayName,
      equippedTitle: fresh.equippedTitle,
      avatarId: profile.avatarId,
      notificationPrefs: profile.notificationPrefs,
    });
    await updateCloudProgression(uid, fresh);

    // 3. Recreate starter goal FIRST so task rules pass, then starter tasks + default rewards
    const today = getLocalDateKey();
    const starterGoalId = makeId('goal');
    await setDoc(doc(db, 'users', uid, 'goals', starterGoalId), {
      id: starterGoalId,
      ownerId: uid,
      title: 'Daily Conditioning Protocol',
      category: 'Fitness',
      targetDays: 30,
      completedSteps: 0,
      totalSteps: 3,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const createBatch = writeBatch(db);
    const starterTasks: Array<{
      id: string;
      goalId: string;
      questType: QuestType;
      title: string;
      difficulty: DailyTask['difficulty'];
    }> = [
      {
        id: makeId('task'),
        goalId: starterGoalId,
        questType: 'main',
        title: 'Drink 1L water and stretch for 10 minutes',
        difficulty: 'E',
      },
      {
        id: makeId('task'),
        goalId: starterGoalId,
        questType: 'main',
        title: '25-minute distraction-free deep work sprint',
        difficulty: 'D',
      },
      {
        id: makeId('task'),
        goalId: starterGoalId,
        questType: 'main',
        title: '30-minute strength or cardio session',
        difficulty: 'C',
      },
      {
        id: makeId('task'),
        goalId: 'side_quest',
        questType: 'side',
        title: 'Organize workspace and clear top 3 quick to-dos',
        difficulty: 'E',
      },
    ];

    for (const t of starterTasks) {
      createBatch.set(doc(db, 'users', uid, 'tasks', t.id), {
        id: t.id,
        ownerId: uid,
        goalId: t.goalId,
        questType: t.questType,
        title: t.title,
        difficulty: t.difficulty,
        scheduledDate: today,
        completed: false,
        isRecoveryQuest: false,
        xpAwarded: 0,
        rewardPointsAwarded: 0,
        primaryStat: inferPrimaryStat(
          t.title,
          t.questType === 'side' ? 'Side Quest' : 'Fitness',
          t.questType
        ),
        statXpAwarded: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const reward of buildDefaultRewards(uid)) {
      const cleanRewardId = sanitizeId(reward.id);
      createBatch.set(doc(db, 'users', uid, 'rewards', cleanRewardId), {
        id: cleanRewardId,
        ownerId: uid,
        title: reward.title.trim().slice(0, 100),
        description: reward.description.trim().slice(0, 240),
        cost: Math.min(100000, Math.max(1, Math.round(reward.cost))),
        category: reward.category,
        redeemedCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await createBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeCloudRota(
  uid: string,
  callbacks: {
    onRota: (entries: Record<string, PaintedShiftType>, settings: RotaSettings) => void;
  }
) {
  const rotaPath = `users/${uid}/rota`;
  return onSnapshot(
    query(collection(db, 'users', uid, 'rota'), where('ownerId', '==', uid)),
    (snap) => {
      const mergedEntries: Record<string, PaintedShiftType> = {};
      let settings: RotaSettings = normalizeRotaSettings(DEFAULT_ROTA_SETTINGS);
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        if (docSnap.id === 'settings' && d.type === 'settings' && d.settings) {
          settings = normalizeRotaSettings(d.settings);
        } else if (d.type === 'month' && d.entries && typeof d.entries === 'object') {
          for (const [dateKey, val] of Object.entries(d.entries as Record<string, unknown>)) {
            if (
              /^\d{4}-\d{2}-\d{2}$/.test(dateKey) &&
              typeof val === 'string' &&
              (isBuiltInShift(val) || SHIFT_ENTRY_ID_REGEX.test(val))
            ) {
              mergedEntries[dateKey] = val as PaintedShiftType;
            }
          }
        }
      }
      callbacks.onRota(mergedEntries, settings);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, rotaPath)
  );
}

export async function saveCloudRotaSettings(uid: string, settings: RotaSettings) {
  const path = `users/${uid}/rota/settings`;
  try {
    const ref = doc(db, 'users', uid, 'rota', 'settings');
    const existingSnap = await getDoc(ref);
    const cleanSettings = normalizeRotaSettings(settings);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        settings: cleanSettings,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: 'settings',
        ownerId: uid,
        type: 'settings',
        settings: cleanSettings,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudRotaMonth(
  uid: string,
  monthKey: string,
  entriesForMonth: Record<string, PaintedShiftType>
) {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
  const path = `users/${uid}/rota/${monthKey}`;
  try {
    const cleanEntries: Record<string, PaintedShiftType> = {};
    let count = 0;
    for (const [k, v] of Object.entries(entriesForMonth)) {
      if (
        k.startsWith(`${monthKey}-`) &&
        /^\d{4}-\d{2}-\d{2}$/.test(k) &&
        typeof v === 'string' &&
        (isBuiltInShift(v) || SHIFT_ENTRY_ID_REGEX.test(v))
      ) {
        cleanEntries[k] = v;
        count++;
        if (count >= 31) break;
      }
    }
    const ref = doc(db, 'users', uid, 'rota', monthKey);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        entries: cleanEntries,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: monthKey,
        ownerId: uid,
        type: 'month',
        monthKey,
        entries: cleanEntries,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudGoalUnits(
  uid: string,
  goalId: string,
  patch: {
    unitLabel?: string;
    targetUnits: number;
    completedUnits: number;
  }
) {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    const safeTarget = Math.min(100000, Math.max(1, roundUnitValue(patch.targetUnits)));
    const safeDone = Math.min(safeTarget, Math.max(0, roundUnitValue(patch.completedUnits)));
    const payload: Record<string, unknown> = {
      targetUnits: safeTarget,
      completedUnits: safeDone,
      updatedAt: serverTimestamp(),
    };
    if (typeof patch.unitLabel === 'string' && patch.unitLabel.trim()) {
      payload.unitLabel = patch.unitLabel.trim().slice(0, 32);
    }
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleCloudGoalPaused(
  uid: string,
  goalId: string,
  paused: boolean,
  todayKey: string
) {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      paused,
      pausedAt: paused ? todayKey : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeCloudHabits(
  uid: string,
  callbacks: {
    onHabits: (habits: RecurringHabit[]) => void;
  }
) {
  const habitsPath = `users/${uid}/habits`;
  const validModes: HabitScheduleMode[] = ['daily', 'weekdays', 'custom'];
  const validPolicies: HabitShiftPolicy[] = ['always', 'skip_call_24h', 'light_on_post_call'];
  return onSnapshot(
    query(collection(db, 'users', uid, 'habits'), where('ownerId', '==', uid)),
    (snap) => {
      const list: RecurringHabit[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const mode = validModes.includes(d.scheduleMode as HabitScheduleMode)
            ? (d.scheduleMode as HabitScheduleMode)
            : 'daily';
          const policy = validPolicies.includes(d.shiftPolicy as HabitShiftPolicy)
            ? (d.shiftPolicy as HabitShiftPolicy)
            : 'always';
          const customDays = Array.isArray(d.customDays)
            ? d.customDays
                .map((n) => Number(n))
                .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
                .slice(0, 7)
            : [];
          return {
            id: docSnap.id,
            title: String(d.title ?? '').trim().slice(0, 120),
            questType: (d.questType === 'main' ? 'main' : 'side') as QuestType,
            goalId: String(d.goalId ?? 'side_quest'),
            difficulty: (['E', 'D', 'C', 'B', 'A', 'S'].includes(String(d.difficulty))
              ? d.difficulty
              : 'D') as DailyTask['difficulty'],
            primaryStat:
              d.primaryStat && ATTRIBUTE_KEYS.includes(d.primaryStat as AttributeKey)
                ? (d.primaryStat as AttributeKey)
                : undefined,
            estimatedMinutes:
              typeof d.estimatedMinutes === 'number' && d.estimatedMinutes > 0
                ? Math.min(720, Math.round(d.estimatedMinutes))
                : undefined,
            scheduleMode: mode,
            customDays,
            shiftPolicy: policy,
            timeOfDay: (['morning', 'afternoon', 'evening', 'anytime'].includes(String(d.timeOfDay))
              ? d.timeOfDay
              : 'anytime') as RecurringHabit['timeOfDay'],
            paused: Boolean(d.paused),
            createdAt: d.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
          };
        })
        .filter((h) => h.title.length > 0);
      callbacks.onHabits(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, habitsPath)
  );
}

export async function saveCloudHabit(uid: string, habit: RecurringHabit) {
  const habitId = sanitizeHabitId(habit.id);
  const path = `users/${uid}/habits/${habitId}`;
  try {
    const ref = doc(db, 'users', uid, 'habits', habitId);
    const existingSnap = await getDoc(ref);
    const cleanDays = Array.from(
      new Set(
        (habit.customDays ?? []).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
      )
    ).slice(0, 7);

    const baseFields: Record<string, unknown> = {
      title: habit.title.trim().slice(0, 120),
      questType: habit.questType === 'main' && habit.goalId !== 'side_quest' ? 'main' : 'side',
      goalId:
        habit.questType === 'main' && habit.goalId !== 'side_quest'
          ? sanitizeId(habit.goalId)
          : 'side_quest',
      difficulty: habit.difficulty,
      scheduleMode: habit.scheduleMode,
      customDays: cleanDays,
      shiftPolicy: habit.shiftPolicy,
      timeOfDay:
        habit.timeOfDay && ['morning', 'afternoon', 'evening', 'anytime'].includes(habit.timeOfDay)
          ? habit.timeOfDay
          : 'anytime',
      paused: Boolean(habit.paused),
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      baseFields.primaryStat =
        habit.primaryStat && ATTRIBUTE_KEYS.includes(habit.primaryStat)
          ? habit.primaryStat
          : deleteField();
      baseFields.estimatedMinutes =
        typeof habit.estimatedMinutes === 'number' && habit.estimatedMinutes > 0
          ? Math.min(720, Math.max(1, Math.round(habit.estimatedMinutes)))
          : deleteField();
      await updateDoc(ref, baseFields);
    } else {
      const createDoc: Record<string, unknown> = {
        ...baseFields,
        id: habitId,
        ownerId: uid,
        createdAt: serverTimestamp(),
      };
      if (habit.primaryStat && ATTRIBUTE_KEYS.includes(habit.primaryStat)) {
        createDoc.primaryStat = habit.primaryStat;
      }
      if (typeof habit.estimatedMinutes === 'number' && habit.estimatedMinutes > 0) {
        createDoc.estimatedMinutes = Math.min(720, Math.max(1, Math.round(habit.estimatedMinutes)));
      }
      await setDoc(ref, createDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudHabit(uid: string, habitId: string) {
  const cleanId = sanitizeHabitId(habitId);
  const path = `users/${uid}/habits/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'habits', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const inFlightHabitTasks = new Map<
  string,
  Promise<'created' | 'exists_pending' | 'exists_completed'>
>();

export async function ensureCloudHabitTask(
  uid: string,
  task: DailyTask
): Promise<'created' | 'exists_pending' | 'exists_completed'> {
  const cleanId = sanitizeId(task.id);
  const path = `users/${uid}/tasks/${cleanId}`;
  const flightKey = `${uid}:${cleanId}`;

  const existingPromise = inFlightHabitTasks.get(flightKey);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<'created' | 'exists_pending' | 'exists_completed'> => {
    try {
      const ref = doc(db, 'users', uid, 'tasks', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return snap.data()?.completed ? 'exists_completed' : 'exists_pending';
      }

      let qType: QuestType =
        task.questType === 'main' && task.goalId !== 'side_quest' ? 'main' : 'side';
      let resolvedGoalId = 'side_quest';
      if (qType === 'main') {
        const candidateGoalId = sanitizeId(task.goalId);
        const goalSnap = await getDoc(doc(db, 'users', uid, 'goals', candidateGoalId));
        if (goalSnap.exists()) {
          resolvedGoalId = candidateGoalId;
        } else {
          qType = 'side';
          resolvedGoalId = 'side_quest';
        }
      }

      const safeDifficulty = VALID_DIFFICULTIES.has(task.difficulty) ? task.difficulty : 'E';
      const docData: Record<string, unknown> = {
        id: cleanId,
        ownerId: uid,
        goalId: resolvedGoalId,
        questType: qType,
        title: (task.title || '').trim().slice(0, 160) || 'Habit Quest',
        difficulty: safeDifficulty,
        scheduledDate: sanitizeDateKey(task.scheduledDate, getLocalDateKey()),
        completed: false,
        isRecoveryQuest: false,
        xpAwarded: 0,
        rewardPointsAwarded: 0,
        primaryStat:
          task.primaryStat && ATTRIBUTE_KEYS.includes(task.primaryStat)
            ? task.primaryStat
            : inferPrimaryStat(task.title, qType === 'side' ? 'Side Quest' : undefined, qType),
        statXpAwarded: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (task.habitId) {
        docData.habitId = sanitizeHabitId(task.habitId);
      }
      if (typeof task.estimatedMinutes === 'number' && task.estimatedMinutes > 0) {
        docData.estimatedMinutes = Math.min(720, Math.max(1, Math.round(task.estimatedMinutes)));
      }
      if (typeof task.placementReason === 'string' && task.placementReason.trim()) {
        docData.placementReason = task.placementReason.trim().slice(0, 160);
      }
      await setDoc(ref, docData);
      return 'created';
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      inFlightHabitTasks.delete(flightKey);
    }
  })();

  inFlightHabitTasks.set(flightKey, run);
  return run;
}

