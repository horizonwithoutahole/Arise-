import {
  DailyTask,
  DIFFICULTY_TABLE,
  getRankFromXp,
  HunterProfile,
  HunterRank,
} from './systemEngine';

export interface WeeklyBossDefinition {
  id: string;
  name: string;
  epithet: string;
  accent: 'crimson' | 'violet' | 'amber' | 'sky';
}

export interface WeeklyBossState {
  weekKey: string; // Monday YYYY-MM-DD
  boss: WeeklyBossDefinition;
  maxHp: number;
  damageDealt: number;
  currentHp: number;
  hpRemainingPct: number;
  damagePct: number;
  hitsCount: number;
  defeated: boolean;
  claimed: boolean;
  rewardXp: number;
  rewardPoints: number;
  daysLeftInWeek: number;
}

export interface ActivityDayPoint {
  dateKey: string;
  shortDay: string;
  dateLabel: string;
  completed: number;
  xp: number;
  intensity: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
}

const WEEKLY_BOSS_ROSTER: WeeklyBossDefinition[] = [
  { id: 'igris', name: 'Igris', epithet: 'Blood-Red Commander', accent: 'crimson' },
  { id: 'cerberus', name: 'Cerberus', epithet: 'Gatekeeper of Routine', accent: 'amber' },
  { id: 'baruka', name: 'Baruka', epithet: 'Ice Elf Sovereign', accent: 'sky' },
  { id: 'vulcan', name: 'Vulcan', epithet: 'Lord of Inertia', accent: 'crimson' },
  { id: 'kargalgan', name: 'Kargalgan', epithet: 'High Orc Shaman', accent: 'violet' },
  { id: 'beru', name: 'Beru', epithet: 'Ant King of Focus', accent: 'violet' },
  { id: 'metus', name: 'Metus', epithet: 'Warden of Procrastination', accent: 'sky' },
  { id: 'kamish', name: 'Kamish', epithet: 'Calamity Wyrm', accent: 'amber' },
];

const RANK_BOSS_TUNING: Record<HunterRank, { maxHp: number; rewardXp: number; rewardPoints: number }> = {
  E: { maxHp: 400, rewardXp: 180, rewardPoints: 60 },
  D: { maxHp: 600, rewardXp: 250, rewardPoints: 80 },
  C: { maxHp: 850, rewardXp: 350, rewardPoints: 110 },
  B: { maxHp: 1100, rewardXp: 450, rewardPoints: 140 },
  A: { maxHp: 1400, rewardXp: 600, rewardPoints: 180 },
  S: { maxHp: 1800, rewardXp: 800, rewardPoints: 240 },
  SS: { maxHp: 2200, rewardXp: 1000, rewardPoints: 300 },
};

function parseLocalDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function formatLocalDate(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function getMondayDateKey(dateKey: string): string {
  const dt = parseLocalDate(dateKey);
  const dow = dt.getDay(); // 0=Sun..6=Sat
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + offsetToMon);
  return formatLocalDate(dt);
}

export function getWeekDateKeys(mondayKey: string): string[] {
  const base = parseLocalDate(mondayKey);
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    keys.push(formatLocalDate(dt));
  }
  return keys;
}

/**
 * Merges dailyHistory and completed tasks per day without double-counting.
 */
function buildDailyStatsMap(
  profile: HunterProfile,
  tasks: DailyTask[]
): Map<string, { completed: number; xp: number }> {
  const taskByDay = new Map<string, { completed: number; xp: number }>();
  for (const t of tasks) {
    if (!t.completed) continue;
    const prev = taskByDay.get(t.scheduledDate) ?? { completed: 0, xp: 0 };
    const xpVal =
      typeof t.xpAwarded === 'number' && t.xpAwarded > 0
        ? t.xpAwarded
        : DIFFICULTY_TABLE[t.difficulty].baseXp;
    taskByDay.set(t.scheduledDate, {
      completed: prev.completed + 1,
      xp: prev.xp + xpVal,
    });
  }

  const merged = new Map<string, { completed: number; xp: number }>();
  const allKeys = new Set<string>([
    ...Object.keys(profile.dailyHistory || {}),
    ...taskByDay.keys(),
  ]);

  for (const key of allKeys) {
    const hist = profile.dailyHistory?.[key];
    const fromTasks = taskByDay.get(key);
    const histXp = hist
      ? typeof hist.xpGained === 'number'
        ? hist.xpGained
        : Math.max(0, hist.xpNet ?? 0)
      : 0;
    const histCompleted = hist?.completed ?? 0;

    merged.set(key, {
      completed: Math.max(histCompleted, fromTasks?.completed ?? 0),
      xp: Math.max(histXp, fromTasks?.xp ?? 0),
    });
  }

  return merged;
}

