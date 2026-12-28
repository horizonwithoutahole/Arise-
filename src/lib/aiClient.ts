import {
  DailyTask,
  getLocalDateKey,
  Goal,
  HunterProfile,
  MonthlyEvaluationAIOutput,
  MonthlyEvaluationStats,
  TaskDifficulty,
  WeeklyEvaluationAIOutput,
  WeeklyEvaluationStats,
} from './systemEngine';
import { formatAIMemorySummary } from './aiMemory';
import {
  ClarifyQuestion,
  GoalFactAssumption,
  GroundedSourceLink,
  PlanProvenance,
} from './goalPlannerUtils';

export type ClientAITask =
  | 'breakdown'
  | 'evaluation'
  | 'weekly_evaluation'
  | 'monthly_evaluation'
  | 'briefing'
  | 'penalty'
  | 'penalty_task';
export type ClientAIProvider = 'gemini' | 'groq';

export interface CompactAIQuest {
  title: string;
  difficulty: TaskDifficulty;
  status: 'done' | 'missed' | 'pending';
}

export interface CompactAIContext {
  goalTitle: string;
  deadline: string;
  dailyMinutes: number;
  todayQuests: CompactAIQuest[];
  streak: number;
  recentLogs: string[];
  category?: string;
  targetDays?: number;
  completionRatePct?: number;
  missedPenaltyCount?: number;
  missedTodayCount?: number;
  missedRanks?: TaskDifficulty[];
  weeklyStats?: WeeklyEvaluationStats;
  monthlyStats?: MonthlyEvaluationStats;
  lastMonthStats?: MonthlyEvaluationStats | null;
}

export interface LastAIProviderRecord {
  provider: ClientAIProvider;
  model: string;
  answeredAt: string;
}

export interface AIQuotaSnapshot {
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
  lookupsUsed?: number;
  lookupsRemaining?: number;
  dailyLookupLimit?: number;
}

export interface GoalClarifyResultPayload {
  questions: ClarifyQuestion[] | null;
  fallbackQuestionsUsed: boolean;
  diagnostic?: string;
  provider?: ClientAIProvider;
  model?: string;
  cached?: boolean;
  fallbackUsed?: boolean;
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
  lookupsUsed?: number;
  lookupsRemaining?: number;
  dailyLookupLimit?: number;
}

export interface GoalLookupResultPayload {
  shouldLookup: boolean;
  status: 'verified' | 'estimated' | 'unavailable' | 'skipped' | 'lookup_cap_reached';
  reason?: string;
  diagnostic?: string;
  sources?: GroundedSourceLink[];
  outline_items?: string[];
  fact: (GoalFactAssumption & { found?: boolean }) | null;
  provider?: ClientAIProvider;
  model?: string;
  cached?: boolean;
  fallbackUsed?: boolean;
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
  lookupsUsed?: number;
  lookupsRemaining?: number;
  dailyLookupLimit?: number;
}

export interface BreakdownQuestOutput {
  title: string;
  daily_actions?: string[];
  minutes: number;
  rank: 'E' | 'D' | 'C' | 'B' | 'A';
  dayOffset: number;
}

export interface BossMilestoneOutput {
  title: string;
  minutes: number;
  rank: 'S';
  dayOffset: number;
}

export interface BreakdownAssumptionsOutput {
  item_name: string;
  unit_name: string;
  total_units: number;
  typical_minutes_per_unit: number;
}

export interface BreakdownResultPayload {
  quests: BreakdownQuestOutput[];
  boss_milestone: BossMilestoneOutput;
  systemNotice: string;
  assumptions?: BreakdownAssumptionsOutput | null;
  resolvedFact?: GoalFactAssumption | null;
  planProvenance?: PlanProvenance;
  provider: ClientAIProvider;
  model: string;
  cached: boolean;
  fallbackUsed?: boolean;
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
  lookupsUsed?: number;
  lookupsRemaining?: number;
  dailyLookupLimit?: number;
  regeneratesRemaining: number;
}

export interface EvaluationResultPayload {
  verdict: string;
  weakest_point: string;
  difficulty_change: -1 | 0 | 1;
  appliedShiftedCount?: number;
  alreadyAppliedToday?: boolean;
}