export function computeWeeklyBossState(
  profile: HunterProfile,
  tasks: DailyTask[],
  todayKey: string
): WeeklyBossState {
  const weekKey = getMondayDateKey(todayKey);
  const weekDays = getWeekDateKeys(weekKey);

  // Deterministic boss rotation based on weeks since epoch
  const mondayDate = parseLocalDate(weekKey);
  const weekIndex = Math.max(0, Math.floor(mondayDate.getTime() / (7 * 86_400_000)));
  const boss = WEEKLY_BOSS_ROSTER[weekIndex % WEEKLY_BOSS_ROSTER.length];

  const rankTier = getRankFromXp(profile.totalXp).rank;
  const tuning = RANK_BOSS_TUNING[rankTier] ?? RANK_BOSS_TUNING.E;

  const dailyStats = buildDailyStatsMap(profile, tasks);
  let damageDealt = 0;
  let hitsCount = 0;

  for (const dayKey of weekDays) {
    const stat = dailyStats.get(dayKey);
    if (stat) {
      damageDealt += stat.xp;
      hitsCount += stat.completed;
    }
  }

  const currentHp = Math.max(0, tuning.maxHp - damageDealt);
  const hpRemainingPct = Math.max(0, Math.min(100, Math.round((currentHp / tuning.maxHp) * 100)));
  const damagePct = Math.max(0, Math.min(100, Math.round((damageDealt / tuning.maxHp) * 100)));
  const defeated = currentHp === 0;
  const claimed = Array.isArray(profile.claimedBossWeeks) && profile.claimedBossWeeks.includes(weekKey);

  const todayIndex = weekDays.indexOf(todayKey);
  const daysLeftInWeek = todayIndex >= 0 ? Math.max(1, 7 - todayIndex) : 1;

  return {
    weekKey,
    boss,
    maxHp: tuning.maxHp,
    damageDealt,
    currentHp,
    hpRemainingPct,
    damagePct,
    hitsCount,
    defeated,
    claimed,
    rewardXp: tuning.rewardXp,
    rewardPoints: tuning.rewardPoints,
    daysLeftInWeek,
  };
}

export function computeActivitySeries(
  profile: HunterProfile,
  tasks: DailyTask[],
  todayKey: string,
  numDays: number
): ActivityDayPoint[] {
  const dailyStats = buildDailyStatsMap(profile, tasks);
  const base = parseLocalDate(todayKey);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const rawPoints: Array<{
    dateKey: string;
    shortDay: string;
    dateLabel: string;
    completed: number;
    xp: number;
    isToday: boolean;
  }> = [];

  for (let offset = numDays - 1; offset >= 0; offset--) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - offset);
    const key = formatLocalDate(dt);
    const stat = dailyStats.get(key) ?? { completed: 0, xp: 0 };
    rawPoints.push({
      dateKey: key,
      shortDay: dayNames[dt.getDay()],
      dateLabel: `${monthNames[dt.getMonth()]} ${dt.getDate()}`,
      completed: stat.completed,
      xp: stat.xp,
      isToday: key === todayKey,
    });
  }

  const maxXp = Math.max(100, ...rawPoints.map((p) => p.xp));

  return rawPoints.map((p) => {
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (p.completed > 0 || p.xp > 0) {
      const ratio = p.xp / maxXp;
      if (ratio >= 0.75 || p.completed >= 5) intensity = 4;
      else if (ratio >= 0.45 || p.completed >= 3) intensity = 3;
      else if (ratio >= 0.2 || p.completed >= 2) intensity = 2;
      else intensity = 1;
    }
    return { ...p, intensity };
  });
}