export interface BriefingResultPayload {
  message: string;
  focusQuestTitle: string | null;
}

export interface PenaltyTaskResultPayload {
  task: string;
  minutes: number;
}

export type WeeklyEvaluationResultPayload = WeeklyEvaluationAIOutput;
export type MonthlyEvaluationResultPayload = MonthlyEvaluationAIOutput;

export interface SystemAIResponseEnvelope<T> {
  data: T;
  provider: ClientAIProvider;
  model: string;
  cached: boolean;
  fallbackUsed?: boolean;
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
}

const CLIENT_ID_KEY = 'arise_ai_client_id_v1';
const LAST_PROVIDER_KEY = 'arise_last_ai_provider_v1';
const GOAL_REGEN_KEY = 'arise_goal_regen_v1';
const MISSED_TODAY_KEY = 'arise_missed_today_v1';
const EOD_DIFF_APPLIED_KEY = 'arise_eod_diff_applied_v1';

export function getAIClientId(uid?: string | null): string {
  if (uid && /^[a-zA-Z0-9_-]{6,64}$/.test(uid)) {
    return uid;
  }
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const generated = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return 'guest_local';
  }
}

export function loadLastAIProvider(): LastAIProviderRecord | null {
  try {
    const raw = localStorage.getItem(LAST_PROVIDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastAIProviderRecord;
    if (
      (parsed?.provider === 'gemini' || parsed?.provider === 'groq') &&
      typeof parsed.model === 'string'
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage issues
  }
  return null;
}

export function saveLastAIProvider(record: LastAIProviderRecord): void {
  try {
    localStorage.setItem(LAST_PROVIDER_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage issues
  }
}

export function formatAIProviderLabel(record: LastAIProviderRecord | null): string {
  if (!record) return 'No AI calls yet';
  const providerName = record.provider === 'gemini' ? 'Gemini' : 'Groq';
  return `${providerName} (${record.model})`;
}

export function getGoalRegenRemaining(goalTitle: string): number {
  const clean = goalTitle.trim().toLowerCase().slice(0, 80);
  if (!clean) return 1;
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(GOAL_REGEN_KEY);
    if (!raw) return 1;
    const map = JSON.parse(raw) as Record<string, number>;
    const used = map[`${today}:${clean}`] ?? 0;
    return Math.max(0, 1 - used);
  } catch {
    return 1;
  }
}

export function saveGoalRegenRemaining(goalTitle: string, remaining: number): void {
  const clean = goalTitle.trim().toLowerCase().slice(0, 80);
  if (!clean) return;
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(GOAL_REGEN_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const pruned: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (k.startsWith(`${today}:`)) {
        pruned[k] = v;
      }
    }
    pruned[`${today}:${clean}`] = Math.max(0, 1 - remaining);
    localStorage.setItem(GOAL_REGEN_KEY, JSON.stringify(pruned));
  } catch {
    // Ignore storage issues
  }
}

export function getTodayMissedCount(): number {
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(MISSED_TODAY_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    return parsed?.date === today && typeof parsed.count === 'number' ? parsed.count : 0;
  } catch {
    return 0;
  }
}

export function incrementTodayMissedCount(): number {
  const today = getLocalDateKey();
  const next = getTodayMissedCount() + 1;
  try {
    localStorage.setItem(MISSED_TODAY_KEY, JSON.stringify({ date: today, count: next }));
  } catch {
    // Ignore storage issues
  }
  return next;
}

export function resetTodayMissedCount(): void {
  try {
    localStorage.removeItem(MISSED_TODAY_KEY);
    localStorage.removeItem(EOD_DIFF_APPLIED_KEY);
    localStorage.removeItem(GOAL_REGEN_KEY);
  } catch {
    // Ignore
  }
}

export function hasAppliedEodDifficultyToday(): boolean {
  try {
    return localStorage.getItem(EOD_DIFF_APPLIED_KEY) === getLocalDateKey();
  } catch {
    return false;
  }
}

export function markEodDifficultyAppliedToday(): void {
  try {
    localStorage.setItem(EOD_DIFF_APPLIED_KEY, getLocalDateKey());
  } catch {
    // Ignore
  }
}

/**
 * Builds strictly compact context per System AI rules:
 * goal title, deadline, daily minutes, today's quests with done/missed/pending,
 * streak number, and last 3 days' logs trimmed to 200 chars each.
 */
export function buildCompactAIContext(params: {
  profile: HunterProfile;
  goals: Goal[];
  tasks: DailyTask[];
  overrideGoal?: { title: string; category?: Goal['category']; targetDays?: number; deadline?: string };
  dailyMinutes?: number;
}): CompactAIContext {
  const { profile, goals, tasks, overrideGoal, dailyMinutes = 30 } = params;
  const todayKey = getLocalDateKey();

  const primaryGoal = goals[0];
  const goalTitle = (overrideGoal?.title ?? primaryGoal?.title ?? 'None').trim().slice(0, 120);
  const targetDays = overrideGoal?.targetDays ?? primaryGoal?.targetDays ?? 14;
  const deadline = overrideGoal?.deadline ?? `${targetDays} days`;

  const todayTasks = tasks.filter((t) => t.scheduledDate === todayKey && !t.isRecoveryQuest);
  const todayQuests: CompactAIQuest[] = todayTasks.slice(0, 20).map((t) => ({
    title: t.title.slice(0, 100),
    difficulty: t.difficulty,
    status: t.completed ? 'done' : 'pending',
  }));

  const overdueMissed = tasks
    .filter((t) => !t.completed && !t.isRecoveryQuest && t.scheduledDate < todayKey)
    .slice(0, 5)
    .map((t) => ({
      title: t.title.slice(0, 100),
      difficulty: t.difficulty,
      status: 'missed' as const,
    }));

  const combinedQuests = [...todayQuests, ...overdueMissed].slice(0, 20);
  const doneCount = todayTasks.filter((t) => t.completed).length;
  const completionRatePct =
    todayTasks.length > 0 ? Math.round((doneCount / todayTasks.length) * 100) : 0;

  const historyKeys = Object.keys(profile.dailyHistory || {}).sort().slice(-3);
  const recentLogs = historyKeys.map((day) => {
    const entry = profile.dailyHistory[day];
    const line = `${day}: ${entry.completed}/${entry.total} done, net ${entry.xpNet >= 0 ? '+' : ''}${entry.xpNet} XP`;
    return line.slice(0, 200);
  });
  const memoryLine = formatAIMemorySummary();
  if (memoryLine) {
    recentLogs.unshift(`User preferences: ${memoryLine}`.slice(0, 200));
  }

  return {
    goalTitle,
    deadline,
    dailyMinutes: Math.min(480, Math.max(5, Math.round(dailyMinutes))),
    todayQuests: combinedQuests,
    streak: profile.currentStreak,
    recentLogs,
    category: overrideGoal?.category ?? primaryGoal?.category,
    targetDays,
    completionRatePct,
    missedPenaltyCount: profile.penalty?.missedTasksCount ?? 0,
    missedTodayCount: getTodayMissedCount(),
    ...(profile.penalty?.missedRanks && profile.penalty.missedRanks.length > 0
      ? { missedRanks: profile.penalty.missedRanks.slice(0, 20) }
      : {}),
  };
}

export async function fetchAIStatus(uid?: string | null): Promise<{
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
  lookupsUsed?: number;
  lookupsRemaining?: number;
  dailyLookupLimit?: number;
  cooldownRemainingMs: number;
  lastProvider: LastAIProviderRecord | null;
}> {
  const res = await fetch('/api/ai/status', {
    headers: {
      'x-arise-client-id': getAIClientId(uid),
    },
  });
  if (!res.ok) {
    throw new Error('Unable to read AI status.');
  }
  const data = (await res.json()) as {
    quotaUsed: number;
    quotaRemaining: number;
    dailyLimit: number;
    lookupsUsed?: number;
    lookupsRemaining?: number;
    dailyLookupLimit?: number;
    cooldownRemainingMs: number;
    lastProvider: LastAIProviderRecord | null;
  };
  if (data.lastProvider) {
    saveLastAIProvider(data.lastProvider);
  }
  return data;
}

export async function callClientSystemAI<T>(params: {
  task: Exclude<ClientAITask, 'breakdown'>;
  context: CompactAIContext;
  uid?: string | null;
}): Promise<SystemAIResponseEnvelope<T>> {
  const res = await fetch('/api/ai/system', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      task: params.task,
      context: params.context,
    }),
  });

  const payload = (await res.json()) as SystemAIResponseEnvelope<T> & {
    error?: string;
    quotaExceeded?: boolean;
  };

  if (!res.ok || !payload.data) {
    throw new Error(payload.error || '[SYSTEM] Unable to complete AI request.');
  }

  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });

  return payload;
}

export async function callClientGoalClarify(params: {
  goalTitle: string;
  category: Goal['category'];
  targetDays: number;
  hasPastedOutline: boolean;
  pastedOutlineCount: number;
  uid?: string | null;
}): Promise<GoalClarifyResultPayload> {
  const res = await fetch('/api/goals/clarify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      goalTitle: params.goalTitle,
      category: params.category,
      targetDays: params.targetDays,
      hasPastedOutline: params.hasPastedOutline,
      pastedOutlineCount: params.pastedOutlineCount,
    }),
  });
  const payload = (await res.json()) as GoalClarifyResultPayload & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || '[SYSTEM] Unable to generate clarifying questions.');
  }
  return payload;
}

export async function callClientGoalLookup(params: {
  goalTitle: string;
  uid?: string | null;
}): Promise<GoalLookupResultPayload> {
  const res = await fetch('/api/goals/lookup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      goalTitle: params.goalTitle,
    }),
  });

  const payload = (await res.json()) as GoalLookupResultPayload & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || '[SYSTEM] Unable to look up goal facts.');
  }

  if (payload.provider && payload.model && payload.status === 'verified') {
    saveLastAIProvider({
      provider: payload.provider,
      model: payload.model,
      answeredAt: new Date().toISOString(),
    });
  }

  return payload;
}

export async function callClientGoalBreakdown(params: {
  goalTitle: string;
  category: Goal['category'];
  targetDays: number;
  deadline: string;
  dailyMinutes: number;
  isRegenerate: boolean;
  context: CompactAIContext;
  goalFact?: GoalFactAssumption | null;
  needsEstimateAssumptions?: boolean;
  clarificationAnswers?: Record<string, string>;
  outlineItems?: string[];
  planProvenance?: PlanProvenance;
  alreadyCompleted?: number;
  studyDaysPerWeek?: number;
  rotaContext?: string;
  uid?: string | null;
}): Promise<BreakdownResultPayload> {
  const res = await fetch('/api/goals/breakdown', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      goalTitle: params.goalTitle,
      category: params.category,
      targetDays: params.targetDays,
      deadline: params.deadline,
      dailyMinutes: params.dailyMinutes,
      isRegenerate: params.isRegenerate,
      todayQuests: params.context.todayQuests,
      streak: params.context.streak,
      recentLogs: params.context.recentLogs,
      ...(params.goalFact ? { goalFact: params.goalFact } : {}),
      ...(typeof params.needsEstimateAssumptions === 'boolean'
        ? { needsEstimateAssumptions: params.needsEstimateAssumptions }
        : {}),
      ...(params.clarificationAnswers ? { clarificationAnswers: params.clarificationAnswers } : {}),
      ...(params.outlineItems && params.outlineItems.length > 0
        ? { outlineItems: params.outlineItems }
        : {}),
      ...(params.planProvenance ? { planProvenance: params.planProvenance } : {}),
      ...(typeof params.alreadyCompleted === 'number'
        ? { alreadyCompleted: params.alreadyCompleted }
        : {}),
      ...(typeof params.studyDaysPerWeek === 'number'
        ? { studyDaysPerWeek: params.studyDaysPerWeek }
        : {}),
      ...(params.rotaContext ? { rotaContext: params.rotaContext } : {}),
    }),
  });

  const payload = (await res.json()) as BreakdownResultPayload & {
    error?: string;
  };

  if (!res.ok || !payload.quests || !payload.boss_milestone) {
    throw new Error(payload.error || '[SYSTEM] Unable to generate goal breakdown.');
  }

  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });
  saveGoalRegenRemaining(params.goalTitle, payload.regeneratesRemaining ?? 1);

  return payload;
}

export interface SmartCaptureQuestDraft {
  title: string;
  dateKey: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A';
  minutes: number;
  category: 'Study' | 'Work' | 'Fitness' | 'Health' | 'Skill' | 'Habit' | 'Other';
  goalTitle?: string;
}

export interface SmartCaptureHabitDraft {
  title: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A';
  cadence: 'daily' | 'weekdays' | 'weekends';
  category: 'Study' | 'Work' | 'Fitness' | 'Health' | 'Skill' | 'Habit' | 'Other';
}

export interface SmartCaptureShiftDraft {
  dateKey: string;
  shiftType: 'normal_work' | 'call_24h' | 'night' | 'post_call' | 'day_off';
  label: string;
}

export interface SmartCaptureGoalDraft {
  title: string;
  category: 'Study' | 'Work' | 'Fitness' | 'Health' | 'Skill' | 'Other';
  targetDays: number;
  dailyMinutes: number;
}

export interface SmartCapturePartnerTaskDraft {
  title: string;
  dateKey: string;
  minutes: number;
  difficulty: 'E' | 'D' | 'C' | 'B';
}

export interface SmartCapturePayload {
  summary: string;
  quests: SmartCaptureQuestDraft[];
  habits: SmartCaptureHabitDraft[];
  shifts: SmartCaptureShiftDraft[];
  goals: SmartCaptureGoalDraft[];
  partnerTasks: SmartCapturePartnerTaskDraft[];
}

export interface LightenDayDeferral {
  taskId: string;
  newDateKey: string;
  reason: string;
}

export interface LightenDayShrink {
  taskId: string;
  newTitle: string;
  newDifficulty: 'E' | 'D' | 'C';
  reason: string;
}

export interface LightenDayPayload {
  headline: string;
  keepIds: string[];
  deferrals: LightenDayDeferral[];
  shrinks: LightenDayShrink[];
}

export async function requestSmartCapture(params: {
  text: string;
  todayKey: string;
  goals: string[];
  hasPartner: boolean;
  partnerName?: string;
  uid?: string | null;
}): Promise<SystemAIResponseEnvelope<SmartCapturePayload>> {
  const res = await fetch('/api/ai/capture', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      text: params.text,
      todayKey: params.todayKey,
      goals: params.goals,
      hasPartner: params.hasPartner,
      partnerName: params.partnerName,
    }),
  });
  const payload = (await res.json()) as SystemAIResponseEnvelope<SmartCapturePayload> & {
    error?: string;
  };
  if (!res.ok || !payload.data) {
    throw new Error(payload.error || '[SYSTEM] Unable to parse that command right now.');
  }
  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });
  return payload;
}

export async function requestLightenDay(params: {
  todayKey: string;
  energyLevel: 'post_call' | 'exhausted' | 'packed';
  todayShiftLabel: string;
  pendingTasks: Array<{
    id: string;
    title: string;
    difficulty: string;
    category: string;
    isGoalTask: boolean;
    isHabit: boolean;
  }>;
  upcomingDays: Array<{
    dateKey: string;
    dayLabel: string;
    shiftLabel: string;
    freeMinutes: number;
    existingTaskCount: number;
  }>;
  uid?: string | null;
}): Promise<SystemAIResponseEnvelope<LightenDayPayload>> {
  const res = await fetch('/api/ai/lighten-day', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      todayKey: params.todayKey,
      energyLevel: params.energyLevel,
      todayShiftLabel: params.todayShiftLabel,
      pendingTasks: params.pendingTasks,
      upcomingDays: params.upcomingDays,
    }),
  });
  const payload = (await res.json()) as SystemAIResponseEnvelope<LightenDayPayload> & {
    error?: string;
  };
  if (!res.ok || !payload.data) {
    throw new Error(payload.error || '[SYSTEM] Unable to rebalance today right now.');
  }
  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });
  return payload;
}

// ============================================================================
// Deep AI Co-Pilot, Daily Plan, Calendar Auto-Scheduler, Coach & Voice Client
// ============================================================================

export type CoPilotActionType =
  | 'create_task'
  | 'move_task'
  | 'shrink_task'
  | 'split_task'
  | 'delete_task'
  | 'create_habit'
  | 'update_habit'
  | 'paint_shift'
  | 'create_goal'
  | 'create_partner_task';

export interface CoPilotProposedAction {
  type: CoPilotActionType;
  label: string;
  reason?: string;
  taskId?: string;
  habitId?: string;
  title?: string;
  dateKey?: string;
  difficulty?: 'E' | 'D' | 'C' | 'B' | 'A';
  minutes?: number;
  category?: 'Study' | 'Fitness' | 'Work' | 'Health' | 'Personal' | 'Other';
  goalTitle?: string;
  cadence?: 'daily' | 'weekdays' | 'weekends';
  shiftPolicy?: 'always' | 'skip_call_24h' | 'light_on_post_call';
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'anytime';
  paused?: boolean;
  shiftType?: 'normal_work' | 'call_24h' | 'night' | 'post_call' | 'day_off';
  targetDays?: number;
  timeSlotLabel?: string;
  splitParts?: Array<{ title: string; dateKey: string; difficulty: 'E' | 'D' | 'C' }>;
}

export interface CoPilotPayload {
  reply: string;
  actions: CoPilotProposedAction[];
  followUpSuggestions: string[];
}

export interface DailyPlanBlock {
  taskId: string;
  period: 'morning' | 'afternoon' | 'evening';
  timeSlotLabel: string;
  reason: string;
}

export interface DailyPlanDeferral {
  taskId: string;
  newDateKey: string;
  reason: string;
}

export interface DailyPlanPayload {
  summary: string;
  blocks: DailyPlanBlock[];
  deferrals: DailyPlanDeferral[];
}

export interface AutoScheduleMove {
  taskId: string;
  fromDate: string;
  toDate: string;
  timeSlotLabel: string;
  reason: string;
}

export interface AutoSchedulePayload {
  summary: string;
  moves: AutoScheduleMove[];
}

export interface CoachInsightItem {
  id: string;
  title: string;
  observation: string;
  recommendation: string;
  fixAction?: CoPilotProposedAction;
}

export interface CoachInsightsPayload {
  insights: CoachInsightItem[];
}

export async function requestCoPilot(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  activeTab: string;
  todayKey: string;
  todayShiftLabel: string;
  todayFreeMinutes: number;
  tasks: Array<{
    id: string;
    title: string;
    scheduledDate: string;
    difficulty: string;
    minutes?: number;
    completed: boolean;
    isHabit: boolean;
    goalTitle?: string;
    timeSlotLabel?: string;
  }>;
  habits: Array<{
    id: string;
    title: string;
    difficulty: string;
    scheduleLabel: string;
    shiftPolicy: string;
    timeOfDay?: string;
    paused: boolean;
    completed7d: number;
  }>;
  goals: Array<{
    id: string;
    title: string;
    category: string;
    progressPct: number;
    paused: boolean;
  }>;
  upcomingDays: Array<{
    dateKey: string;
    dayLabel: string;
    shiftLabel: string;
    freeMinutes: number;
    existingTaskCount: number;
  }>;
  hasPartner: boolean;
  partnerName?: string;
  uid?: string | null;
}): Promise<SystemAIResponseEnvelope<CoPilotPayload>> {
  const res = await fetch('/api/ai/copilot', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      message: params.message,
      history: params.history,
      activeTab: params.activeTab,
      todayKey: params.todayKey,
      todayShiftLabel: params.todayShiftLabel,
      todayFreeMinutes: params.todayFreeMinutes,
      tasks: params.tasks,
      habits: params.habits,
      goals: params.goals,
      upcomingDays: params.upcomingDays,
      hasPartner: params.hasPartner,
      partnerName: params.partnerName,
    }),
  });
  const payload = (await res.json()) as SystemAIResponseEnvelope<CoPilotPayload> & {
    error?: string;
  };
  if (!res.ok || !payload.data) {
    throw new Error(payload.error || 'Co-Pilot could not answer right now.');
  }
  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });
  return payload;
}

export async function requestDailyPlan(params: {
  todayKey: string;
  todayShiftLabel: string;
  todayFreeMinutes: number;
  sleepStart: string;
  sleepEnd: string;
  pendingTasks: Array<{
    id: string;
    title: string;
    difficulty: string;
    minutes: number;
    isHabit: boolean;
    timeOfDay?: string;
    goalTitle?: string;
  }>;
  upcomingDays: Array<{
    dateKey: string;
    dayLabel: string;
    shiftLabel: string;
    freeMinutes: number;
    existingTaskCount: number;
  }>;
  uid?: string | null;
}): Promise<SystemAIResponseEnvelope<DailyPlanPayload>> {
  const res = await fetch('/api/ai/daily-plan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      todayKey: params.todayKey,
      todayShiftLabel: params.todayShiftLabel,
      todayFreeMinutes: params.todayFreeMinutes,
      sleepStart: params.sleepStart,
      sleepEnd: params.sleepEnd,
      pendingTasks: params.pendingTasks,
      upcomingDays: params.upcomingDays,
    }),
  });
  const payload = (await res.json()) as SystemAIResponseEnvelope<DailyPlanPayload> & {
    error?: string;
  };
  if (!res.ok || !payload.data) {
    throw new Error(payload.error || 'Unable to build your daily plan right now.');
  }
  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });
  return payload;
}

export async function requestAutoSchedule(params: {
  todayKey: string;
  tasks: Array<{
    id: string;
    title: string;
    scheduledDate: string;
    difficulty: string;
    minutes: number;
    pinned: boolean;
    isHabit: boolean;
    goalTitle?: string;
  }>;
  upcomingDays: Array<{
    dateKey: string;
    dayLabel: string;
    shiftLabel: string;
    freeMinutes: number;
    existingTaskCount: number;
  }>;
  uid?: string | null;
}): Promise<SystemAIResponseEnvelope<AutoSchedulePayload>> {
  const res = await fetch('/api/ai/auto-schedule', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      todayKey: params.todayKey,
      tasks: params.tasks,
      upcomingDays: params.upcomingDays,
    }),
  });
  const payload = (await res.json()) as SystemAIResponseEnvelope<AutoSchedulePayload> & {
    error?: string;
  };
  if (!res.ok || !payload.data) {
    throw new Error(payload.error || 'Unable to auto-schedule your calendar right now.');
  }
  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });
  return payload;
}

export async function requestCoachInsights(params: {
  todayKey: string;
  completionRate14d: number;
  streak: number;
  missedCount14d: number;
  habits: Array<{
    id: string;
    title: string;
    difficulty: string;
    shiftPolicy: string;
    timeOfDay?: string;
    completed7d: number;
    missed7d: number;
    paused: boolean;
  }>;
  overdueTasks: Array<{
    id: string;
    title: string;
    scheduledDate: string;
    difficulty: string;
  }>;
  upcomingCallDays: string[];
  uid?: string | null;
}): Promise<SystemAIResponseEnvelope<CoachInsightsPayload>> {
  const res = await fetch('/api/ai/coach-insights', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      todayKey: params.todayKey,
      completionRate14d: params.completionRate14d,
      streak: params.streak,
      missedCount14d: params.missedCount14d,
      habits: params.habits,
      overdueTasks: params.overdueTasks,
      upcomingCallDays: params.upcomingCallDays,
    }),
  });
  const payload = (await res.json()) as SystemAIResponseEnvelope<CoachInsightsPayload> & {
    error?: string;
  };
  if (!res.ok || !payload.data) {
    throw new Error(payload.error || 'Unable to generate coaching insights right now.');
  }
  saveLastAIProvider({
    provider: payload.provider,
    model: payload.model,
    answeredAt: new Date().toISOString(),
  });
  return payload;
}

export async function transcribeVoiceAudio(params: {
  audioBase64: string;
  mimeType: string;
  uid?: string | null;
}): Promise<{ transcript: string; model: string }> {
  const res = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-arise-client-id': getAIClientId(params.uid),
    },
    body: JSON.stringify({
      audioBase64: params.audioBase64,
      mimeType: params.mimeType,
    }),
  });
  const payload = (await res.json()) as { transcript?: string; model?: string; error?: string };
  if (!res.ok || !payload.transcript) {
    throw new Error(payload.error || 'Could not transcribe voice recording.');
  }
  return { transcript: payload.transcript, model: payload.model || 'gemini-3.5-transcribe' };
}

