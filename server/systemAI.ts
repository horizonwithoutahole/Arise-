import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

export type SystemAITask =
  | 'clarify'
  | 'lookup'
  | 'breakdown'
  | 'evaluation'
  | 'weekly_evaluation'
  | 'monthly_evaluation'
  | 'briefing'
  | 'penalty'
  | 'penalty_task'
  | 'capture'
  | 'lighten_day'
  | 'copilot'
  | 'daily_plan'
  | 'auto_schedule'
  | 'coach_insights';
export type AIProviderName = 'gemini' | 'groq';

export interface CompactQuestItem {
  title: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
  status: 'done' | 'missed' | 'pending';
}

export interface CompactWeeklyStats {
  weekKey?: string;
  completionRatePct: number;
  bestStreak: number;
  weakestCategory: string;
}

export interface CompactMonthlyStats {
  monthKey: string;
  monthLabel: string;
  xpGained: number;
  xpLost: number;
  questsByRank: Record<'E' | 'D' | 'C' | 'B' | 'A' | 'S', { completed: number; missed: number }>;
  weeklyCompletionRates: Array<{
    weekLabel: string;
    completed: number;
    total: number;
    ratePct: number;
  }>;
  bestStreak: number;
  penaltyDimensionsEntered: number;
  goalsCompleted: number;
  goalsStalled: number;
  levelChange: {
    startLevel: number;
    endLevel: number;
    delta: number;
    startRank: string;
    endRank: string;
  };
}

export type PlanProvenance = 'user_outline' | 'search_verified' | 'unit_only';

export interface GroundedSourceLink {
  title: string;
  url: string;
}

export interface ClarifyQuestionOutput {
  id: string;
  question: string;
  options: string[];
  defaultOption: string;
  kind?: 'progress' | 'level' | 'schedule' | 'scope' | 'focus';
}

export interface ClarifyAIResponse {
  questions: ClarifyQuestionOutput[];
}

export interface GoalFactContext {
  item_name: string;
  unit_name: string;
  total_units: number;
  typical_minutes_per_unit: number;
  already_completed?: number;
  study_days_per_week?: number;
  source?: string;
  sourceUrl?: string;
  sources?: GroundedSourceLink[];
  outline_items?: string[];
  confidence?: 'high' | 'medium' | 'low';
  status: 'verified' | 'user_outline' | 'estimated' | 'user_provided';
  unitsPerDayAtBudget?: number;
  unitsPerDayForDeadline?: number;
  estimatedDaysAtBudget?: number;
}

export interface CompactSystemContext {
  goalTitle: string;
  deadline: string;
  dailyMinutes: number;
  todayQuests: CompactQuestItem[];
  streak: number;
  recentLogs: string[];
  category?: string;
  targetDays?: number;
  completionRatePct?: number;
  missedPenaltyCount?: number;
  missedTodayCount?: number;
  missedRanks?: Array<'E' | 'D' | 'C' | 'B' | 'A' | 'S'>;
  weeklyStats?: CompactWeeklyStats;
  monthlyStats?: CompactMonthlyStats;
  lastMonthStats?: CompactMonthlyStats | null;
  goalFact?: GoalFactContext;
  needsEstimateAssumptions?: boolean;
  clarificationAnswers?: Record<string, string>;
  outlineItems?: string[];
  planProvenance?: PlanProvenance;
  alreadyCompleted?: number;
  studyDaysPerWeek?: number;
  hasPastedOutline?: boolean;
  pastedOutlineCount?: number;
  rotaContext?: string;
}

export interface SystemAISchema<T> {
  name: string;
  jsonSchema: Record<string, unknown>;
  jsonHint: string;
  validate: (raw: unknown) => T | null;
}

export interface CallSystemAIParams<T> {
  task: SystemAITask;
  system?: string;
  context: CompactSystemContext;
  schema: SystemAISchema<T>;
  maxTokens?: number;
  userKey?: string;
  bypassCache?: boolean;
  isRegenerate?: boolean;
}

export interface ProviderRecord {
  provider: AIProviderName;
  model: string;
  answeredAt: string;
}

export interface CallSystemAIResult<T> {
  data: T;
  provider: AIProviderName;
  model: string;
  cached: boolean;
  fallbackUsed: boolean;
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
  regeneratesRemaining?: number;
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

export interface BreakdownAIResponse {
  systemNotice: string;
  quests: BreakdownQuestOutput[];
  boss_milestone: BossMilestoneOutput;
  assumptions?: BreakdownAssumptionsOutput;
}

export interface GoalLookupAIResponse {
  status: 'verified' | 'estimated' | 'unavailable' | 'skipped' | 'lookup_cap_reached';
  found: boolean;
  item_name: string;
  unit_name: string;
  total_units: number;
  typical_minutes_per_unit: number;
  source: string;
  sourceUrl?: string;
  sources: GroundedSourceLink[];
  outline_items: string[];
  confidence: 'high' | 'medium' | 'low';
  reason?: string;
  diagnostic?: string;
}

export interface EvaluationAIResponse {
  verdict: string;
  weakest_point: string;
  difficulty_change: -1 | 0 | 1;
}

export interface BriefingAIResponse {
  message: string;
  focusQuestTitle: string | null;
}

export interface PenaltyTaskAIResponse {
  task: string;
  minutes: number;
}

export interface WeeklyEvaluationAIResponse {
  assessment: string;
  boss_quest: {
    title: string;
    rank: 'S';
  };
}

export interface MonthlyEvaluationAIResponse {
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

// Under 45 words: terse Solo Leveling System persona
export const SYSTEM_PERSONA_PROMPT =
  'You are the Solo Leveling System. Output valid JSON only. Start messages with "[SYSTEM] ". Cold, terse, scannable tone. No emojis, no praise, no filler. Be objective about numbers and missed facts only. Maximum 2 short sentences (under 30 words total).';

export const DAILY_AI_LIMIT = 40;
export const DAILY_LOOKUP_LIMIT = 8;
export const COOLDOWN_MS = 1_500;
const PAIRED_BREAKDOWN_WINDOW_MS = 5 * 60_000;
const PROVIDER_TIMEOUT_MS = 12_000;
const HELIUM_TIMEOUT_MS = 18_000;
const SEARCH_TIMEOUT_MS = 22_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const SMART_AI_CACHE_TTL_MS = 10 * 60 * 1000;
const LOOKUP_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 1000;
const MAX_LOOKUP_CACHE_ENTRIES = 1500;

const GEMINI_FLASH_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash';
const GEMINI_LITE_MODEL = process.env.GEMINI_LITE_MODEL?.trim() || 'gemini-3.5-flash-lite';

// Per-model circuit breaker so a rate-limited model (e.g. helium 20/day free cap) fails over in 0ms
const modelCooldownUntil = new Map<string, number>();

function isModelInCooldown(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function markModelCooldown(model: string, err: unknown): void {
  const { status, message, isTimeout } = extractErrorStatusAndMessage(err);
  const lower = message.toLowerCase();
  if (status === 429 || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    const isDailyCap = lower.includes('per day') || lower.includes('daily') || lower.includes('retry in ');
    const cooldownMs = isDailyCap ? 30 * 60_000 : 90_000;
    modelCooldownUntil.set(model, Date.now() + cooldownMs);
  } else if (status === 503 || isTimeout || lower.includes('overloaded')) {
    modelCooldownUntil.set(model, Date.now() + 45_000);
  }
}

// Reputable, peer-reviewed behavioral science frameworks (token-dense for fast inference)
const BEHAVIORAL_SCIENCE_PLAYBOOK = [
  'Evidence-based frameworks (apply practically, never preach):',
  '- Atomic Habits (Clear): 4 Laws (Obvious cue/time, Attractive identity, Easy Two-Minute Rule gateway, Satisfying small win), Habit Stacking ("After [anchor], do [tiny habit]"), Never Miss Twice.',
  '- Tiny Habits (Fogg): B=MAP. When tired/post-call, shrink the task to boost Ability and attach an existing Prompt instead of relying on willpower.',
  '- WOOP & Implementation Intentions (Gollwitzer/Oettingen): Specific time/place cue + If-Then fallback ("If 24h call/post-call, do 2m version or skip_call_24h").',
  '- Spaced Retrieval (Bjork/Roediger): Space active-recall study sessions across lighter days instead of cramming.',
].join('\n');

type GeminiModelTier = 'fast' | 'helium';

function resolveGeminiTierForTask(task: SystemAITask): {
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
} {
  if (task === 'breakdown') {
    return { model: GEMINI_FLASH_MODEL, thinkingLevel: 'low' };
  }
  if (
    task === 'auto_schedule' ||
    task === 'coach_insights' ||
    task === 'daily_plan' ||
    task === 'copilot'
  ) {
    // Minimal thinking on helium keeps planning sharp while cutting latency dramatically
    return { model: GEMINI_FLASH_MODEL, thinkingLevel: 'minimal' };
  }
  // Fast everyday tasks: capture, lighten_day, clarify, briefing, evaluation, penalty, weekly/monthly eval
  return { model: GEMINI_LITE_MODEL, thinkingLevel: 'minimal' };
}

function shouldElevateCoPilotToHelium(message: string): boolean {
  return /\b(habit|routine|streak|atomic|procrastinat|consisten|goal|plan\s+my\s+week|study\s+plan|exam|schedule\s+my|build\s+a|form\s+a|stick\s+to|coach|burnt?\s*out|burnout|motivation|discipline|focus)\b/i.test(
    message
  );
}
const GROQ_INSTANT_CANDIDATES = [
  'llama-3.1-8b-instant',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'openai/gpt-oss-20b',
  'llama3-8b-8192',
  'gemma2-9b-it',
];
const GROQ_BREAKDOWN_CANDIDATES = [
  'llama-3.3-70b-versatile',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'openai/gpt-oss-120b',
  'qwen/qwen3-32b',
  'llama3-70b-8192',
  'llama-3.1-8b-instant',
];
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS_ENDPOINT = 'https://api.groq.com/openai/v1/models';
const GROQ_MODELS_TTL_MS = 10 * 60 * 1000;

// Config-driven web search settings (never hardcode Groq search model inside request calls).
const GROQ_CONFIGURED_SEARCH_MODELS = [
  'groq/compound-mini',
  'groq/compound',
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
];

export function getSearchProviderConfig() {
  const configuredGroqModel = process.env.GROQ_SEARCH_MODEL?.trim() ?? '';
  const configuredGroqTool = process.env.GROQ_SEARCH_TOOL?.trim() || 'browser_search';
  const configuredGeminiModel = process.env.GEMINI_SEARCH_MODEL?.trim() || GEMINI_FLASH_MODEL;
  return {
    gemini: {
      model: configuredGeminiModel,
    },
    groq: {
      configuredModel: configuredGroqModel,
      toolType: configuredGroqTool,
      supportedSearchModels: configuredGroqModel
        ? [configuredGroqModel, ...GROQ_CONFIGURED_SEARCH_MODELS.filter((m) => m !== configuredGroqModel)]
        : [...GROQ_CONFIGURED_SEARCH_MODELS],
    },
  };
}

let cachedGroqModels: { ids: string[]; fetchedAt: number } | null = null;

const VALID_DIFFICULTIES = new Set(['E', 'D', 'C', 'B', 'A', 'S']);
const VALID_REGULAR_RANKS = new Set(['E', 'D', 'C', 'B', 'A']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface CacheEntry<T = unknown> {
  data: T;
  provider: AIProviderName;
  model: string;
  fallbackUsed?: boolean;
  createdAt: number;
}

interface LookupCacheEntry {
  data: GoalLookupAIResponse;
  provider: AIProviderName;
  model: string;
  fallbackUsed: boolean;
  createdAt: number;
}

interface UserQuotaState {
  dateKey: string;
  count: number;
  lookupCount: number;
  lastCallAt: number;
  lastLookupAt: number;
  lastLookupGoalKey: string;
  inFlight: boolean;
  lastProvider: ProviderRecord | null;
}

const responseCache = new Map<string, CacheEntry>();
const lookupCache = new Map<string, LookupCacheEntry>();
const userGoalLookups = new Set<string>();
const userRateLimits = new Map<string, UserQuotaState>();
const goalRegenCounts = new Map<string, number>();

export class SystemAIError extends Error {
  status: number;
  quotaExceeded: boolean;
  cooldownSeconds?: number;

  constructor(
    message: string,
    status = 500,
    opts?: { quotaExceeded?: boolean; cooldownSeconds?: number }
  ) {
    super(message);
    this.name = 'SystemAIError';
    this.status = status;
    this.quotaExceeded = Boolean(opts?.quotaExceeded);
    this.cooldownSeconds = opts?.cooldownSeconds;
  }
}

export function getMaxTokensForTask(task: SystemAITask): number {
  if (task === 'breakdown') return 2200;
  if (task === 'lookup') return 2000;
  if (task === 'clarify') return 550;
  if (task === 'monthly_evaluation') return 360;
  if (task === 'evaluation' || task === 'weekly_evaluation') return 260;
  return 200;
}

function getTodayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function stripEmojis(text: string): string {
  return text.replace(/\p{Extended_Pictographic}/gu, '').replace(/\s{2,}/g, ' ').trim();
}

function enforceMaxWords(text: string, maxWords = 10): string {
  const words = stripEmojis(text).split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ');
}

function ensureSystemPrefix(text: string, maxSentences = 2, maxWords = 34): string {
  const cleaned = stripEmojis(text);
  const withPrefix = cleaned.startsWith('[SYSTEM]') ? cleaned : `[SYSTEM] ${cleaned}`;
  const parts = withPrefix.split(/(?<=[.!?])\s+/).filter(Boolean);
  let out = parts.length <= maxSentences ? withPrefix : parts.slice(0, maxSentences).join(' ');
  const words = out.split(/\s+/).filter(Boolean);
  if (words.length > maxWords) {
    out = `${words.slice(0, maxWords).join(' ').replace(/[,;:\-–—]+$/, '')}.`;
  }
  return out;
}

function enforceMaxSentences(text: string, maxSentences = 1): string {
  const cleaned = stripEmojis(text);
  const parts = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (parts.length <= maxSentences) return cleaned;
  return parts.slice(0, maxSentences).join(' ');
}

function sanitizeMonthlyStatsInput(raw: unknown): CompactMonthlyStats | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const monthKey = String(obj.monthKey ?? '').trim().slice(0, 7);
  if (!monthKey) return undefined;
  const monthLabel = String(obj.monthLabel ?? monthKey).trim().slice(0, 32);

  const rankObj = (obj.questsByRank && typeof obj.questsByRank === 'object'
    ? obj.questsByRank
    : {}) as Record<string, { completed?: unknown; missed?: unknown }>;
  const ranks: Array<'E' | 'D' | 'C' | 'B' | 'A' | 'S'> = ['E', 'D', 'C', 'B', 'A', 'S'];
  const questsByRank = {} as CompactMonthlyStats['questsByRank'];
  for (const r of ranks) {
    const pair = rankObj[r];
    questsByRank[r] = {
      completed: Math.max(0, Math.round(Number(pair?.completed ?? 0) || 0)),
      missed: Math.max(0, Math.round(Number(pair?.missed ?? 0) || 0)),
    };
  }

  const weeklyCompletionRates = Array.isArray(obj.weeklyCompletionRates)
    ? obj.weeklyCompletionRates.slice(0, 6).map((w) => {
        const item = (w ?? {}) as Record<string, unknown>;
        return {
          weekLabel: String(item.weekLabel ?? 'Week').trim().slice(0, 28),
          completed: Math.max(0, Math.round(Number(item.completed ?? 0) || 0)),
          total: Math.max(0, Math.round(Number(item.total ?? 0) || 0)),
          ratePct: Math.min(100, Math.max(0, Math.round(Number(item.ratePct ?? 0) || 0))),
        };
      })
    : [];

  const lc = (obj.levelChange && typeof obj.levelChange === 'object'
    ? obj.levelChange
    : {}) as Record<string, unknown>;
  const startLevel = Math.max(1, Math.round(Number(lc.startLevel ?? 1) || 1));
  const endLevel = Math.max(1, Math.round(Number(lc.endLevel ?? 1) || 1));

  return {
    monthKey,
    monthLabel,
    xpGained: Math.max(0, Math.round(Number(obj.xpGained ?? 0) || 0)),
    xpLost: Math.max(0, Math.round(Number(obj.xpLost ?? 0) || 0)),
    questsByRank,
    weeklyCompletionRates,
    bestStreak: Math.max(0, Math.round(Number(obj.bestStreak ?? 0) || 0)),
    penaltyDimensionsEntered: Math.max(0, Math.round(Number(obj.penaltyDimensionsEntered ?? 0) || 0)),
    goalsCompleted: Math.max(0, Math.round(Number(obj.goalsCompleted ?? 0) || 0)),
    goalsStalled: Math.max(0, Math.round(Number(obj.goalsStalled ?? 0) || 0)),
    levelChange: {
      startLevel,
      endLevel,
      delta: endLevel - startLevel,
      startRank: String(lc.startRank ?? 'E').slice(0, 4),
      endRank: String(lc.endRank ?? 'E').slice(0, 4),
    },
  };
}

export function compactSystemContext(input: Partial<CompactSystemContext>): CompactSystemContext {
  const goalTitle = String(input.goalTitle ?? 'None').trim().slice(0, 120) || 'None';
  const deadline = String(input.deadline ?? '14 days').trim().slice(0, 40) || '14 days';
  const rawMinutes = Number(input.dailyMinutes ?? 45);
  const dailyMinutes = Number.isFinite(rawMinutes)
    ? Math.min(480, Math.max(5, Math.round(rawMinutes)))
    : 45;
  const rawStreak = Number(input.streak ?? 0);
  const streak = Number.isFinite(rawStreak) ? Math.max(0, Math.round(rawStreak)) : 0;

  const todayQuests: CompactQuestItem[] = Array.isArray(input.todayQuests)
    ? input.todayQuests
        .slice(0, 20)
        .map((q) => {
          const status: CompactQuestItem['status'] =
            q?.status === 'done' || q?.status === 'missed' ? q.status : 'pending';
          const diff = VALID_DIFFICULTIES.has(String(q?.difficulty))
            ? (String(q?.difficulty) as CompactQuestItem['difficulty'])
            : 'D';
          return {
            title: String(q?.title ?? '').trim().slice(0, 100),
            difficulty: diff,
            status,
          };
        })
        .filter((q) => q.title.length > 0)
    : [];

  const recentLogs: string[] = Array.isArray(input.recentLogs)
    ? input.recentLogs
        .slice(-3)
        .map((entry) => String(entry ?? '').trim().slice(0, 200))
        .filter((entry) => entry.length > 0)
    : [];

  const compact: CompactSystemContext = {
    goalTitle,
    deadline,
    dailyMinutes,
    todayQuests,
    streak,
    recentLogs,
  };

  if (typeof input.category === 'string' && input.category.trim()) {
    compact.category = input.category.trim().slice(0, 32);
  }
  if (typeof input.targetDays === 'number' && Number.isFinite(input.targetDays)) {
    compact.targetDays = Math.min(365, Math.max(1, Math.round(input.targetDays)));
  }
  if (typeof input.completionRatePct === 'number' && Number.isFinite(input.completionRatePct)) {
    compact.completionRatePct = Math.min(100, Math.max(0, Math.round(input.completionRatePct)));
  }
  if (typeof input.missedPenaltyCount === 'number' && Number.isFinite(input.missedPenaltyCount)) {
    compact.missedPenaltyCount = Math.max(0, Math.round(input.missedPenaltyCount));
  }
  if (typeof input.missedTodayCount === 'number' && Number.isFinite(input.missedTodayCount)) {
    compact.missedTodayCount = Math.max(0, Math.round(input.missedTodayCount));
  }
  if (Array.isArray(input.missedRanks) && input.missedRanks.length > 0) {
    const cleanRanks = input.missedRanks
      .slice(0, 20)
      .map((r) => String(r).toUpperCase())
      .filter((r): r is 'E' | 'D' | 'C' | 'B' | 'A' | 'S' => VALID_DIFFICULTIES.has(r));
    if (cleanRanks.length > 0) {
      compact.missedRanks = cleanRanks;
    }
  }

  if (input.weeklyStats && typeof input.weeklyStats === 'object') {
    const ws = input.weeklyStats;
    compact.weeklyStats = {
      ...(typeof ws.weekKey === 'string' && ws.weekKey.trim()
        ? { weekKey: ws.weekKey.trim().slice(0, 12) }
        : {}),
      completionRatePct: Math.min(100, Math.max(0, Math.round(Number(ws.completionRatePct ?? 0) || 0))),
      bestStreak: Math.max(0, Math.round(Number(ws.bestStreak ?? 0) || 0)),
      weakestCategory: String(ws.weakestCategory ?? 'Skill').trim().slice(0, 32) || 'Skill',
    };
  }

  if (input.goalFact && typeof input.goalFact === 'object') {
    const gf = input.goalFact;
    const totalUnits = Number(gf.total_units);
    const minsPerUnit = Number(gf.typical_minutes_per_unit);
    if (
      typeof gf.item_name === 'string' &&
      gf.item_name.trim() &&
      typeof gf.unit_name === 'string' &&
      gf.unit_name.trim() &&
      Number.isFinite(totalUnits) &&
      totalUnits > 0 &&
      Number.isFinite(minsPerUnit) &&
      minsPerUnit > 0
    ) {
      const targetDays = compact.targetDays ?? 14;
      const totalMinutesNeeded = Math.round(totalUnits * minsPerUnit);
      const unitsPerDayAtBudget = Math.max(
        0.1,
        Number((compact.dailyMinutes / Math.max(0.1, minsPerUnit)).toFixed(1))
      );
      const unitsPerDayForDeadline = Math.max(
        0.1,
        Number((totalUnits / Math.max(1, targetDays)).toFixed(1))
      );
      const estimatedDaysAtBudget = Math.max(
        1,
        Math.ceil(totalMinutesNeeded / Math.max(5, compact.dailyMinutes))
      );
      compact.goalFact = {
        item_name: stripEmojis(gf.item_name).slice(0, 100),
        unit_name: stripEmojis(gf.unit_name).toLowerCase().slice(0, 32),
        total_units: Math.round(totalUnits * 10) / 10,
        typical_minutes_per_unit: Math.round(minsPerUnit * 10) / 10,
        ...(typeof gf.source === 'string' && gf.source.trim()
          ? { source: stripEmojis(gf.source).slice(0, 140) }
          : {}),
        ...(typeof gf.sourceUrl === 'string' && gf.sourceUrl.trim()
          ? { sourceUrl: gf.sourceUrl.trim().slice(0, 260) }
          : {}),
        ...(gf.confidence === 'high' || gf.confidence === 'medium' || gf.confidence === 'low'
          ? { confidence: gf.confidence }
          : {}),
        status:
          gf.status === 'verified' || gf.status === 'user_provided' || gf.status === 'user_outline'
            ? gf.status
            : 'estimated',
        ...(Array.isArray(gf.outline_items) && gf.outline_items.length > 0
          ? {
              outline_items: gf.outline_items
                .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                .map((s) => stripEmojis(s).slice(0, 120))
                .slice(0, 120),
            }
          : {}),
        ...(Array.isArray(gf.sources) && gf.sources.length > 0
          ? {
              sources: gf.sources
                .filter((s) => s && typeof s.url === 'string' && s.url.trim().length > 0)
                .map((s) => ({
                  title: stripEmojis(String(s.title ?? s.url)).slice(0, 120),
                  url: s.url.trim().slice(0, 320),
                }))
                .slice(0, 8),
            }
          : {}),
        ...(typeof gf.already_completed === 'number' && Number.isFinite(gf.already_completed)
          ? { already_completed: Math.max(0, Math.round(gf.already_completed * 100) / 100) }
          : {}),
        ...(typeof gf.study_days_per_week === 'number' && Number.isFinite(gf.study_days_per_week)
          ? { study_days_per_week: Math.min(7, Math.max(1, Math.round(gf.study_days_per_week))) }
          : {}),
        unitsPerDayAtBudget,
        unitsPerDayForDeadline,
        estimatedDaysAtBudget,
      };
    }
  }

  if (typeof input.needsEstimateAssumptions === 'boolean') {
    compact.needsEstimateAssumptions = input.needsEstimateAssumptions;
  }

  if (input.clarificationAnswers && typeof input.clarificationAnswers === 'object') {
    const cleanAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(input.clarificationAnswers).slice(0, 8)) {
      if (typeof k === 'string' && typeof v === 'string' && v.trim()) {
        cleanAnswers[stripEmojis(k).slice(0, 48)] = stripEmojis(v).slice(0, 120);
      }
    }
    if (Object.keys(cleanAnswers).length > 0) {
      compact.clarificationAnswers = cleanAnswers;
    }
  }

  if (Array.isArray(input.outlineItems) && input.outlineItems.length > 0) {
    const cleanOutline = input.outlineItems
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => stripEmojis(item).slice(0, 120))
      .slice(0, 120);
    if (cleanOutline.length > 0) {
      compact.outlineItems = cleanOutline;
    }
  }

  if (
    input.planProvenance === 'user_outline' ||
    input.planProvenance === 'search_verified' ||
    input.planProvenance === 'unit_only'
  ) {
    compact.planProvenance = input.planProvenance;
  }

  if (typeof input.alreadyCompleted === 'number' && Number.isFinite(input.alreadyCompleted)) {
    compact.alreadyCompleted = Math.max(0, Math.round(input.alreadyCompleted * 100) / 100);
  }

  if (typeof input.studyDaysPerWeek === 'number' && Number.isFinite(input.studyDaysPerWeek)) {
    compact.studyDaysPerWeek = Math.min(7, Math.max(1, Math.round(input.studyDaysPerWeek)));
  }

  if (typeof input.hasPastedOutline === 'boolean') {
    compact.hasPastedOutline = input.hasPastedOutline;
  }
  if (typeof input.pastedOutlineCount === 'number' && Number.isFinite(input.pastedOutlineCount)) {
    compact.pastedOutlineCount = Math.max(0, Math.min(500, Math.round(input.pastedOutlineCount)));
  }
  if (typeof input.rotaContext === 'string' && input.rotaContext.trim()) {
    compact.rotaContext = stripEmojis(input.rotaContext).slice(0, 600);
  }

  return compact;
}

export function normalizeGoalLookupKey(goalTitle: string): string {
  return goalTitle.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 120);
}

const QUANTITY_WITH_UNIT_REGEX =
  /\b\d+(?:\.\d+)?\s*(?:pages?|pgs?|pp|chapters?|ch|lectures?|videos?|episodes?|ep|modules?|lessons?|units?|questions?|qs|problems?|items?|cards?|hours?|hrs?|h|minutes?|mins?|m|miles?|mi|km|k|meters?|steps?|reps?|sets?|pushups?|pullups?|squats?|words?|books?|papers?|tests?|practice\s+tests?|dollars?)\b/i;

const DURATION_PHRASE_REGEX =
  /\b(?:in|for|over|within)\s+\d+(?:\.\d+)?\s*(?:days?|weeks?|wks?|months?|mos?|years?|yrs?)\b/gi;

const VERB_NUMBER_REGEX =
  /\b(?:read|solve|do|complete|finish|watch|study|learn|write|run|walk|bike|swim|lift|save|earn|meditate|practice|review|memorize)\s+\d+(?:\.\d+)?\b/i;

const STANDALONE_NUMBER_REGEX =
  /(?<!\b(?:step|level|part|series|phase|tier|grade|version|ver|edition|unit|chapter|module|n|b|c)\s)\b\d+(?:\.\d+)?\b/i;

const KNOWN_ITEM_REGEX =
  /\b(?:coursera|udemy|edx|khan\s+academy|mit\s+ocw|cs50|odin\s+project|freecodecamp|leetcode|neetcode|blind\s+75|grind\s+75|uworld|amboss|anki|kaplan|princeton\s+review|barbri|themis|becker|aws|gcp|azure|comptia|cissp|pmp|cfa|cpa|mcat|lsat|gmat|gre|sat|act|usmle|nclex|bar\s+exam|toefl|ielts|jlpt|hsk|dele|delf|couch\s+to\s+5k|c25k|p90x|stronglifts|starting\s+strength|duolingo|genki|minna\s+no\s+nihongo|atomic\s+habits|deep\s+work|cracking\s+the\s+coding\s+interview|pragmatic\s+programmer|clean\s+code|designing\s+data[- ]intensive\s+applications|ddia|sicp|clrs)\b/i;

const ITEM_TYPE_KEYWORD_REGEX =
  /\b(?:book|textbook|novel|course|bootcamp|curriculum|syllabus|certificate|certification|exam|qbank|question\s+bank|workbook|program|guide|manual|specialization|playlist|prep)\b/i;

const GENERIC_PHRASE_REGEX =
  /^(?:get\s+fit|get\s+in\s+shape|stay\s+fit|lose\s+weight|gain\s+weight|build\s+muscle|eat\s+health(?:y|ier)|drink\s+(?:more\s+)?water|sleep\s+(?:better|more|earlier)|wake\s+up\s+early|be\s+(?:more\s+)?productive|save\s+money|spend\s+less|reduce\s+screen\s+time|meditate(?:\s+daily)?|journal(?:\s+daily)?|work\s+out(?:\s+daily)?|exercise(?:\s+daily)?|stretch(?:\s+daily)?|clean\s+my\s+room|declutter|build\s+discipline|improve\s+posture|learn\s+(?:to\s+)?(?:code|coding|programming|guitar|piano|spanish|french|japanese|german|korean|cooking)|read\s+(?:more|daily|every\s+day|books?)|study\s+(?:more|hard|harder|daily)|practice\s+(?:daily|more|guitar|piano|coding|math)|take\s+a\s+course|read\s+a\s+book)$/i;

const ITEM_ACTION_PREFIX_REGEX =
  /^(?:read|finish|complete|pass|ace|study(?:\s+for)?|prep(?:\s+for)?|prepare\s+for|work\s+through|watch|take|master|clear)\s+(.+)$/i;

function stripDurationPhrases(text: string): string {
  return text.replace(DURATION_PHRASE_REGEX, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function shouldRunGoalFactLookup(goalTitle: string): {
  shouldLookup: boolean;
  reason: string;
} {
  const rawTrimmed = goalTitle.trim();
  const trimmed = stripDurationPhrases(rawTrimmed) || rawTrimmed;
  if (!trimmed || trimmed.length < 3) {
    return { shouldLookup: false, reason: 'empty_or_too_short' };
  }

  // 0. Named question bank structure should always run lookup even when a number is in the title (e.g., "4000 UWorld Step 2 CK questions", "Blind 75")
  if (
    /\b(?:uworld|amboss|kaplan|usmle[- ]?rx|truelearn|combank|comquest|mksap|passmed(?:icine)?|pastest|quesmed|leetcode|neetcode|blind\s*75|grind\s*75|magoosh|adaptibar|barbri|themis|becker|blueprint|7sage|lsat\s*demon|question\s+bank|qbank|q-bank)\b/i.test(
      rawTrimmed
    )
  ) {
    return { shouldLookup: true, reason: 'named_question_bank_structure' };
  }

  // 1. User typed a quantity or number -> skip lookup
  if (
    QUANTITY_WITH_UNIT_REGEX.test(trimmed) ||
    VERB_NUMBER_REGEX.test(trimmed) ||
    STANDALONE_NUMBER_REGEX.test(trimmed)
  ) {
    return { shouldLookup: false, reason: 'user_typed_quantity' };
  }

  // 2. Clearly generic goal -> skip lookup
  if (GENERIC_PHRASE_REGEX.test(trimmed)) {
    return { shouldLookup: false, reason: 'generic_goal' };
  }

  // 3. Specific real-world item signals
  if (KNOWN_ITEM_REGEX.test(trimmed)) {
    return { shouldLookup: true, reason: 'known_real_world_item' };
  }

  // Check if item-type keyword with a non-generic modifier (more than just "take a course")
  if (ITEM_TYPE_KEYWORD_REGEX.test(trimmed)) {
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    if (tokens.length >= 3) {
      return { shouldLookup: true, reason: 'specific_item_keyword' };
    }
  }

  // Check quoted title or proper-noun phrase (e.g., "Read Atomic Habits", "Finish Clean Code")
  if (/["'“”].{2,}["'“”]/.test(trimmed)) {
    return { shouldLookup: true, reason: 'quoted_item_title' };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const nonFirstProperWords = words.slice(1).filter((w) => /^[A-Z][a-zA-Z0-9'-]{1,}$/.test(w));
  if (nonFirstProperWords.length >= 1) {
    return { shouldLookup: true, reason: 'proper_noun_item' };
  }

  // Lowercase action prefix with multi-word specific subject (e.g., "read atomic habits", "pass aws saa")
  const prefixMatch = trimmed.match(ITEM_ACTION_PREFIX_REGEX);
  if (prefixMatch && prefixMatch[1]) {
    const rest = prefixMatch[1].trim();
    const restWords = rest.split(/\s+/).filter(Boolean);
    const genericSubjects = new Set([
      'more',
      'daily',
      'better',
      'hard',
      'harder',
      'books',
      'book',
      'a book',
      'a course',
      'coding',
      'programming',
      'fitness',
      'spanish',
      'french',
      'guitar',
      'piano',
      'math',
      'english',
      'habits',
      'work',
      'school',
      'exams',
    ]);
    if (restWords.length >= 2 && !genericSubjects.has(rest.toLowerCase())) {
      return { shouldLookup: true, reason: 'named_subject_after_action' };
    }
  }

  return { shouldLookup: false, reason: 'generic_goal' };
}

export function computeEodDifficultyChange(context: CompactSystemContext): -1 | 0 | 1 {
  const todayPendingOrMissed = context.todayQuests.filter(
    (q) => q.status === 'missed' || q.status === 'pending'
  ).length;
  const totalMissed = (context.missedTodayCount ?? 0) + todayPendingOrMissed;
  const doneCount = context.todayQuests.filter((q) => q.status === 'done').length;

  if (totalMissed >= 2) {
    return -1;
  }
  if (doneCount > 0 && todayPendingOrMissed === 0 && (context.missedTodayCount ?? 0) === 0) {
    return 1;
  }
  return 0;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

const AI_PROMPT_VERSION = 'v4';

function buildCacheKey(task: SystemAITask, context: CompactSystemContext): string {
  return crypto
    .createHash('sha256')
    .update(`${AI_PROMPT_VERSION}:${task}:${stableStringify(context)}`)
    .digest('hex');
}

function getOrResetUserQuota(userKey: string): UserQuotaState {
  const today = getTodayUtcKey();
  const existing = userRateLimits.get(userKey);
  if (existing && existing.dateKey === today) {
    return existing;
  }
  const fresh: UserQuotaState = {
    dateKey: today,
    count: 0,
    lookupCount: 0,
    lastCallAt: 0,
    lastLookupAt: 0,
    lastLookupGoalKey: '',
    inFlight: false,
    lastProvider: existing?.lastProvider ?? null,
  };
  userRateLimits.set(userKey, fresh);
  return fresh;
}

export function getAIStatusForUser(userKey: string): {
  quotaUsed: number;
  quotaRemaining: number;
  dailyLimit: number;
  lookupsUsed: number;
  lookupsRemaining: number;
  dailyLookupLimit: number;
  cooldownMs: number;
  cooldownRemainingMs: number;
  lastProvider: ProviderRecord | null;
} {
  const state = getOrResetUserQuota(userKey);
  const elapsed = Date.now() - state.lastCallAt;
  const cooldownRemainingMs = state.lastCallAt > 0 && elapsed < COOLDOWN_MS ? COOLDOWN_MS - elapsed : 0;
  return {
    quotaUsed: state.count,
    quotaRemaining: Math.max(0, DAILY_AI_LIMIT - state.count),
    dailyLimit: DAILY_AI_LIMIT,
    lookupsUsed: state.lookupCount,
    lookupsRemaining: Math.max(0, DAILY_LOOKUP_LIMIT - state.lookupCount),
    dailyLookupLimit: DAILY_LOOKUP_LIMIT,
    cooldownMs: COOLDOWN_MS,
    cooldownRemainingMs,
    lastProvider: state.lastProvider,
  };
}

function pruneCacheIfNeeded() {
  const now = Date.now();
  for (const [k, entry] of responseCache.entries()) {
    if (now - entry.createdAt >= CACHE_TTL_MS) {
      responseCache.delete(k);
    }
  }
  while (responseCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (!oldestKey) break;
    responseCache.delete(oldestKey);
  }
  for (const [k, entry] of lookupCache.entries()) {
    if (now - entry.createdAt >= LOOKUP_CACHE_TTL_MS) {
      lookupCache.delete(k);
    }
  }
  while (lookupCache.size > MAX_LOOKUP_CACHE_ENTRIES) {
    const oldestKey = lookupCache.keys().next().value;
    if (!oldestKey) break;
    lookupCache.delete(oldestKey);
  }
}

function extractErrorStatusAndMessage(error: unknown): {
  status: number;
  message: string;
  isTimeout: boolean;
} {
  const errObj = error as { status?: number; name?: string; code?: string; message?: string };
  const raw = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  let status = typeof errObj?.status === 'number' ? errObj.status : 500;
  let message = raw;

  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string };
    };
    if (parsed?.error) {
      if (typeof parsed.error.code === 'number') status = parsed.error.code;
      if (parsed.error.message) message = parsed.error.message;
    }
  } catch {
    // Plain string message
  }

  const lower = message.toLowerCase();
  const isTimeout =
    errObj?.name === 'AbortError' ||
    lower.includes('aborted') ||
    lower.includes('timeout') ||
    lower.includes('timed out');

  return { status, message, isTimeout };
}

function isRetryableError(error: unknown): boolean {
  const { status, message, isTimeout } = extractErrorStatusAndMessage(error);
  // Never retry timeouts or 429 rate-limits: fail fast and let fallback models answer immediately
  if (isTimeout || status === 429 || status === 504) return false;
  const lower = message.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('resource_exhausted')) return false;
  return (
    status === 500 ||
    status === 502 ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  );
}

function shouldFallbackToGroq(error: unknown): boolean {
  const { status, message, isTimeout } = extractErrorStatusAndMessage(error);
  const lower = message.toLowerCase();
  return (
    isTimeout ||
    status === 429 ||
    (status >= 500 && status <= 599) ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed') ||
    lower.includes('empty response from gemini')
  );
}

function classifyGeminiDiagnostic(error: unknown): string {
  const { status, message, isTimeout } = extractErrorStatusAndMessage(error);
  const lower = message.toLowerCase();
  if (isTimeout) return 'timeout';
  if (status === 403 || lower.includes('permission_denied')) return 'permission_denied';
  if (lower.includes('api_key_invalid') || (status === 400 && lower.includes('api key'))) {
    return 'api_key_invalid';
  }
  if (status === 404 || lower.includes('not_found')) return 'model_not_found';
  if (status === 429 || lower.includes('resource_exhausted')) return 'rate_limited';
  if (status >= 500) return 'upstream_unavailable';
  return message.slice(0, 120) || `error_${status}`;
}

function formatActionableGeminiError(error: unknown): SystemAIError {
  const { status, message, isTimeout } = extractErrorStatusAndMessage(error);
  const lower = message.toLowerCase();
  if (isTimeout) {
    return new SystemAIError('[SYSTEM] AI request timed out. Please retry.', 504);
  }
  if (status === 403 || lower.includes('permission_denied')) {
    return new SystemAIError(
      '[SYSTEM] Gemini API key was denied access. Check your key in Settings > Secrets.',
      403
    );
  }
  if (lower.includes('api_key_invalid') || (status === 400 && lower.includes('api key'))) {
    return new SystemAIError(
      '[SYSTEM] Gemini API key is invalid or missing. Check your key in Settings > Secrets.',
      400
    );
  }
  if (status === 404 || lower.includes('not_found')) {
    return new SystemAIError(
      `[SYSTEM] Configured Gemini model (${GEMINI_FLASH_MODEL}) was not found.`,
      404
    );
  }
  if (status === 429 || lower.includes('resource_exhausted')) {
    return new SystemAIError(
      '[SYSTEM] AI quota or rate limit hit. Wait a moment or check Settings > Secrets.',
      429
    );
  }
  return new SystemAIError(
    message ? `[SYSTEM] ${message.slice(0, 180)}` : '[SYSTEM] Unable to reach AI provider.',
    status >= 400 && status < 600 ? status : 502
  );
}

function logAIDiagnostic(entry: {
  provider: AIProviderName;
  model: string;
  task: string;
  status: number | string;
  durationMs: number;
  reason?: string;
}): void {
  const suffix = entry.reason ? ` reason=${entry.reason}` : '';
  console.warn(
    `[SystemAI] provider=${entry.provider} model=${entry.model} task=${entry.task} status=${entry.status} duration=${entry.durationMs}ms${suffix}`
  );
}

function parseJsonFromText(rawText: string): unknown {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = withoutThink.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const clean = fenced ? fenced[1].trim() : withoutThink;
  const tryParse = (candidate: string): unknown => {
    try {
      return JSON.parse(candidate);
    } catch {
      const repaired = candidate.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(repaired);
    }
  };
  try {
    return tryParse(clean);
  } catch {
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return tryParse(clean.slice(start, end + 1));
    }
    throw new Error('Invalid JSON response.');
  }
}

async function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const seconds = Math.max(1, Math.round(timeoutMs / 1000));
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await Promise.race([
      fn(controller.signal),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener(
          'abort',
          () => reject(new SystemAIError(`Provider request timed out after ${seconds}s.`, 504)),
          { once: true }
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function withTransientRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 1,
  baseDelayMs = 700
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt >= maxRetries || !isRetryableError(err)) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** attempt + jitter));
    }
  }
  throw lastErr;
}

class SearchUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SearchUnavailableError';
  }
}

function hasUsableGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function hasUsableGroqKey(): boolean {
  const key = process.env.GROQ_API_KEY?.trim() ?? '';
  return Boolean(key && key !== 'MY_GROQ_API_KEY');
}

function extractUrlCitations(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): GroundedSourceLink[] {
  const seen = new Set<string>();
  const sources: GroundedSourceLink[] = [];
  for (const step of interaction.steps ?? []) {
    if (step?.type !== 'model_output') continue;
    for (const block of step.content ?? []) {
      if (block?.type !== 'text') continue;
      for (const ann of block.annotations ?? []) {
        if (ann?.type === 'url_citation' && typeof ann.url === 'string' && ann.url.trim()) {
          const url = ann.url.trim().slice(0, 320);
          if (seen.has(url)) continue;
          seen.add(url);
          const title = stripEmojis(typeof ann.title === 'string' && ann.title.trim() ? ann.title : url).slice(
            0,
            120
          );
          sources.push({ title, url });
          if (sources.length >= 8) return sources;
        }
      }
    }
  }
  return sources;
}

async function invokeGemini<T>(params: {
  task: SystemAITask;
  system: string;
  userPrompt: string;
  schema: SystemAISchema<T>;
  model?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  useStrictSchema?: boolean;
}): Promise<{ text: string; model: string }> {
  if (!hasUsableGeminiKey()) {
    throw new SystemAIError(
      '[SYSTEM] GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets.',
      503
    );
  }

  const defaultRoute = resolveGeminiTierForTask(params.task);
  let targetModel = params.model || defaultRoute.model;
  let targetThinking = params.thinkingLevel ?? defaultRoute.thinkingLevel;

  // Instant 0ms circuit-breaker bypass when primary model (e.g. helium) hit its free daily cap
  if (targetModel === GEMINI_FLASH_MODEL && isModelInCooldown(GEMINI_FLASH_MODEL)) {
    targetModel = GEMINI_LITE_MODEL;
    targetThinking = 'minimal';
  }

  const useStrictSchema = Boolean(params.useStrictSchema);
  const systemInstruction = useStrictSchema
    ? params.system
    : `${params.system}\nOutput ONLY a compact valid JSON object matching: ${params.schema.jsonHint}`;

  const callSingleModel = async (
    modelName: string,
    thinking: 'minimal' | 'low' | 'medium' | 'high'
  ): Promise<{ text: string; model: string }> => {
    const timeoutMs = modelName === GEMINI_FLASH_MODEL ? HELIUM_TIMEOUT_MS : PROVIDER_TIMEOUT_MS;
    const text = await withTransientRetry(
      () =>
        withTimeout(async (signal) => {
          const interaction = await ai.interactions.create(
            {
              model: modelName,
              input: params.userPrompt,
              system_instruction: systemInstruction,
              store: false,
              generation_config: {
                thinking_level: thinking,
              },
              response_format: useStrictSchema
                ? {
                    type: 'text',
                    mime_type: 'application/json',
                    schema: params.schema.jsonSchema,
                  }
                : {
                    type: 'text',
                    mime_type: 'application/json',
                  },
            },
            {
              // Disable SDK's 32s internal 429 retry loop so failover happens in ~150ms
              retries: { strategy: 'none' },
              timeout_ms: timeoutMs,
              signal,
            }
          );
          const out = (interaction.output_text ?? '').trim();
          if (!out) {
            throw new SystemAIError(
              `Empty response from Gemini (status=${interaction.status ?? 'unknown'}).`,
              502
            );
          }
          return out;
        }, timeoutMs),
      1,
      250
    );
    return { text, model: modelName };
  };

  const startedAt = Date.now();
  try {
    return await callSingleModel(targetModel, targetThinking);
  } catch (err) {
    const { status, isTimeout } = extractErrorStatusAndMessage(err);
    markModelCooldown(targetModel, err);
    logAIDiagnostic({
      provider: 'gemini',
      model: targetModel,
      task: params.task,
      status,
      durationMs: Date.now() - startedAt,
      reason: classifyGeminiDiagnostic(err),
    });

    // Bidirectional free-tier Gemini failover:
    // 1) If helium hits 429/timeout/503/404, immediately drop to flash-lite (~1s) instead of stalling
    const isFailoverStatus =
      isTimeout || status === 429 || status === 503 || status === 504 || status === 404 || status === 400;
    if (targetModel === GEMINI_FLASH_MODEL && targetModel !== GEMINI_LITE_MODEL && isFailoverStatus) {
      return await callSingleModel(GEMINI_LITE_MODEL, 'minimal');
    }
    // 2) If flash-lite fails and helium is not in cooldown, try helium with minimal thinking
    if (
      targetModel !== GEMINI_FLASH_MODEL &&
      !isModelInCooldown(GEMINI_FLASH_MODEL) &&
      (status === 404 || status === 400 || status === 503 || status === 429)
    ) {
      return await callSingleModel(GEMINI_FLASH_MODEL, 'minimal');
    }
    throw err;
  }
}

async function invokeGeminiLookup(params: {
  system: string;
  userPrompt: string;
}): Promise<{
  text: string;
  model: string;
  sources: GroundedSourceLink[];
  groundingSource?: string;
  groundingUrl?: string;
}> {
  if (!hasUsableGeminiKey()) {
    throw new SearchUnavailableError('GEMINI_API_KEY is not configured for search.');
  }

  const searchConfig = getSearchProviderConfig();
  let model = searchConfig.gemini.model;
  if (model === GEMINI_FLASH_MODEL && isModelInCooldown(GEMINI_FLASH_MODEL)) {
    model = GEMINI_LITE_MODEL;
  }

  const runLookup = async (targetModel: string) =>
    withTimeout(async (signal) => {
      // CRITICAL: Do NOT combine response_format JSON schema with google_search tool.
      const interaction = await ai.interactions.create(
        {
          model: targetModel,
          input: params.userPrompt,
          system_instruction: params.system,
          store: false,
          generation_config: {
            thinking_level: 'minimal',
          },
          tools: [{ type: 'google_search' }],
        },
        {
          retries: { strategy: 'none' },
          timeout_ms: SEARCH_TIMEOUT_MS,
          signal,
        }
      );
      const text = (interaction.output_text ?? '').trim();
      if (!text) {
        throw new SystemAIError(
          `Empty response from Gemini search (status=${interaction.status ?? 'unknown'}).`,
          502
        );
      }
      const sources = extractUrlCitations(
        interaction as {
          steps?: Array<{
            type?: string;
            content?: Array<{
              type?: string;
              annotations?: Array<{ type?: string; url?: string; title?: string }>;
            }>;
          }>;
        }
      );
      const first = sources[0];
      return {
        text,
        model: targetModel,
        sources,
        ...(first?.title ? { groundingSource: first.title } : {}),
        ...(first?.url ? { groundingUrl: first.url } : {}),
      };
    }, SEARCH_TIMEOUT_MS);

  const startedAt = Date.now();
  try {
    return await runLookup(model);
  } catch (err) {
    const { status, message, isTimeout } = extractErrorStatusAndMessage(err);
    markModelCooldown(model, err);
    logAIDiagnostic({
      provider: 'gemini',
      model,
      task: 'lookup',
      status,
      durationMs: Date.now() - startedAt,
      reason: classifyGeminiDiagnostic(err),
    });
    if (model !== GEMINI_LITE_MODEL && (isTimeout || status === 429 || status === 503 || status === 404)) {
      try {
        return await runLookup(GEMINI_LITE_MODEL);
      } catch (fallbackErr) {
        err = fallbackErr;
      }
    }
    const lower = message.toLowerCase();
    if (
      status === 400 &&
      (lower.includes('google_search') ||
        lower.includes('googlesearch') ||
        lower.includes('search tool') ||
        lower.includes('not supported') ||
        lower.includes('tool'))
    ) {
      throw new SearchUnavailableError(message);
    }
    throw err;
  }
}

function isChatTextGroqModel(id: string): boolean {
  const lower = id.toLowerCase();
  return (
    !lower.includes('whisper') &&
    !lower.includes('tts') &&
    !lower.includes('orpheus') &&
    !lower.includes('guard') &&
    !lower.includes('safeguard') &&
    !lower.includes('embed')
  );
}

async function getActiveGroqModels(apiKey: string): Promise<string[]> {
  if (cachedGroqModels && Date.now() - cachedGroqModels.fetchedAt < GROQ_MODELS_TTL_MS) {
    return cachedGroqModels.ids;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(GROQ_MODELS_ENDPOINT, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) return [];
    const payload = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> };
    const ids = (payload.data ?? [])
      .filter((m) => m && typeof m.id === 'string' && m.active !== false && isChatTextGroqModel(m.id))
      .map((m) => m.id as string);
    if (ids.length > 0) {
      cachedGroqModels = { ids, fetchedAt: Date.now() };
    }
    return ids;
  } catch {
    return [];
  }
}

async function resolveGroqModelCandidates(task: SystemAITask, apiKey: string): Promise<string[]> {
  const preferred = task === 'breakdown' ? GROQ_BREAKDOWN_CANDIDATES : GROQ_INSTANT_CANDIDATES;
  const active = await getActiveGroqModels(apiKey);
  if (active.length === 0) {
    return preferred;
  }
  const activeSet = new Set(active);
  const ordered = preferred.filter((m) => activeSet.has(m));
  for (const m of active) {
    if (!ordered.includes(m)) {
      ordered.push(m);
    }
  }
  return ordered.length > 0 ? ordered : preferred;
}

async function callGroqChatCompletion(params: {
  apiKey: string;
  model: string;
  system: string;
  userPrompt: string;
  jsonHint: string;
  maxTokens: number;
  useResponseFormat: boolean;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; errBody: string }> {
  return withTimeout(async (signal) => {
    const bodyObj: Record<string, unknown> = {
      model: params.model,
      messages: [
        {
          role: 'system',
          content: `${params.system}\nOutput ONLY a compact JSON object (no markdown, no extra commentary) matching: ${params.jsonHint}`,
        },
        {
          role: 'user',
          content: params.userPrompt,
        },
      ],
      temperature: 0.4,
      max_tokens: params.maxTokens,
    };
    if (params.useResponseFormat) {
      bodyObj.response_format = { type: 'json_object' };
    }
    if (params.model.includes('gpt-oss')) {
      bodyObj.reasoning_effort = 'low';
    } else if (params.model.includes('qwen3')) {
      bodyObj.reasoning_effort = 'none';
    }

    const res = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
      },
      signal,
      body: JSON.stringify(bodyObj),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return { ok: false as const, status: res.status, errBody };
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content?.trim() ?? '';
    if (!content) {
      return { ok: false as const, status: 502, errBody: 'Empty response from Groq.' };
    }
    return { ok: true as const, text: content };
  }, PROVIDER_TIMEOUT_MS);
}

async function invokeGroq<T>(params: {
  task: SystemAITask;
  system: string;
  userPrompt: string;
  schema: SystemAISchema<T>;
  maxTokens: number;
}): Promise<{ text: string; model: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GROQ_API_KEY') {
    throw new SystemAIError(
      '[SYSTEM] Primary AI is busy and GROQ_API_KEY is not configured in Secrets.',
      503
    );
  }

  const candidates = await resolveGroqModelCandidates(params.task, apiKey);
  let lastStatus = 502;
  let lastErrBody = '';

  for (const model of candidates) {
    let attempt = await callGroqChatCompletion({
      apiKey,
      model,
      system: params.system,
      userPrompt: params.userPrompt,
      jsonHint: params.schema.jsonHint,
      maxTokens: params.maxTokens,
      useResponseFormat: true,
    });

    const errLower = attempt.ok ? '' : attempt.errBody.toLowerCase();
    if (
      !attempt.ok &&
      attempt.status === 400 &&
      (errLower.includes('response_format') ||
        errLower.includes('json_validate_failed') ||
        errLower.includes('failed to validate json') ||
        errLower.includes('reasoning_effort'))
    ) {
      attempt = await callGroqChatCompletion({
        apiKey,
        model,
        system: params.system,
        userPrompt: params.userPrompt,
        jsonHint: params.schema.jsonHint,
        maxTokens: params.maxTokens,
        useResponseFormat: false,
      });
    }

    if (attempt.ok) {
      return { text: attempt.text, model };
    }

    lastStatus = attempt.status;
    lastErrBody = attempt.errBody;
    const lowerErr = attempt.errBody.toLowerCase();
    const isModelFallbackable =
      attempt.status === 404 ||
      attempt.status === 502 ||
      lowerErr.includes('model_not_found') ||
      lowerErr.includes('model_decommissioned') ||
      lowerErr.includes('does not exist') ||
      lowerErr.includes('json_validate_failed') ||
      lowerErr.includes('failed to validate json');

    if (isModelFallbackable) {
      if (attempt.status === 404 || lowerErr.includes('model_not_found')) {
        cachedGroqModels = null;
      }
      console.warn(`Groq model ${model} failed (${attempt.status}), trying next active model...`);
      continue;
    }

    throw new SystemAIError(
      `Groq provider error (${attempt.status}): ${attempt.errBody.slice(0, 160)}`,
      attempt.status >= 400 && attempt.status < 600 ? attempt.status : 502
    );
  }

  throw new SystemAIError(
    `Groq provider error (${lastStatus}): ${lastErrBody.slice(0, 160) || 'No available Groq model responded.'}`,
    lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502
  );
}

async function resolveGroqSearchModels(apiKey: string): Promise<string[]> {
  const groqSearchCfg = getSearchProviderConfig().groq;
  if (
    groqSearchCfg.configuredModel.toLowerCase() === 'none' ||
    groqSearchCfg.configuredModel.toLowerCase() === 'disabled'
  ) {
    return [];
  }

  const active = await getActiveGroqModels(apiKey);
  if (active.length === 0) {
    return groqSearchCfg.configuredModel ? [groqSearchCfg.configuredModel] : [];
  }
  const activeSet = new Set(active);
  const available = groqSearchCfg.supportedSearchModels.filter((m) => activeSet.has(m));
  if (groqSearchCfg.configuredModel && !available.includes(groqSearchCfg.configuredModel)) {
    // Allow explicit configured model attempt if user configured one explicitly
    return [groqSearchCfg.configuredModel, ...available];
  }
  return available;
}

async function invokeGroqLookup(params: {
  system: string;
  userPrompt: string;
  maxTokens: number;
}): Promise<{ text: string; model: string }> {
  if (!hasUsableGroqKey()) {
    throw new SearchUnavailableError('GROQ_API_KEY is not configured for search.');
  }
  const apiKey = process.env.GROQ_API_KEY!.trim();
  const groqSearchCfg = getSearchProviderConfig().groq;
  const searchCandidates = await resolveGroqSearchModels(apiKey);

  if (searchCandidates.length === 0) {
    throw new SearchUnavailableError('No search-capable Groq model is active.');
  }

  for (const model of searchCandidates) {
    const res = await withTimeout(async (signal) => {
      const bodyObj: Record<string, unknown> = {
        model,
        messages: [
          {
            role: 'system',
            content: params.system,
          },
          {
            role: 'user',
            content: params.userPrompt,
          },
        ],
        temperature: 0.2,
        max_tokens: params.maxTokens,
      };

      // CRITICAL: Do NOT set response_format on search-enabled calls.
      if (model.toLowerCase().includes('compound')) {
        bodyObj.compound_custom = { tools: { enabled_tools: ['web_search'] } };
      } else if (groqSearchCfg.toolType) {
        bodyObj.tools = [{ type: groqSearchCfg.toolType }];
        bodyObj.tool_choice = 'auto';
      }

      const response = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal,
        body: JSON.stringify(bodyObj),
      });
      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        return { ok: false as const, status: response.status, errBody };
      }
      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content?.trim() ?? '';
      if (!content) {
        return { ok: false as const, status: 502, errBody: 'Empty response from Groq search.' };
      }
      return { ok: true as const, text: content };
    }, SEARCH_TIMEOUT_MS);

    if (res.ok) {
      return { text: res.text, model };
    }

    const lowerErr = res.errBody.toLowerCase();
    const unavailableForModel =
      res.status === 404 ||
      res.status === 400 ||
      lowerErr.includes('model_not_found') ||
      lowerErr.includes('does not exist') ||
      lowerErr.includes('tool') ||
      lowerErr.includes('not supported');
    if (unavailableForModel) {
      if (res.status === 404) cachedGroqModels = null;
      continue;
    }
    throw new SystemAIError(`Groq search error (${res.status}): ${res.errBody.slice(0, 140)}`, res.status);
  }

  throw new SearchUnavailableError('Search is unavailable on configured Groq models.');
}

function buildUserPrompt(task: SystemAITask, context: CompactSystemContext): string {
  const compactJson = JSON.stringify(context);
  if (task === 'clarify') {
    const pastedNote = context.hasPastedOutline
      ? `The user ALREADY pasted an outline with ${context.pastedOutlineCount ?? 0} items. Do NOT ask them for a chapter list or table of contents.`
      : 'If the goal is a book, exam, or course with editions/tracks or chapters, you may ask about exact edition/scope or starting chapter.';
    return `Task: Generate 2 to 3 concise, high-impact clarifying questions for the goal "${context.goalTitle}" (category: ${context.category ?? 'Skill'}, horizon: ${context.targetDays ?? 14} days).
Return ONLY JSON: {"questions":[{"id":"snake_case_id","question":"Short question (max 10 words)","options":["Choice 1","Choice 2","Choice 3"],"defaultOption":"Choice 1","kind":"progress|level|schedule|scope|focus"}]}
Rules:
- Ask ONLY questions that materially change the daily plan (e.g., current progress/starting point, skill level, study days per week, review cadence, exact exam/edition scope).
- ${pastedNote}
- Each question must have 2 to 4 short tap-friendly options (max 4 words per option).
- Set "defaultOption" to an exact string from "options".
- Do NOT ask about daily minutes or deadline (already collected).
- No emojis, no markdown, no filler.`;
  }
  if (task === 'lookup') {
    return `Task: Use web search to look up verified real-world facts AND the real structural breakdown / Table of Contents / categories for the goal "${context.goalTitle}".
Return ONLY a single plain-text JSON object (no markdown commentary) with these exact keys:
{
  "found": true,
  "item_name": "exact book, course, exam, question bank, or program name",
  "unit_name": "pages | lectures | questions | hours | chapters | modules | lessons",
  "total_units": number,
  "typical_minutes_per_unit": number,
  "outline_items": ["Exact Official Category 1", "Exact Official Category 2"],
  "source": "one concise source title or domain",
  "confidence": "high | medium | low"
}
Rules:
- ONLY include factual data confirmed by web search. NEVER invent chapter titles, organ systems, categories, module names, or numbers.
- If the goal is a question bank / qbank (e.g., UWorld Step 2 CK, UWorld Step 1, AMBOSS, Kaplan, LeetCode, etc.): search specifically for the EXACT official System / Category filter dropdown labels used by that bank (up to 40 verbatim entries).
  - For medical qbanks: return the COMPLETE list of official Organ Systems / System filter labels verbatim (do NOT merge, abbreviate, or truncate them, and do NOT mix them with Shelf / Clerkship Subjects like Internal Medicine, Surgery, OB/GYN, Pediatrics, or Psychiatry unless that bank only categorizes by Subject).
  - For coding banks: return the official topic pattern labels (e.g., Arrays & Hashing, Two Pointers, Sliding Window, Graphs, Dynamic Programming).
- For books/courses/exams: list the REAL chapters, sections, modules, or exam domains in order.
- If web search does NOT show the real outline/categories clearly, return "outline_items": [] — do NOT guess titles!
- If web search cannot reliably confirm total_units or the item is ambiguous, set "found": false and "confidence": "low" (still include "outline_items" ONLY if the exact official categories were directly confirmed by web search).`;
  }
  if (task === 'breakdown') {
    const horizon = Math.min(365, Math.max(1, context.targetDays ?? 14));
    const maxStepOffset = Math.max(0, horizon - 1);
    const bossOffset = maxStepOffset;
    const unitLower = (context.goalFact?.unit_name ?? '').toLowerCase();
    const titleLower = context.goalTitle.toLowerCase();
    const provenance = context.planProvenance ?? (context.outlineItems?.length ? 'user_outline' : 'unit_only');
    const isQuestionBank =
      ['questions', 'question', 'problems', 'problem', 'cards', 'card', 'tests', 'test', 'practice tests'].includes(
        unitLower
      ) ||
      /\b(?:questions?|qbank|question\s+bank|uworld|amboss|kaplan|leetcode|neetcode|blind\s+75|grind\s+75|anki|flashcards?|practice\s+tests?|mock\s+exams?|mcqs?)\b/i.test(
        titleLower
      );
    const isReading =
      !isQuestionBank &&
      (['pages', 'page', 'chapters', 'chapter', 'books', 'book'].includes(unitLower) ||
        (/\b(?:read|book|textbook|novel)\b/i.test(titleLower) &&
          !/\b(?:exam|test|qbank|question|cert|certification)\b/i.test(titleLower)));

    const factBlock = context.goalFact
      ? `\nVerified / Given Scope Facts (DO NOT alter these numbers or do date/unit division; code handles all math):
- Item: ${context.goalFact.item_name}
- Total: ${context.goalFact.total_units} ${context.goalFact.unit_name} (already completed: ${context.alreadyCompleted ?? context.goalFact.already_completed ?? 0})
- Typical Pace: ${context.goalFact.typical_minutes_per_unit} min per unit
- Study Days per Week: ${context.studyDaysPerWeek ?? context.goalFact.study_days_per_week ?? 7}
- Provenance: ${provenance}`
      : context.needsEstimateAssumptions
        ? `\nLookup unavailable or unverified. Also include a conservative "assumptions" object: {"item_name":"short item name","unit_name":"pages|lectures|questions|hours|modules|sessions","total_units":positive integer,"typical_minutes_per_unit":positive number} so the user can edit every number.`
        : '';

    const answersBlock = context.clarificationAnswers
      ? `\nUser's Confirmed Preferences:\n${Object.entries(context.clarificationAnswers)
          .map(([k, v]) => `- ${k}: ${v}`)
          .join('\n')}`
      : '';

    const outlineBlock =
      context.outlineItems && context.outlineItems.length > 0
        ? `\nVerified Outline Items (${provenance === 'user_outline' ? 'USER-PROVIDED' : 'SEARCH-VERIFIED'} — USE ONLY THESE REAL TITLES/SYSTEMS IN THIS EXACT ORDER, DO NOT INVENT OTHERS):\n${context.outlineItems
            .slice(0, 60)
            .map((item, i) => `${i + 1}. ${item}`)
            .join('\n')}`
        : `\nANTI-CONFABULATION RULE (CRITICAL): No verified chapter/module/system outline is available (or user chose Randomized mode). Do NOT invent book chapter titles, organ systems, course module names, lecture names, or exam sub-topics. Keep phase titles and daily_actions strictly action/unit-based (e.g., "Random Timed Block & Flag Misses", "Direct Reading Session", "Core Practice Block", "Targeted Weak-Area Drill").`;

    const modeRules = isReading
      ? `Goal Type: BOOK / READING.
- Organize into 5 to 8 sequential reading phases.${context.outlineItems?.length ? ' Group the verified outline items above in exact order.' : ' Do NOT invent chapter names — use neutral labels like "Opening Section", "Early-Mid Section", "Core Reading Block", "Final Section".'}
- "daily_actions": 3 to 5 concise direct-reading actions (no summarizing days, journaling, quizzes, or self-tests).
- STRICTLY FORBIDDEN: Never include app setup, buying the book, schedules, journaling, quizzes, or self-tests.${context.goalFact ? ` Do NOT write page numbers or "Day X:" inside "title" or "daily_actions" — code automatically prepends exact daily ${context.goalFact.unit_name} ranges.` : ''}`
      : isQuestionBank
        ? `Goal Type: QUESTION BANK / PROBLEM SET.
- Divide into 5 to 8 progressive practice phases.${context.outlineItems?.length ? ' Follow the exact ordered systems/categories listed above — assign those real categories in order and do NOT invent others.' : ' The user chose randomized or no category list is provided: keep phases strictly unit/pacing focused (e.g., "Random Timed Block", "Timed Pacing Build", "Mixed Timed Sets", "Final Timed Sweep") and do NOT invent organ systems or exam sub-topics.'}
- "daily_actions": 3 to 4 focused solving & wrong-answer-review actions (e.g., "Timed block — solve & flag uncertain items", "Focused drill — review missed rationales", "Mixed timed set — build pacing").
- STRICTLY FORBIDDEN: Never include installing/downloading apps, creating accounts, buying subscriptions, organizing folders, or setting up trackers. Do NOT put question counts or "Day X:" inside "title" or "daily_actions" — code assigns exact daily slices (and multi-session splits if needed) AND weekly missed-question review days automatically.`
        : `Goal Type: EXECUTION / SKILL / COURSE.
- Divide into 5 to 8 concrete execution phases starting immediately on Day 1 with real work.${context.outlineItems?.length ? ' Group ONLY the verified outline items provided above.' : ' Do NOT invent specific branded course modules or fictional chapter names.'}
- "daily_actions": 3 to 5 distinct, essential actions inside each phase — only important steps.
- STRICTLY FORBIDDEN: Never include trivial admin/setup filler (installing apps, creating accounts, buying tools, organizing folders, planning schedules, or writing reflections).${context.goalFact ? ` Do NOT put ${context.goalFact.unit_name} numbers or "Day X:" inside "title" or "daily_actions" — code prepends exact daily slices automatically.` : ''}`;

    const rotaBlock = context.rotaContext
      ? `\nSaved Shift Rota Constraints (frame tasks cleanly into doing + review chunks and avoid monolithic un-splittable days; scheduling code will strictly enforce shifts, protected sleep, recovery, and overflow):\n- ${context.rotaContext}`
      : '';

    const scienceBlock = `\nBehavioral Science & Learning Design (apply subtly inside phases and daily_actions):
- Phase 1 Onboarding (Atomic Habits Two-Minute Rule & Tiny Habits B=MAP): Make early actions concrete, low-friction, and immediately startable to build Day 1-3 momentum without overwhelm.
- Study/Exam Goals (Roediger & Karpicke / Bjork): Favor active retrieval practice, timed self-testing, and spaced review of missed items over passive re-reading.
- Skill/Fitness Goals (Progressive Overload & Implementation Intentions): Escalate difficulty smoothly from E/D foundation blocks toward B/A mastery blocks so consistency compounds.`;

    return `Task: Break down "${context.goalTitle}" (deadline: ${context.deadline}, horizon: ${horizon} days, dailyMinutes: ${context.dailyMinutes}) into high-signal phases that code maps across all active days:${factBlock}${answersBlock}${outlineBlock}${rotaBlock}${scienceBlock}
${modeRules}
1) "quests": 5 to 8 ordered phases. Each phase has:
   - "title": concise phase name (MAX 6 words, no "Day X:" prefix).
   - "daily_actions": 3 to 4 essential, non-repetitive actions (MAX 8 words each).
   - "minutes": 15-60 integer matching dailyMinutes.
   - "rank": "E"|"D"|"C"|"B"|"A" matching XP tiers (E=15m/+25XP, D=15-30m/+50XP, C=30-45m/+100XP, B=45-60m/+200XP, A=60m/+350XP).
   - "dayOffset": 0 to ${maxStepOffset}.
2) "boss_milestone": 1 final boss quest at "rank":"S" (+600 XP), "title" (MAX 8 words), "minutes": 60, "dayOffset": ${bossOffset}.
3) "systemNotice": cold [SYSTEM] notice (1-2 short sentences, max 26 words).
Compact Context: ${compactJson}`;
  }
  if (task === 'evaluation') {
    const computedChange = computeEodDifficultyChange(context);
    return `Task: Issue an End-of-Day System Log as JSON: {"verdict":"[SYSTEM] ... (max 2 short sentences, under 28 words)","weakest_point":"max 8 words","difficulty_change":${computedChange}}.
Rules: Do all math from context; difficulty_change must be ${computedChange}. Cold, terse facts only. No emojis or praise.
Compact Context: ${compactJson}`;
  }
  if (task === 'weekly_evaluation') {
    const ws = context.weeklyStats ?? {
      completionRatePct: context.completionRatePct ?? 0,
      bestStreak: context.streak,
      weakestCategory: context.category ?? 'Skill',
    };
    const weeklyNumbersOnly = JSON.stringify({
      completionRatePct: ws.completionRatePct,
      bestStreak: ws.bestStreak,
      weakestCategory: ws.weakestCategory,
    });
    return `Task: Issue a Sunday Weekly Evaluation as JSON: {"assessment":"[SYSTEM] ... (max 2 short sentences, under 30 words)","boss_quest":{"title":"Max 8 words","rank":"S"}}.
Weekly Numbers Only: ${weeklyNumbersOnly}
Rules: Use only those numbers. Cold, terse [SYSTEM] assessment in 2 short sentences, plus 1 S-rank boss quest targeting the weakest category. No emojis or praise.`;
  }
  if (task === 'monthly_evaluation') {
    const statsPayload = JSON.stringify({
      thisMonth: context.monthlyStats ?? null,
      lastMonth: context.lastMonthStats ?? null,
    });
    return `Task: Issue a Monthly Status Window as JSON: {"assessment":"[SYSTEM] ... (max 3 short sentences, under 48 words)","strongest_area":"max 6 words","weakest_area":"max 6 words","trend":"up|flat|down","next_month_focus":"1 short sentence (max 14 words)","boss_quest":{"title":"Max 8 words","rank":"S"}}.
Monthly Stats Comparison: ${statsPayload}
Rules: Compare thisMonth vs lastMonth (if present). Cold, terse [SYSTEM] facts only, max 3 short sentences for assessment, 1 crisp sentence for next_month_focus, no emojis or praise.`;
  }
  if (task === 'penalty_task') {
    const ranks = context.missedRanks && context.missedRanks.length > 0 ? context.missedRanks : ['D', 'D', 'C'];
    const weights: Record<string, number> = { E: 1, D: 2, C: 3, B: 4, A: 5, S: 6 };
    const avg = ranks.reduce((sum, r) => sum + (weights[r] ?? 2), 0) / ranks.length;
    const minMinutes = avg <= 1.5 ? 10 : avg <= 2.5 ? 15 : avg <= 3.5 ? 20 : 25;
    const maxMinutes = Math.min(30, minMinutes + 5);
    return `Task: Generate ONE Penalty Dimension survival task as JSON: {"task":"...","minutes":N}.
Rules:
- Physical OR focus-based task ONLY (e.g., brisk walk, bodyweight sets, mobility, focused reading/study/writing).
- Scale effort and duration (${minMinutes}-${maxMinutes} minutes, strictly max 30) to missed ranks: ${ranks.join(', ')}.
- Concise action (max 10 words, no emojis).
- SAFETY: NEVER suggest skipping sleep or food, fasting, dehydration, extreme exertion, self-harm, or anything dangerous.
Compact Context: ${compactJson}`;
  }
  if (task === 'penalty') {
    return `Task: Issue a terse System penalty directive (1-2 short sentences, max 24 words) based on missed facts and point to one recovery action.
Compact Context: ${compactJson}`;
  }
  return `Task: Issue a crisp daily System briefing (1-2 short sentences, max 24 words) and pick one pending quest title from todayQuests to execute first.
Compact Context: ${compactJson}`;
}

function buildGoalRegenKey(userKey: string, goalTitle: string): string {
  return `${userKey}:${getTodayUtcKey()}:${goalTitle.trim().toLowerCase().slice(0, 80)}`;
}

function buildFallbackLookupResponse(
  goalTitle: string,
  status: GoalLookupAIResponse['status'],
  reason?: string,
  diagnostic?: string
): GoalLookupAIResponse {
  return {
    status,
    found: false,
    item_name: stripEmojis(goalTitle).slice(0, 100) || 'Goal Item',
    unit_name: 'units',
    total_units: 0,
    typical_minutes_per_unit: 0,
    source: '',
    sources: [],
    outline_items: [],
    confidence: 'low',
    ...(reason ? { reason } : {}),
    ...(diagnostic ? { diagnostic } : {}),
  };
}

function cleanOutlineItems(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const cleaned = stripEmojis(entry).replace(/^[\-\*•\s]+/, '').trim().slice(0, 120);
    if (cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(cleaned);
    if (items.length >= 60) break;
  }
  return items;
}

function parseAndValidateGoalLookup(
  rawText: string,
  goalTitle: string,
  groundingSource?: string,
  groundingUrl?: string,
  groundingSources: GroundedSourceLink[] = []
): GoalLookupAIResponse {
  let parsed: unknown;
  try {
    parsed = parseJsonFromText(rawText);
  } catch {
    return buildFallbackLookupResponse(goalTitle, 'estimated', 'invalid_json');
  }
  if (!parsed || typeof parsed !== 'object') {
    return buildFallbackLookupResponse(goalTitle, 'estimated', 'invalid_object');
  }

  const obj = parsed as {
    found?: unknown;
    item_name?: unknown;
    unit_name?: unknown;
    total_units?: unknown;
    typical_minutes_per_unit?: unknown;
    outline_items?: unknown;
    source?: unknown;
    confidence?: unknown;
  };

  const item_name =
    typeof obj.item_name === 'string' && obj.item_name.trim()
      ? stripEmojis(obj.item_name).slice(0, 100)
      : stripEmojis(goalTitle).slice(0, 100);
  const unit_name =
    typeof obj.unit_name === 'string' && obj.unit_name.trim()
      ? stripEmojis(obj.unit_name).toLowerCase().slice(0, 32)
      : 'units';

  const totalRaw = Number(obj.total_units);
  const minsRaw = Number(obj.typical_minutes_per_unit);
  const total_units =
    Number.isFinite(totalRaw) && totalRaw > 0 ? Math.min(50000, Math.round(totalRaw * 100) / 100) : 0;
  const typical_minutes_per_unit =
    Number.isFinite(minsRaw) && minsRaw > 0
      ? Math.min(240, Math.max(0.1, Math.round(minsRaw * 100) / 100))
      : 0;

  const rawSource = typeof obj.source === 'string' ? stripEmojis(obj.source).trim().slice(0, 140) : '';
  const isGenericSource =
    !rawSource || /^(none|unknown|n\/a|na|estimate|guessed|web|google)$/i.test(rawSource);
  const resolvedSource = !isGenericSource
    ? rawSource
    : groundingSource || groundingUrl || '';

  const rawConf = String(obj.confidence ?? 'low').trim().toLowerCase();
  let confidence: 'high' | 'medium' | 'low' =
    rawConf === 'high' || rawConf === 'medium' ? rawConf : 'low';

  if (obj.found === false || total_units <= 0 || typical_minutes_per_unit <= 0 || !resolvedSource) {
    confidence = 'low';
  }

  const isVerified = confidence === 'high' || confidence === 'medium';
  const cleanedOutline = cleanOutlineItems(obj.outline_items);
  const outline_items =
    isVerified || (Boolean(resolvedSource) && cleanedOutline.length > 0)
      ? cleanedOutline
      : [];
  const mergedSources = groundingSources.length > 0
    ? groundingSources
    : groundingUrl
      ? [{ title: resolvedSource || groundingUrl, url: groundingUrl }]
      : [];

  return {
    status: isVerified ? 'verified' : 'estimated',
    found: isVerified,
    item_name,
    unit_name,
    total_units,
    typical_minutes_per_unit,
    source: resolvedSource,
    ...(groundingUrl ? { sourceUrl: groundingUrl } : {}),
    sources: mergedSources,
    outline_items,
    confidence,
    ...(!isVerified ? { reason: total_units <= 0 ? 'not_found' : 'low_confidence' } : {}),
  };
}

export async function callSystemAI<T>({
  task,
  system = SYSTEM_PERSONA_PROMPT,
  context,
  schema,
  maxTokens,
  userKey = 'anonymous',
  bypassCache = false,
  isRegenerate = false,
}: CallSystemAIParams<T>): Promise<CallSystemAIResult<T>> {
  const cleanContext = compactSystemContext(context);
  const resolvedMaxTokens = maxTokens ?? getMaxTokensForTask(task);
  const cacheKey = buildCacheKey(task, cleanContext);

  pruneCacheIfNeeded();

  const userQuota = getOrResetUserQuota(userKey);

  // Dedicated Goal Fact Lookup path (Call 1: web search, plain-text JSON, 30-day cache, 5/day cap, max 1 per goal)
  if (task === 'lookup') {
    const goalKey = normalizeGoalLookupKey(cleanContext.goalTitle);
    const cachedLookup = !bypassCache ? lookupCache.get(goalKey) : undefined;
    if (cachedLookup && Date.now() - cachedLookup.createdAt < LOOKUP_CACHE_TTL_MS) {
      userQuota.lastLookupAt = Date.now();
      userQuota.lastLookupGoalKey = goalKey;
      userQuota.lastProvider = {
        provider: cachedLookup.provider,
        model: cachedLookup.model,
        answeredAt: new Date().toISOString(),
      };
      return {
        data: cachedLookup.data as unknown as T,
        provider: cachedLookup.provider,
        model: cachedLookup.model,
        cached: true,
        fallbackUsed: cachedLookup.fallbackUsed,
        quotaUsed: userQuota.count,
        quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
        dailyLimit: DAILY_AI_LIMIT,
      };
    }

    const userGoalKey = `${userKey}:${goalKey}`;
    if (userGoalLookups.has(userGoalKey)) {
      const fallback = buildFallbackLookupResponse(
        cleanContext.goalTitle,
        'estimated',
        'max_one_lookup_per_goal'
      );
      return {
        data: fallback as unknown as T,
        provider: userQuota.lastProvider?.provider ?? 'gemini',
        model: userQuota.lastProvider?.model ?? getSearchProviderConfig().gemini.model,
        cached: false,
        fallbackUsed: false,
        quotaUsed: userQuota.count,
        quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
        dailyLimit: DAILY_AI_LIMIT,
      };
    }

    if (userQuota.lookupCount >= DAILY_LOOKUP_LIMIT) {
      const capFallback = buildFallbackLookupResponse(
        cleanContext.goalTitle,
        'lookup_cap_reached',
        'daily_lookup_cap'
      );
      return {
        data: capFallback as unknown as T,
        provider: userQuota.lastProvider?.provider ?? 'gemini',
        model: userQuota.lastProvider?.model ?? getSearchProviderConfig().gemini.model,
        cached: false,
        fallbackUsed: false,
        quotaUsed: userQuota.count,
        quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
        dailyLimit: DAILY_AI_LIMIT,
      };
    }

    if (userQuota.count >= DAILY_AI_LIMIT) {
      throw new SystemAIError('[SYSTEM] Daily AI quota reached.', 429, { quotaExceeded: true });
    }

    if (userQuota.inFlight) {
      throw new SystemAIError('[SYSTEM] Request already in progress. Wait for completion.', 429);
    }

    const now = Date.now();
    const isGoalPlanningSession =
      Boolean(userQuota.lastLookupGoalKey) &&
      userQuota.lastLookupGoalKey === goalKey &&
      now - userQuota.lastLookupAt < PAIRED_BREAKDOWN_WINDOW_MS;
    if (!isGoalPlanningSession && userQuota.lastCallAt > 0 && now - userQuota.lastCallAt < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - (now - userQuota.lastCallAt)) / 1000);
      throw new SystemAIError(
        `[SYSTEM] Cooldown active. Wait ${waitSec}s before next request.`,
        429,
        { cooldownSeconds: waitSec }
      );
    }

    userQuota.inFlight = true;
    const lookupPrompt = buildUserPrompt('lookup', cleanContext);
    const lookupSystem =
      'You are a factual research assistant with web search. Return ONLY a plain JSON object in text with exact keys found, item_name, unit_name, total_units, typical_minutes_per_unit, outline_items, source, confidence. Never invent chapter titles or numbers; return outline_items: [] and confidence: "low" if unverified.';

    try {
      let provider: AIProviderName = 'gemini';
      let model = getSearchProviderConfig().gemini.model;
      let rawText = '';
      let groundingSource: string | undefined;
      let groundingUrl: string | undefined;
      let groundingSources: GroundedSourceLink[] = [];
      let fallbackUsed = false;
      let lastDiagnostic: string | undefined;
      let geminiSearchUnavailable = !hasUsableGeminiKey();
      let groqSearchUnavailable = !hasUsableGroqKey();

      if (!geminiSearchUnavailable) {
        try {
          const geminiRes = await invokeGeminiLookup({
            system: lookupSystem,
            userPrompt: lookupPrompt,
          });
          rawText = geminiRes.text;
          model = geminiRes.model;
          groundingSource = geminiRes.groundingSource;
          groundingUrl = geminiRes.groundingUrl;
          groundingSources = geminiRes.sources;
          provider = 'gemini';
        } catch (err) {
          lastDiagnostic = classifyGeminiDiagnostic(err);
          geminiSearchUnavailable = true;
        }
      } else {
        lastDiagnostic = 'gemini_key_missing';
      }

      if (!rawText && !groqSearchUnavailable) {
        try {
          const groqRes = await invokeGroqLookup({
            system: lookupSystem,
            userPrompt: lookupPrompt,
            maxTokens: resolvedMaxTokens,
          });
          rawText = groqRes.text;
          model = groqRes.model;
          provider = 'groq';
          fallbackUsed = geminiSearchUnavailable;
        } catch (err) {
          const groqDiag = extractErrorStatusAndMessage(err).message.slice(0, 100);
          logAIDiagnostic({
            provider: 'groq',
            model: getSearchProviderConfig().groq.configuredModel || 'groq-search',
            task: 'lookup',
            status: extractErrorStatusAndMessage(err).status,
            durationMs: 0,
            reason: groqDiag,
          });
          if (!lastDiagnostic) lastDiagnostic = 'groq_search_unavailable';
          groqSearchUnavailable = true;
        }
      }

      // If search is unavailable on both providers, return clear diagnostic with NO quota burned.
      if (!rawText) {
        const unavailableFallback = buildFallbackLookupResponse(
          cleanContext.goalTitle,
          'unavailable',
          'search_unavailable',
          lastDiagnostic
        );
        return {
          data: unavailableFallback as unknown as T,
          provider,
          model,
          cached: false,
          fallbackUsed: false,
          quotaUsed: userQuota.count,
          quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
          dailyLimit: DAILY_AI_LIMIT,
        };
      }

      const validatedLookup = parseAndValidateGoalLookup(
        rawText,
        cleanContext.goalTitle,
        groundingSource,
        groundingUrl,
        groundingSources
      );

      userQuota.count += 1;
      userQuota.lookupCount += 1;
      userQuota.lastCallAt = Date.now();
      userQuota.lastLookupAt = userQuota.lastCallAt;
      userQuota.lastLookupGoalKey = goalKey;
      userQuota.lastProvider = {
        provider,
        model,
        answeredAt: new Date().toISOString(),
      };
      userGoalLookups.add(userGoalKey);

      lookupCache.set(goalKey, {
        data: validatedLookup,
        provider,
        model,
        fallbackUsed,
        createdAt: Date.now(),
      });

      return {
        data: validatedLookup as unknown as T,
        provider,
        model,
        cached: false,
        fallbackUsed,
        quotaUsed: userQuota.count,
        quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
        dailyLimit: DAILY_AI_LIMIT,
      };
    } finally {
      userQuota.inFlight = false;
    }
  }

  const regenKey = task === 'breakdown' ? buildGoalRegenKey(userKey, cleanContext.goalTitle) : '';
  const usedRegens = regenKey ? goalRegenCounts.get(regenKey) ?? 0 : 0;
  if (task === 'breakdown' && isRegenerate && usedRegens >= 1) {
    throw new SystemAIError('[SYSTEM] Max 1 regenerate per goal per day reached.', 429, {
      quotaExceeded: false,
    });
  }

  const cached = !bypassCache && !isRegenerate ? (responseCache.get(cacheKey) as CacheEntry<T> | undefined) : undefined;
  if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
    userQuota.lastProvider = {
      provider: cached.provider,
      model: cached.model,
      answeredAt: new Date().toISOString(),
    };
    return {
      data: cached.data,
      provider: cached.provider,
      model: cached.model,
      cached: true,
      fallbackUsed: Boolean(cached.fallbackUsed),
      quotaUsed: userQuota.count,
      quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
      dailyLimit: DAILY_AI_LIMIT,
      ...(task === 'breakdown' ? { regeneratesRemaining: Math.max(0, 1 - usedRegens) } : {}),
    };
  }

  if (userQuota.inFlight) {
    throw new SystemAIError('[SYSTEM] Request already in progress. Wait for completion.', 429);
  }

  if (userQuota.count >= DAILY_AI_LIMIT) {
    throw new SystemAIError('[SYSTEM] Daily AI quota reached.', 429, { quotaExceeded: true });
  }

  const now = Date.now();
  const normalizedGoal = normalizeGoalLookupKey(cleanContext.goalTitle);
  const isGoalPlanningSession =
    (task === 'clarify' || task === 'breakdown') &&
    Boolean(userQuota.lastLookupGoalKey) &&
    userQuota.lastLookupGoalKey === normalizedGoal &&
    now - userQuota.lastLookupAt < PAIRED_BREAKDOWN_WINDOW_MS;

  if (!isGoalPlanningSession && userQuota.lastCallAt > 0 && now - userQuota.lastCallAt < COOLDOWN_MS) {
    const waitSec = Math.ceil((COOLDOWN_MS - (now - userQuota.lastCallAt)) / 1000);
    throw new SystemAIError(
      `[SYSTEM] Cooldown active. Wait ${waitSec}s before next request.`,
      429,
      { cooldownSeconds: waitSec }
    );
  }
  if (task === 'breakdown' && isGoalPlanningSession) {
    userQuota.lastLookupGoalKey = '';
  }

  userQuota.inFlight = true;
  userQuota.lastCallAt = now;
  if (task === 'clarify') {
    userQuota.lastLookupAt = now;
    userQuota.lastLookupGoalKey = normalizedGoal;
  }
  const userPrompt = buildUserPrompt(task, cleanContext);

  const validateRaw = (rawText: string): T | null => {
    try {
      const parsed = parseJsonFromText(rawText);
      return schema.validate(parsed);
    } catch {
      return null;
    }
  };

  try {
    let provider: AIProviderName = 'gemini';
    let model = GEMINI_FLASH_MODEL;
    let validated: T | null = null;
    let fallbackToGroq = false;
    let lastGeminiErr: unknown = null;

    // 1. Try Gemini via Interactions API (fast Lite for everyday tasks, Helium high-thinking for goal breakdown)
    const route = resolveGeminiTierForTask(task);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const geminiRes = await invokeGemini({
          task,
          system,
          userPrompt,
          schema,
          model: route.model,
          thinkingLevel: route.thinkingLevel,
          useStrictSchema: attempt === 1,
        });
        validated = validateRaw(geminiRes.text);
        if (validated) {
          provider = 'gemini';
          model = geminiRes.model;
          break;
        }
        console.warn(
          `[SystemAI] Gemini invalid schema output for task=${task}, attempt=${attempt + 1}`
        );
      } catch (err) {
        lastGeminiErr = err;
        if (shouldFallbackToGroq(err) && hasUsableGroqKey()) {
          fallbackToGroq = true;
          break;
        }
        throw formatActionableGeminiError(err);
      }
    }

    // 2. Fallback to Groq on transient Gemini failure (429, 5xx, timeout, empty output)
    if (!validated && fallbackToGroq) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const groqRes = await invokeGroq({
          task,
          system,
          userPrompt,
          schema,
          maxTokens: resolvedMaxTokens,
        });
        model = groqRes.model;
        provider = 'groq';
        validated = validateRaw(groqRes.text);
        if (validated) {
          break;
        }
        console.warn(
          `[SystemAI] Groq invalid schema output for task=${task}, attempt=${attempt + 1}`
        );
      }
    }

    if (!validated) {
      if (lastGeminiErr && !fallbackToGroq) {
        throw formatActionableGeminiError(lastGeminiErr);
      }
      throw new SystemAIError(
        '[SYSTEM] Invalid response format received from AI. Please try again.',
        502
      );
    }

    userQuota.count += 1;
    userQuota.lastProvider = {
      provider,
      model,
      answeredAt: new Date().toISOString(),
    };

    if (task === 'breakdown' && isRegenerate && regenKey) {
      goalRegenCounts.set(regenKey, usedRegens + 1);
    }

    const nextRegensRemaining =
      task === 'breakdown' && regenKey
        ? Math.max(0, 1 - (goalRegenCounts.get(regenKey) ?? 0))
        : undefined;

    const fallbackUsed = fallbackToGroq && provider === 'groq';

    responseCache.set(cacheKey, {
      data: validated,
      provider,
      model,
      fallbackUsed,
      createdAt: Date.now(),
    });

    return {
      data: validated,
      provider,
      model,
      cached: false,
      fallbackUsed,
      quotaUsed: userQuota.count,
      quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
      dailyLimit: DAILY_AI_LIMIT,
      ...(nextRegensRemaining !== undefined ? { regeneratesRemaining: nextRegensRemaining } : {}),
    };
  } catch (err) {
    if (err instanceof SystemAIError) {
      throw err;
    }
    throw formatActionableGeminiError(err);
  } finally {
    userQuota.inFlight = false;
  }
}

export const CLARIFY_SCHEMA: SystemAISchema<ClarifyAIResponse> = {
  name: 'GoalClarifyQuestions',
  jsonHint:
    '{"questions":[{"id":"current_progress","question":"Where are you starting from?","options":["Starting fresh","Partway through","Reviewing only"],"defaultOption":"Starting fresh","kind":"progress"}]}',
  jsonSchema: {
    type: 'object',
    properties: {
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            question: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            defaultOption: { type: 'string' },
            kind: {
              type: 'string',
              enum: ['progress', 'level', 'schedule', 'scope', 'focus'],
            },
          },
          required: ['id', 'question', 'options', 'defaultOption'],
        },
      },
    },
    required: ['questions'],
  },
  validate: (raw: unknown): ClarifyAIResponse | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as { questions?: unknown };
    if (!Array.isArray(obj.questions) || obj.questions.length < 2) return null;
    const validKinds = new Set(['progress', 'level', 'schedule', 'scope', 'focus']);
    const questions: ClarifyQuestionOutput[] = [];
    const seenIds = new Set<string>();
    for (const item of obj.questions.slice(0, 3)) {
      if (!item || typeof item !== 'object') continue;
      const q = item as {
        id?: unknown;
        question?: unknown;
        options?: unknown;
        defaultOption?: unknown;
        kind?: unknown;
      };
      if (typeof q.question !== 'string' || !q.question.trim()) continue;
      if (!Array.isArray(q.options)) continue;
      const options = Array.from(
        new Set(
          q.options
            .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
            .map((o) => enforceMaxWords(o, 6))
            .slice(0, 4)
        )
      );
      if (options.length < 2) continue;
      const rawId =
        typeof q.id === 'string' && q.id.trim()
          ? q.id.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 32)
          : `q_${questions.length + 1}`;
      const id = seenIds.has(rawId) ? `${rawId}_${questions.length + 1}` : rawId;
      seenIds.add(id);
      const rawDefault = typeof q.defaultOption === 'string' ? enforceMaxWords(q.defaultOption, 6) : '';
      const defaultOption = options.includes(rawDefault) ? rawDefault : options[0];
      const rawKind = typeof q.kind === 'string' ? q.kind.trim().toLowerCase() : '';
      const kind = validKinds.has(rawKind) ? (rawKind as ClarifyQuestionOutput['kind']) : undefined;
      questions.push({
        id,
        question: enforceMaxWords(q.question, 16),
        options,
        defaultOption,
        ...(kind ? { kind } : {}),
      });
    }
    return questions.length >= 2 ? { questions } : null;
  },
};

export const GOAL_LOOKUP_SCHEMA: SystemAISchema<GoalLookupAIResponse> = {
  name: 'GoalFactLookup',
  jsonHint:
    '{"found":true,"item_name":"Atomic Habits","unit_name":"pages","total_units":320,"typical_minutes_per_unit":2,"outline_items":["Ch. 1: The Surprising Power of Atomic Habits"],"source":"publisher site","confidence":"high"}',
  jsonSchema: {
    type: 'object',
    properties: {
      found: { type: 'boolean' },
      item_name: { type: 'string' },
      unit_name: { type: 'string' },
      total_units: { type: 'number' },
      typical_minutes_per_unit: { type: 'number' },
      outline_items: { type: 'array', items: { type: 'string' } },
      source: { type: 'string' },
      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    },
    required: ['found', 'item_name', 'unit_name', 'total_units', 'typical_minutes_per_unit', 'confidence'],
  },
  validate: (raw: unknown): GoalLookupAIResponse | null =>
    parseAndValidateGoalLookup(JSON.stringify(raw ?? {}), 'Goal Item'),
};

export const BREAKDOWN_SCHEMA: SystemAISchema<BreakdownAIResponse> = {
  name: 'GoalBreakdown',
  jsonHint:
    '{"systemNotice":"[SYSTEM] ...","quests":[{"title":"Phase theme (max 7 words)","daily_actions":["Action 1 (max 10w)","Action 2 (max 10w)","Action 3 (max 10w)"],"minutes":30,"rank":"E|D|C|B|A","dayOffset":0}],"boss_milestone":{"title":"Max 10 words","minutes":60,"rank":"S","dayOffset":13},"assumptions":{"item_name":"...","unit_name":"pages","total_units":300,"typical_minutes_per_unit":2}}',
  jsonSchema: {
    type: 'object',
    properties: {
      systemNotice: {
        type: 'string',
        description: 'Terse [SYSTEM] notice under 4 sentences with no emojis or praise.',
      },
      quests: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Concise phase theme title, strictly max 8 words.',
            },
            daily_actions: {
              type: 'array',
              items: {
                type: 'string',
                description: 'Distinct, concrete daily task for this phase, strictly max 10 words.',
              },
              description: '3 to 5 non-repetitive daily actions within this phase.',
            },
            minutes: {
              type: 'integer',
              description: 'Estimated minutes between 15 and 60.',
            },
            rank: {
              type: 'string',
              enum: ['E', 'D', 'C', 'B', 'A'],
              description: 'Difficulty rank from E to A.',
            },
            dayOffset: {
              type: 'integer',
              description: 'Day offset starting at 0 for today.',
            },
          },
          required: ['title', 'daily_actions', 'minutes', 'rank', 'dayOffset'],
        },
      },
      boss_milestone: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Final boss milestone title, strictly max 10 words.',
          },
          minutes: {
            type: 'integer',
            description: 'Estimated minutes between 15 and 60.',
          },
          rank: {
            type: 'string',
            enum: ['S'],
            description: 'Boss milestone rank S.',
          },
          dayOffset: {
            type: 'integer',
            description: 'Day offset near deadline.',
          },
        },
        required: ['title', 'minutes', 'rank', 'dayOffset'],
      },
      assumptions: {
        type: 'object',
        description: 'Optional scope assumptions when verified lookup was unavailable.',
        properties: {
          item_name: { type: 'string' },
          unit_name: { type: 'string' },
          total_units: { type: 'number' },
          typical_minutes_per_unit: { type: 'number' },
        },
      },
    },
    required: ['systemNotice', 'quests', 'boss_milestone'],
  },
  validate: (raw: unknown): BreakdownAIResponse | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as {
      systemNotice?: unknown;
      quests?: unknown;
      steps?: unknown;
      boss_milestone?: unknown;
      bossMilestone?: unknown;
      assumptions?: unknown;
    };

    const rawList = Array.isArray(obj.quests) ? obj.quests : Array.isArray(obj.steps) ? obj.steps : null;
    if (!rawList || rawList.length < 5) return null;

    const quests: BreakdownQuestOutput[] = [];
    for (const item of rawList.slice(0, 8)) {
      if (!item || typeof item !== 'object') return null;
      const q = item as {
        title?: unknown;
        daily_actions?: unknown;
        dailyActions?: unknown;
        subtasks?: unknown;
        minutes?: unknown;
        rank?: unknown;
        difficulty?: unknown;
        dayOffset?: unknown;
      };
      if (typeof q.title !== 'string' || !q.title.trim()) return null;
      const rawRank = String(q.rank ?? q.difficulty ?? 'D').toUpperCase();
      const rank = VALID_REGULAR_RANKS.has(rawRank)
        ? (rawRank as BreakdownQuestOutput['rank'])
        : rawRank === 'S'
          ? 'A'
          : null;
      if (!rank) return null;

      const minutesNum = Number(q.minutes ?? 30);
      const minutes = Number.isFinite(minutesNum)
        ? Math.min(60, Math.max(15, Math.round(minutesNum)))
        : 30;
      const offsetNum = Number(q.dayOffset ?? 0);
      if (!Number.isFinite(offsetNum)) return null;

      const TRIVIAL_SETUP_REGEX =
        /\b(?:install|download|uninstall|sign\s*up|log\s*in|create\s+(?:an?\s+)?account|buy|purchase|subscribe|set\s*up\s+(?:the\s+|your\s+)?(?:app|software|account|workspace|environment|folder|tracker|calendar|schedule|deck|tools|system)|configure\s+(?:the\s+|your\s+)?(?:app|settings|workspace|tools|account)|organize\s+(?:folders|desk|workspace|bookmarks)|make\s+(?:a\s+)?(?:study\s+)?schedule|plan\s+(?:your\s+)?calendar)\b/i;

      const rawActions = Array.isArray(q.daily_actions)
        ? q.daily_actions
        : Array.isArray(q.dailyActions)
          ? q.dailyActions
          : Array.isArray(q.subtasks)
            ? q.subtasks
            : [];
      const seenActions = new Set<string>();
      const dailyActions: string[] = [];
      for (const act of rawActions.slice(0, 6)) {
        if (typeof act !== 'string') continue;
        const cleaned = enforceMaxWords(
          act.replace(/^(?:day\s+\d+\s*[:\-–.]?\s*)/i, ''),
          10
        );
        const key = cleaned.toLowerCase();
        if (cleaned && !TRIVIAL_SETUP_REGEX.test(cleaned) && !seenActions.has(key)) {
          seenActions.add(key);
          dailyActions.push(cleaned);
        }
      }

      const rawPhaseTitle = q.title.replace(/^(?:day\s+\d+\s*[:\-–.]?\s*)/i, '');
      const phaseTitle = TRIVIAL_SETUP_REGEX.test(rawPhaseTitle)
        ? 'Core Execution Phase'
        : enforceMaxWords(rawPhaseTitle, 10);

      quests.push({
        title: phaseTitle,
        ...(dailyActions.length > 0 ? { daily_actions: dailyActions } : {}),
        minutes,
        rank,
        dayOffset: Math.min(365, Math.max(0, Math.round(offsetNum))),
      });
    }

    if (quests.length < 5) return null;

    const rawBoss = (obj.boss_milestone ?? obj.bossMilestone) as
      | { title?: unknown; minutes?: unknown; dayOffset?: unknown }
      | undefined;
    const bossTitle =
      rawBoss && typeof rawBoss.title === 'string' && rawBoss.title.trim()
        ? enforceMaxWords(rawBoss.title, 10)
        : 'Complete final goal boss milestone';
    const bossMinutesNum = Number(rawBoss?.minutes ?? 60);
    const bossMinutes = Number.isFinite(bossMinutesNum)
      ? Math.min(60, Math.max(15, Math.round(bossMinutesNum)))
      : 60;
    const bossOffsetNum = Number(rawBoss?.dayOffset ?? Math.max(1, quests[quests.length - 1].dayOffset));
    const bossOffset = Number.isFinite(bossOffsetNum)
      ? Math.min(365, Math.max(0, Math.round(bossOffsetNum)))
      : Math.max(1, quests[quests.length - 1].dayOffset);

    const noticeRaw =
      typeof obj.systemNotice === 'string' && obj.systemNotice.trim()
        ? obj.systemNotice
        : 'Quest sequence compiled. Execute day one immediately.';

    let assumptions: BreakdownAssumptionsOutput | undefined;
    if (obj.assumptions && typeof obj.assumptions === 'object') {
      const a = obj.assumptions as {
        item_name?: unknown;
        unit_name?: unknown;
        total_units?: unknown;
        typical_minutes_per_unit?: unknown;
      };
      const totalUnits = Number(a.total_units);
      const minsPerUnit = Number(a.typical_minutes_per_unit);
      if (
        typeof a.item_name === 'string' &&
        a.item_name.trim() &&
        typeof a.unit_name === 'string' &&
        a.unit_name.trim() &&
        Number.isFinite(totalUnits) &&
        totalUnits > 0 &&
        Number.isFinite(minsPerUnit) &&
        minsPerUnit > 0
      ) {
        assumptions = {
          item_name: stripEmojis(a.item_name).slice(0, 100),
          unit_name: stripEmojis(a.unit_name).toLowerCase().slice(0, 32),
          total_units: Math.min(50000, Math.round(totalUnits * 100) / 100),
          typical_minutes_per_unit: Math.min(240, Math.max(0.1, Math.round(minsPerUnit * 100) / 100)),
        };
      }
    }

    return {
      systemNotice: ensureSystemPrefix(noticeRaw, 2, 28),
      quests,
      boss_milestone: {
        title: bossTitle,
        minutes: bossMinutes,
        rank: 'S',
        dayOffset: bossOffset,
      },
      ...(assumptions ? { assumptions } : {}),
    };
  },
};

export const EVALUATION_SCHEMA: SystemAISchema<EvaluationAIResponse> = {
  name: 'SystemEvaluation',
  jsonHint:
    '{"verdict":"[SYSTEM] ... (max 3 sentences)","weakest_point":"...","difficulty_change":-1}',
  jsonSchema: {
    type: 'object',
    properties: {
      verdict: {
        type: 'string',
        description: 'Cold, terse [SYSTEM] assessment of today and recent logs (max 3 sentences, no emojis, no praise).',
      },
      weakest_point: {
        type: 'string',
        description: 'Concise factual weakest execution point observed today.',
      },
      difficulty_change: {
        type: 'integer',
        description: '-1, 0, or 1 difficulty change.',
      },
    },
    required: ['verdict', 'weakest_point', 'difficulty_change'],
  },
  validate: (raw: unknown): EvaluationAIResponse | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as {
      verdict?: unknown;
      weakest_point?: unknown;
      difficulty_change?: unknown;
    };
    if (typeof obj.verdict !== 'string' || !obj.verdict.trim()) return null;
    if (typeof obj.weakest_point !== 'string' || !obj.weakest_point.trim()) return null;
    const rawChange = Number(obj.difficulty_change);
    const difficulty_change: -1 | 0 | 1 =
      rawChange === -1 ? -1 : rawChange === 1 ? 1 : 0;

    return {
      verdict: ensureSystemPrefix(obj.verdict, 2, 30),
      weakest_point: enforceMaxWords(obj.weakest_point, 10),
      difficulty_change,
    };
  },
};

export const BRIEFING_SCHEMA: SystemAISchema<BriefingAIResponse> = {
  name: 'SystemBriefing',
  jsonHint:
    '{"message":"[SYSTEM] ...","focusQuestTitle":"exact quest title or null"}',
  jsonSchema: {
    type: 'object',
    properties: {
      message: {
        type: 'string',
        description: 'Cold, terse [SYSTEM] directive (max 4 sentences, no emojis, no praise).',
      },
      focusQuestTitle: {
        type: ['string', 'null'],
        description: 'Exact title of one pending quest to clear next, or null if none.',
      },
    },
    required: ['message'],
  },
  validate: (raw: unknown): BriefingAIResponse | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as { message?: unknown; focusQuestTitle?: unknown };
    if (typeof obj.message !== 'string' || !obj.message.trim()) return null;

    let focusQuestTitle: string | null = null;
    if (typeof obj.focusQuestTitle === 'string' && obj.focusQuestTitle.trim()) {
      const cleaned = stripEmojis(obj.focusQuestTitle).slice(0, 120);
      if (cleaned.toLowerCase() !== 'null' && cleaned.toLowerCase() !== 'none') {
        focusQuestTitle = cleaned;
      }
    }

    return {
      message: ensureSystemPrefix(obj.message, 2, 28),
      focusQuestTitle,
    };
  },
};

const UNSAFE_PENALTY_TASK_PATTERN =
  /\b(skip\s*(sleep|meal|meals|food|eating|water)|sleep\s*deprivation|stay\s*awake|no\s*(sleep|food|water)|starv|fast\s*for|dehydrat|all[- ]nighter|extreme\s*exertion|until\s*(exhaustion|collapse|failure|vomit|faint)|self[- ]?harm|bleed|dangerous|500\s*burpees|1000\s*push[- ]?ups)\b/i;

export const PENALTY_TASK_SCHEMA: SystemAISchema<PenaltyTaskAIResponse> = {
  name: 'PenaltyDimensionTask',
  jsonHint: '{"task":"Brisk 20-minute outdoor walk with no phone","minutes":20}',
  jsonSchema: {
    type: 'object',
    properties: {
      task: {
        type: 'string',
        description:
          'Safe physical or focus-based Penalty Dimension survival task, max 14 words, no emojis, never dangerous.',
      },
      minutes: {
        type: 'integer',
        description: 'Estimated minutes between 5 and 30 inclusive.',
      },
    },
    required: ['task', 'minutes'],
  },
  validate: (raw: unknown): PenaltyTaskAIResponse | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as { task?: unknown; minutes?: unknown };
    if (typeof obj.task !== 'string' || !obj.task.trim()) return null;
    const cleaned = enforceMaxWords(
      stripEmojis(obj.task).replace(/^\[SYSTEM\]\s*/i, ''),
      10
    );
    if (cleaned.length < 4 || UNSAFE_PENALTY_TASK_PATTERN.test(cleaned)) {
      return null;
    }
    const rawMins = Number(obj.minutes ?? 20);
    const minutes = Number.isFinite(rawMins)
      ? Math.min(30, Math.max(5, Math.round(rawMins)))
      : 20;

    return {
      task: cleaned,
      minutes,
    };
  },
};

export const WEEKLY_EVALUATION_SCHEMA: SystemAISchema<WeeklyEvaluationAIResponse> = {
  name: 'WeeklyEvaluation',
  jsonHint:
    '{"assessment":"[SYSTEM] ... (3 sentences)","boss_quest":{"title":"Max 10 words","rank":"S"}}',
  jsonSchema: {
    type: 'object',
    properties: {
      assessment: {
        type: 'string',
        description:
          'Cold, terse [SYSTEM] weekly evaluation in 3 sentences based only on the numeric stats.',
      },
      boss_quest: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'S-Rank boss quest title targeting the weakest category, max 10 words.',
          },
          rank: {
            type: 'string',
            enum: ['S'],
            description: 'Boss quest rank S.',
          },
        },
        required: ['title', 'rank'],
      },
    },
    required: ['assessment', 'boss_quest'],
  },
  validate: (raw: unknown): WeeklyEvaluationAIResponse | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as {
      assessment?: unknown;
      boss_quest?: { title?: unknown; rank?: unknown };
    };
    if (typeof obj.assessment !== 'string' || !obj.assessment.trim()) return null;
    const bossTitleRaw = obj.boss_quest?.title;
    if (typeof bossTitleRaw !== 'string' || !bossTitleRaw.trim()) return null;
    const bossTitle = enforceMaxWords(bossTitleRaw, 10);
    if (!bossTitle) return null;

    return {
      assessment: ensureSystemPrefix(obj.assessment, 2, 32),
      boss_quest: {
        title: bossTitle,
        rank: 'S',
      },
    };
  },
};

export const MONTHLY_EVALUATION_SCHEMA: SystemAISchema<MonthlyEvaluationAIResponse> = {
  name: 'MonthlyEvaluation',
  jsonHint:
    '{"assessment":"[SYSTEM] ... (max 5 sentences)","strongest_area":"...","weakest_area":"...","trend":"up|flat|down","next_month_focus":"1 sentence","boss_quest":{"title":"Max 10 words","rank":"S"}}',
  jsonSchema: {
    type: 'object',
    properties: {
      assessment: {
        type: 'string',
        description:
          'Cold, terse [SYSTEM] monthly status assessment in max 5 sentences, no emojis, no praise.',
      },
      strongest_area: {
        type: 'string',
        description: 'Strongest execution area this month.',
      },
      weakest_area: {
        type: 'string',
        description: 'Weakest execution area this month.',
      },
      trend: {
        type: 'string',
        enum: ['up', 'flat', 'down'],
        description: 'Execution trend compared to last month.',
      },
      next_month_focus: {
        type: 'string',
        description: 'Single-sentence directive for next month focus.',
      },
      boss_quest: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'S-Rank boss quest title for next month, max 10 words.',
          },
          rank: {
            type: 'string',
            enum: ['S'],
            description: 'Boss quest rank S.',
          },
        },
        required: ['title', 'rank'],
      },
    },
    required: [
      'assessment',
      'strongest_area',
      'weakest_area',
      'trend',
      'next_month_focus',
      'boss_quest',
    ],
  },
  validate: (raw: unknown): MonthlyEvaluationAIResponse | null => {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as {
      assessment?: unknown;
      strongest_area?: unknown;
      weakest_area?: unknown;
      trend?: unknown;
      next_month_focus?: unknown;
      boss_quest?: { title?: unknown; rank?: unknown };
    };
    if (typeof obj.assessment !== 'string' || !obj.assessment.trim()) return null;
    if (typeof obj.strongest_area !== 'string' || !obj.strongest_area.trim()) return null;
    if (typeof obj.weakest_area !== 'string' || !obj.weakest_area.trim()) return null;
    if (typeof obj.next_month_focus !== 'string' || !obj.next_month_focus.trim()) return null;

    const rawTrend = String(obj.trend ?? '').trim().toLowerCase();
    const trend: 'up' | 'flat' | 'down' =
      rawTrend === 'up' || rawTrend === 'down' || rawTrend === 'flat' ? rawTrend : 'flat';

    const bossTitleRaw = obj.boss_quest?.title;
    if (typeof bossTitleRaw !== 'string' || !bossTitleRaw.trim()) return null;
    const bossTitle = enforceMaxWords(bossTitleRaw, 10);
    if (!bossTitle) return null;

    return {
      assessment: ensureSystemPrefix(obj.assessment, 3, 50),
      strongest_area: enforceMaxWords(obj.strongest_area, 7),
      weakest_area: enforceMaxWords(obj.weakest_area, 7),
      trend,
      next_month_focus: enforceMaxWords(enforceMaxSentences(obj.next_month_focus, 1), 16),
      boss_quest: {
        title: bossTitle,
        rank: 'S',
      },
    };
  },
};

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

export interface SmartCaptureAIResponse {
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

export interface LightenDayAIResponse {
  headline: string;
  keepIds: string[];
  deferrals: LightenDayDeferral[];
  shrinks: LightenDayShrink[];
}

const VALID_TASK_CATEGORIES = new Set([
  'Study',
  'Work',
  'Fitness',
  'Health',
  'Skill',
  'Habit',
  'Other',
]);
const VALID_GOAL_CATEGORIES = new Set(['Study', 'Work', 'Fitness', 'Health', 'Skill', 'Other']);
const VALID_SHIFT_TYPES = new Set(['normal_work', 'call_24h', 'night', 'post_call', 'day_off']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function addDaysToIso(dateKey: string, deltaDays: number): string {
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays);
  const y = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function buildUpcomingCalendarReference(todayKey: string, count = 14): string {
  const days: string[] = [];
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const m = todayKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const base = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
  for (let i = 0; i < count; i++) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const tag = i === 0 ? ' (today)' : i === 1 ? ' (tomorrow)' : '';
    days.push(`${names[dt.getDay()]} ${key}${tag}`);
  }
  return days.join(', ');
}

function createSmartCaptureSchema(todayKey: string): SystemAISchema<SmartCaptureAIResponse> {
  return {
    name: 'SmartCapture',
    jsonHint:
      '{"summary":"Parsed 2 items","quests":[{"title":"...","dateKey":"YYYY-MM-DD","difficulty":"D","minutes":30,"category":"Study"}],"habits":[],"shifts":[],"goals":[],"partnerTasks":[]}',
    jsonSchema: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: 'Short 1-line summary of captured items.' },
        quests: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              dateKey: { type: 'string', description: 'YYYY-MM-DD date' },
              difficulty: { type: 'string', enum: ['E', 'D', 'C', 'B', 'A'] },
              minutes: { type: 'integer' },
              category: {
                type: 'string',
                enum: ['Study', 'Work', 'Fitness', 'Health', 'Skill', 'Habit', 'Other'],
              },
              goalTitle: { type: 'string' },
            },
            required: ['title', 'dateKey', 'difficulty', 'minutes', 'category'],
          },
        },
        habits: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              difficulty: { type: 'string', enum: ['E', 'D', 'C', 'B', 'A'] },
              cadence: { type: 'string', enum: ['daily', 'weekdays', 'weekends'] },
              category: {
                type: 'string',
                enum: ['Study', 'Work', 'Fitness', 'Health', 'Skill', 'Habit', 'Other'],
              },
            },
            required: ['title', 'difficulty', 'cadence', 'category'],
          },
        },
        shifts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              dateKey: { type: 'string', description: 'YYYY-MM-DD date' },
              shiftType: {
                type: 'string',
                enum: ['normal_work', 'call_24h', 'night', 'post_call', 'day_off'],
              },
              label: { type: 'string' },
            },
            required: ['dateKey', 'shiftType', 'label'],
          },
        },
        goals: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              category: {
                type: 'string',
                enum: ['Study', 'Work', 'Fitness', 'Health', 'Skill', 'Other'],
              },
              targetDays: { type: 'integer' },
              dailyMinutes: { type: 'integer' },
            },
            required: ['title', 'category', 'targetDays', 'dailyMinutes'],
          },
        },
        partnerTasks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              dateKey: { type: 'string' },
              minutes: { type: 'integer' },
              difficulty: { type: 'string', enum: ['E', 'D', 'C', 'B'] },
            },
            required: ['title', 'dateKey', 'minutes', 'difficulty'],
          },
        },
      },
      required: ['summary', 'quests', 'habits', 'shifts', 'goals', 'partnerTasks'],
    },
    validate: (raw: unknown): SmartCaptureAIResponse | null => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      const rawQuests = Array.isArray(obj.quests) ? obj.quests : [];
      const rawHabits = Array.isArray(obj.habits) ? obj.habits : [];
      const rawShifts = Array.isArray(obj.shifts) ? obj.shifts : [];
      const rawGoals = Array.isArray(obj.goals) ? obj.goals : [];
      const rawPartner = Array.isArray(obj.partnerTasks) ? obj.partnerTasks : [];

      const quests: SmartCaptureQuestDraft[] = [];
      for (const item of rawQuests.slice(0, 8)) {
        if (!item || typeof item !== 'object') continue;
        const q = item as Record<string, unknown>;
        const title = stripEmojis(String(q.title ?? '')).trim().slice(0, 100);
        if (!title) continue;
        const rawDate = String(q.dateKey ?? '').trim();
        const dateKey = ISO_DATE_RE.test(rawDate) ? rawDate : todayKey;
        const rawRank = String(q.difficulty ?? 'D').toUpperCase();
        const difficulty = (['E', 'D', 'C', 'B', 'A'].includes(rawRank) ? rawRank : 'D') as
          | 'E'
          | 'D'
          | 'C'
          | 'B'
          | 'A';
        const rawMins = Number(q.minutes ?? 30);
        const minutes = Number.isFinite(rawMins) ? Math.min(180, Math.max(5, Math.round(rawMins))) : 30;
        const rawCat = String(q.category ?? 'Other');
        const category = (VALID_TASK_CATEGORIES.has(rawCat) ? rawCat : 'Other') as SmartCaptureQuestDraft['category'];
        const goalTitle = typeof q.goalTitle === 'string' && q.goalTitle.trim()
          ? stripEmojis(q.goalTitle).trim().slice(0, 90)
          : undefined;
        quests.push({ title, dateKey, difficulty, minutes, category, ...(goalTitle ? { goalTitle } : {}) });
      }

      const habits: SmartCaptureHabitDraft[] = [];
      for (const item of rawHabits.slice(0, 6)) {
        if (!item || typeof item !== 'object') continue;
        const h = item as Record<string, unknown>;
        const title = stripEmojis(String(h.title ?? '')).trim().slice(0, 90);
        if (!title) continue;
        const rawRank = String(h.difficulty ?? 'E').toUpperCase();
        const difficulty = (['E', 'D', 'C', 'B', 'A'].includes(rawRank) ? rawRank : 'E') as
          | 'E'
          | 'D'
          | 'C'
          | 'B'
          | 'A';
        const rawCadence = String(h.cadence ?? 'daily').toLowerCase();
        const cadence = (['daily', 'weekdays', 'weekends'].includes(rawCadence)
          ? rawCadence
          : 'daily') as 'daily' | 'weekdays' | 'weekends';
        const rawCat = String(h.category ?? 'Habit');
        const category = (VALID_TASK_CATEGORIES.has(rawCat) ? rawCat : 'Habit') as SmartCaptureHabitDraft['category'];
        habits.push({ title, difficulty, cadence, category });
      }

      const shifts: SmartCaptureShiftDraft[] = [];
      for (const item of rawShifts.slice(0, 8)) {
        if (!item || typeof item !== 'object') continue;
        const s = item as Record<string, unknown>;
        const rawDate = String(s.dateKey ?? '').trim();
        if (!ISO_DATE_RE.test(rawDate)) continue;
        const rawType = String(s.shiftType ?? 'normal_work');
        const shiftType = (VALID_SHIFT_TYPES.has(rawType)
          ? rawType
          : 'normal_work') as SmartCaptureShiftDraft['shiftType'];
        const defaultLabels: Record<SmartCaptureShiftDraft['shiftType'], string> = {
          normal_work: 'Work Shift',
          call_24h: '24h Call',
          night: 'Night Shift',
          post_call: 'Post-Call Recovery',
          day_off: 'Day Off',
        };
        const label = stripEmojis(String(s.label ?? '')).trim().slice(0, 40) || defaultLabels[shiftType];
        shifts.push({ dateKey: rawDate, shiftType, label });
      }

      const goals: SmartCaptureGoalDraft[] = [];
      for (const item of rawGoals.slice(0, 3)) {
        if (!item || typeof item !== 'object') continue;
        const g = item as Record<string, unknown>;
        const title = stripEmojis(String(g.title ?? '')).trim().slice(0, 100);
        if (!title) continue;
        const rawCat = String(g.category ?? 'Skill');
        const category = (VALID_GOAL_CATEGORIES.has(rawCat) ? rawCat : 'Skill') as SmartCaptureGoalDraft['category'];
        const rawDays = Number(g.targetDays ?? 30);
        const targetDays = Number.isFinite(rawDays) ? Math.min(365, Math.max(3, Math.round(rawDays))) : 30;
        const rawMins = Number(g.dailyMinutes ?? 30);
        const dailyMinutes = Number.isFinite(rawMins) ? Math.min(240, Math.max(10, Math.round(rawMins))) : 30;
        goals.push({ title, category, targetDays, dailyMinutes });
      }

      const partnerTasks: SmartCapturePartnerTaskDraft[] = [];
      for (const item of rawPartner.slice(0, 4)) {
        if (!item || typeof item !== 'object') continue;
        const p = item as Record<string, unknown>;
        const title = stripEmojis(String(p.title ?? '')).trim().slice(0, 100);
        if (!title) continue;
        const rawDate = String(p.dateKey ?? '').trim();
        const dateKey = ISO_DATE_RE.test(rawDate) ? rawDate : todayKey;
        const rawRank = String(p.difficulty ?? 'D').toUpperCase();
        const difficulty = (['E', 'D', 'C', 'B'].includes(rawRank) ? rawRank : 'D') as 'E' | 'D' | 'C' | 'B';
        const rawMins = Number(p.minutes ?? 30);
        const minutes = Number.isFinite(rawMins) ? Math.min(180, Math.max(5, Math.round(rawMins))) : 30;
        partnerTasks.push({ title, dateKey, minutes, difficulty });
      }

      const total = quests.length + habits.length + shifts.length + goals.length + partnerTasks.length;
      if (total === 0) return null;

      const summary =
        stripEmojis(String(obj.summary ?? '')).trim().slice(0, 120) ||
        `Parsed ${total} ${total === 1 ? 'item' : 'items'}.`;

      return { summary, quests, habits, shifts, goals, partnerTasks };
    },
  };
}

function createLightenDaySchema(
  validTaskIds: Set<string>,
  validFutureDates: string[]
): SystemAISchema<LightenDayAIResponse> {
  const defaultNextDate = validFutureDates[0] ?? '';
  return {
    name: 'LightenDay',
    jsonHint:
      '{"headline":"Keep 1 priority, defer 2 to lighter days.","keepIds":["id1"],"deferrals":[{"taskId":"id2","newDateKey":"YYYY-MM-DD","reason":"Post-call recovery"}],"shrinks":[{"taskId":"id3","newTitle":"15m light review","newDifficulty":"E","reason":"Low energy"}]}',
    jsonSchema: {
      type: 'object',
      properties: {
        headline: { type: 'string', description: 'Short 1-sentence rebalance summary.' },
        keepIds: { type: 'array', items: { type: 'string' } },
        deferrals: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              taskId: { type: 'string' },
              newDateKey: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['taskId', 'newDateKey', 'reason'],
          },
        },
        shrinks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              taskId: { type: 'string' },
              newTitle: { type: 'string' },
              newDifficulty: { type: 'string', enum: ['E', 'D', 'C'] },
              reason: { type: 'string' },
            },
            required: ['taskId', 'newTitle', 'newDifficulty', 'reason'],
          },
        },
      },
      required: ['headline', 'keepIds', 'deferrals', 'shrinks'],
    },
    validate: (raw: unknown): LightenDayAIResponse | null => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      const seen = new Set<string>();
      const keepIds: string[] = [];
      for (const id of Array.isArray(obj.keepIds) ? obj.keepIds : []) {
        const s = String(id ?? '').trim();
        if (s && validTaskIds.has(s) && !seen.has(s)) {
          seen.add(s);
          keepIds.push(s);
        }
      }

      const deferrals: LightenDayDeferral[] = [];
      for (const item of Array.isArray(obj.deferrals) ? obj.deferrals : []) {
        if (!item || typeof item !== 'object') continue;
        const d = item as Record<string, unknown>;
        const taskId = String(d.taskId ?? '').trim();
        if (!taskId || !validTaskIds.has(taskId) || seen.has(taskId)) continue;
        const rawDate = String(d.newDateKey ?? '').trim();
        const newDateKey = ISO_DATE_RE.test(rawDate) ? rawDate : defaultNextDate;
        if (!newDateKey) continue;
        const reason = stripEmojis(String(d.reason ?? 'Moved to lighter day')).trim().slice(0, 80);
        seen.add(taskId);
        deferrals.push({ taskId, newDateKey, reason });
      }

      const shrinks: LightenDayShrink[] = [];
      for (const item of Array.isArray(obj.shrinks) ? obj.shrinks : []) {
        if (!item || typeof item !== 'object') continue;
        const s = item as Record<string, unknown>;
        const taskId = String(s.taskId ?? '').trim();
        if (!taskId || !validTaskIds.has(taskId) || seen.has(taskId)) continue;
        const newTitle = stripEmojis(String(s.newTitle ?? '')).trim().slice(0, 100);
        if (!newTitle) continue;
        const rawRank = String(s.newDifficulty ?? 'E').toUpperCase();
        const newDifficulty = (['E', 'D', 'C'].includes(rawRank) ? rawRank : 'E') as 'E' | 'D' | 'C';
        const reason = stripEmojis(String(s.reason ?? 'Reduced for recovery')).trim().slice(0, 80);
        seen.add(taskId);
        shrinks.push({ taskId, newTitle, newDifficulty, reason });
      }

      // Ensure any unmentioned valid task defaults to keep
      for (const id of validTaskIds) {
        if (!seen.has(id)) keepIds.push(id);
      }

      if (deferrals.length === 0 && shrinks.length === 0 && keepIds.length === 0) return null;

      const headline =
        stripEmojis(String(obj.headline ?? '')).trim().slice(0, 120) ||
        `Keeping ${keepIds.length}, shrinking ${shrinks.length}, moving ${deferrals.length} to lighter days.`;

      return { headline, keepIds, deferrals, shrinks };
    },
  };
}

async function runStructuredSmartAI<T>(params: {
  task:
    | 'capture'
    | 'lighten_day'
    | 'copilot'
    | 'daily_plan'
    | 'auto_schedule'
    | 'coach_insights';
  system: string;
  userPrompt: string;
  schema: SystemAISchema<T>;
  maxTokens: number;
  tier?: GeminiModelTier;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  cacheable?: boolean;
  userKey: string;
}): Promise<CallSystemAIResult<T>> {
  const userQuota = getOrResetUserQuota(params.userKey);
  pruneCacheIfNeeded();

  // Fast <5ms in-memory cache hit for identical state on planning/coaching/capture routes
  const cacheKey = params.cacheable
    ? `smart:${params.task}:${crypto
        .createHash('sha256')
        .update(`${params.task}|${params.userPrompt}`)
        .digest('hex')
        .slice(0, 24)}`
    : null;
  if (cacheKey) {
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < SMART_AI_CACHE_TTL_MS) {
      return {
        data: cached.data as T,
        provider: cached.provider,
        model: cached.model,
        cached: true,
        fallbackUsed: Boolean(cached.fallbackUsed),
        quotaUsed: userQuota.count,
        quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
        dailyLimit: DAILY_AI_LIMIT,
      };
    }
  }

  if (userQuota.count >= DAILY_AI_LIMIT) {
    throw new SystemAIError('[SYSTEM] Daily AI quota reached.', 429, { quotaExceeded: true });
  }
  if (userQuota.inFlight) {
    throw new SystemAIError('[SYSTEM] Request already in progress. Wait a moment.', 429);
  }

  userQuota.inFlight = true;
  try {
    const defaultRoute = resolveGeminiTierForTask(params.task);
    const preferredModel =
      params.tier === 'fast'
        ? GEMINI_LITE_MODEL
        : params.tier === 'helium'
          ? GEMINI_FLASH_MODEL
          : defaultRoute.model;
    const preferredThinking =
      params.thinkingLevel ??
      (params.tier === 'fast' ? 'minimal' : defaultRoute.thinkingLevel);

    let provider: AIProviderName = 'gemini';
    let model = preferredModel;
    let rawText = '';
    let fallbackUsed = false;

    const geminiAvailable = hasUsableGeminiKey();
    const groqAvailable = hasUsableGroqKey();

    if (!geminiAvailable && !groqAvailable) {
      throw new SystemAIError(
        '[SYSTEM] AI is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        503
      );
    }

    if (geminiAvailable) {
      try {
        const res = await invokeGemini({
          task: params.task,
          system: params.system,
          userPrompt: params.userPrompt,
          schema: params.schema,
          model: preferredModel,
          thinkingLevel: preferredThinking,
        });
        rawText = res.text;
        model = res.model;
        provider = 'gemini';
      } catch (err) {
        if (groqAvailable && shouldFallbackToGroq(err)) {
          const groqRes = await invokeGroq({
            task: params.task,
            system: params.system,
            userPrompt: params.userPrompt,
            schema: params.schema,
            maxTokens: params.maxTokens,
          });
          rawText = groqRes.text;
          model = groqRes.model;
          provider = 'groq';
          fallbackUsed = true;
        } else {
          throw formatActionableGeminiError(err);
        }
      }
    } else {
      const groqRes = await invokeGroq({
        task: params.task,
        system: params.system,
        userPrompt: params.userPrompt,
        schema: params.schema,
        maxTokens: params.maxTokens,
      });
      rawText = groqRes.text;
      model = groqRes.model;
      provider = 'groq';
    }

    let validated: T | null = null;
    try {
      validated = params.schema.validate(parseJsonFromText(rawText));
    } catch {
      validated = null;
    }

    // Safety net: if fast unconstrained JSON failed validation on Gemini, retry once with strict JSON schema
    if (!validated && provider === 'gemini' && geminiAvailable) {
      try {
        const strictRes = await invokeGemini({
          task: params.task,
          system: params.system,
          userPrompt: params.userPrompt,
          schema: params.schema,
          model: GEMINI_LITE_MODEL,
          thinkingLevel: 'minimal',
          useStrictSchema: true,
        });
        model = strictRes.model;
        validated = params.schema.validate(parseJsonFromText(strictRes.text));
      } catch {
        validated = null;
      }
    }

    if (!validated) {
      throw new SystemAIError('[SYSTEM] Could not structure that request. Try rephrasing briefly.', 502);
    }

    if (cacheKey) {
      responseCache.set(cacheKey, {
        data: validated,
        provider,
        model,
        fallbackUsed,
        createdAt: Date.now(),
      });
    }

    userQuota.count += 1;
    userQuota.lastCallAt = Date.now();
    userQuota.lastProvider = {
      provider,
      model,
      answeredAt: new Date().toISOString(),
    };

    return {
      data: validated,
      provider,
      model,
      cached: false,
      fallbackUsed,
      quotaUsed: userQuota.count,
      quotaRemaining: Math.max(0, DAILY_AI_LIMIT - userQuota.count),
      dailyLimit: DAILY_AI_LIMIT,
    };
  } finally {
    userQuota.inFlight = false;
  }
}

export async function callSmartCaptureAI(params: {
  text: string;
  todayKey: string;
  goals: string[];
  hasPartner: boolean;
  partnerName?: string;
  userKey: string;
}): Promise<CallSystemAIResult<SmartCaptureAIResponse>> {
  const cleanText = params.text.trim().slice(0, 500);
  const schema = createSmartCaptureSchema(params.todayKey);
  const calendarRef = buildUpcomingCalendarReference(params.todayKey, 14);
  const goalsRef = params.goals.length > 0 ? params.goals.slice(0, 8).join('; ') : 'None';
  const partnerNote = params.hasPartner
    ? `User is paired with partner "${params.partnerName || 'Partner'}". Route clearly shared/couple tasks (e.g., "with partner", "date night", "together", "shared") to partnerTasks.`
    : 'User has no paired partner; keep partnerTasks empty.';

  const system =
    'You are a fast structured command parser for a daily quest, habit, goal, and shift-rota app. Output strict valid JSON matching the schema. No emojis, no filler.';
  const userPrompt = `Today is ${params.todayKey}. Upcoming dates: ${calendarRef}.
Active goals: ${goalsRef}.
${partnerNote}
User input: "${cleanText}"

Classify every distinct actionable item in the input into:
- quests: one-off tasks/sessions with resolved YYYY-MM-DD dateKey (default ${params.todayKey}), difficulty (E=5-15m, D=15-30m, C=30-45m, B=45-60m, A=60m+), minutes, category, and optional matching goalTitle from Active goals.
- habits: recurring routines ("every day", "daily", "weekdays", "weekends") with cadence. Apply Atomic Habits Two-Minute Rule: keep new habit difficulty E or D unless the user specifies an intense duration, so the habit stays low-friction and sustainable.
- shifts: work/medical rota mentions ("24h call", "on call", "night shift", "post-call", "day off", "clinic shift") with resolved YYYY-MM-DD dateKey and shiftType. If "24h call" on date D, also add post_call on ${addDaysToIso(params.todayKey, 1)} style D+1 ONLY if not already specified.
- goals: multi-day objectives with targetDays and dailyMinutes (only when clearly a multi-week goal, not a single task).
- partnerTasks: shared tasks with partner (only if paired).
Return JSON only.`;

  return runStructuredSmartAI({
    task: 'capture',
    system,
    userPrompt,
    schema,
    maxTokens: 520,
    tier: 'fast',
    thinkingLevel: 'minimal',
    cacheable: true,
    userKey: params.userKey,
  });
}

function formatCompactUpcomingDays(
  days: Array<{
    dateKey: string;
    dayLabel: string;
    shiftLabel: string;
    freeMinutes: number;
    existingTaskCount: number;
  }>
): string {
  if (days.length === 0) return 'None';
  return days
    .map((d) => `${d.dateKey}(${d.dayLabel})|${d.shiftLabel}|${d.freeMinutes}m free|${d.existingTaskCount} tasks`)
    .join('\n');
}

export async function callLightenDayAI(params: {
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
  userKey: string;
}): Promise<CallSystemAIResult<LightenDayAIResponse>> {
  const validIds = new Set(params.pendingTasks.map((t) => t.id));
  const futureDates = params.upcomingDays.map((d) => d.dateKey);
  const schema = createLightenDaySchema(validIds, futureDates);

  const energyDesc =
    params.energyLevel === 'post_call'
      ? 'Post-call recovery — protect sleep, keep at most 1 tiny 10-15m anchor, defer heavy blocks.'
      : params.energyLevel === 'exhausted'
        ? 'Low energy / exhausted — shrink 1-2 essential items to 10-15m E/D rank, defer heavy work to high-capacity days.'
        : 'Packed schedule — keep 1-2 quick wins today and defer non-urgent heavy quests to upcoming lighter days.';

  const pendingLines = params.pendingTasks
    .map(
      (t) =>
        `${t.id}|${t.difficulty}|${t.category}${t.isHabit ? '|habit' : ''}${t.isGoalTask ? '|goal' : ''}|${t.title}`
    )
    .join('\n');

  const system =
    'You are a pragmatic daily schedule triager grounded in Atomic Habits (Two-Minute Rule & Never Miss Twice) and Tiny Habits (B = MAP). When energy is low or post-call, protect sleep and identity momentum by shrinking 1-2 essential items into a 2-to-10 minute E-rank gateway version and deferring heavy blocks to high-capacity days. Output strict valid JSON only. No emojis.';
  const userPrompt = `Today: ${params.todayKey} (${params.todayShiftLabel}).
User state: ${energyDesc}

Pending tasks (id|rank|cat|title):
${pendingLines || 'None'}

Upcoming 7 days (date|shift|free|tasks):
${formatCompactUpcomingDays(params.upcomingDays)}

Rules:
- Put every task ID in EXACTLY ONE of: keepIds, deferrals, or shrinks.
- Two-Minute Rule & Never Miss Twice: shrink 1-2 core habits/quests into tiny 2-10m E-rank gateway reps.
- Defer heavy (C/B/A/S) tasks to high-free-minute dates above. Crisp reasons (<10 words).
Return JSON only.`;

  return runStructuredSmartAI({
    task: 'lighten_day',
    system,
    userPrompt,
    schema,
    maxTokens: 520,
    tier: 'fast',
    thinkingLevel: 'minimal',
    cacheable: true,
    userKey: params.userKey,
  });
}

// ============================================================================
// Deep AI Co-Pilot, Daily Planner, Calendar Auto-Scheduler, Coach & Voice
// ============================================================================

let cachedAudioAiClient: GoogleGenAI | null = null;
let cachedAudioAiKey = '';

function getAudioGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim() || '';
  if (!key || !hasUsableGeminiKey()) return null;
  if (!cachedAudioAiClient || cachedAudioAiKey !== key) {
    cachedAudioAiClient = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedAudioAiKey = key;
  }
  return cachedAudioAiClient;
}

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

export interface CoPilotAIResponse {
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

export interface DailyPlanAIResponse {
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

export interface AutoScheduleAIResponse {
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

export interface CoachInsightsAIResponse {
  insights: CoachInsightItem[];
}

const VALID_ACTION_TYPES = new Set<CoPilotActionType>([
  'create_task',
  'move_task',
  'shrink_task',
  'split_task',
  'delete_task',
  'create_habit',
  'update_habit',
  'paint_shift',
  'create_goal',
  'create_partner_task',
]);

function sanitizeProposedAction(
  raw: unknown,
  todayKey: string,
  validTaskIds: Set<string>,
  validHabitIds: Set<string>
): CoPilotProposedAction | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const type = String(o.type ?? '').trim() as CoPilotActionType;
  if (!VALID_ACTION_TYPES.has(type)) return null;

  const cleanDate =
    typeof o.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.dateKey.trim())
      ? o.dateKey.trim()
      : todayKey;
  const rawDiff = String(o.difficulty ?? 'D').toUpperCase();
  const difficulty: 'E' | 'D' | 'C' | 'B' | 'A' =
    rawDiff === 'E' || rawDiff === 'D' || rawDiff === 'C' || rawDiff === 'B' || rawDiff === 'A'
      ? rawDiff
      : 'D';
  const rawCat = String(o.category ?? 'Other').trim();
  const category: CoPilotProposedAction['category'] =
    rawCat === 'Study' ||
    rawCat === 'Fitness' ||
    rawCat === 'Work' ||
    rawCat === 'Health' ||
    rawCat === 'Personal'
      ? rawCat
      : 'Other';
  const minutes = Math.max(5, Math.min(240, Math.round(Number(o.minutes ?? 25)) || 25));
  const title = stripEmojis(String(o.title ?? '')).trim().slice(0, 120);
  const label = stripEmojis(String(o.label ?? '')).trim().slice(0, 110);
  const reason = stripEmojis(String(o.reason ?? '')).trim().slice(0, 110) || undefined;
  const taskId = typeof o.taskId === 'string' ? o.taskId.trim() : '';
  const habitId = typeof o.habitId === 'string' ? o.habitId.trim() : '';

  if (type === 'move_task' || type === 'shrink_task' || type === 'split_task' || type === 'delete_task') {
    if (!taskId || !validTaskIds.has(taskId)) return null;
  }
  if (type === 'update_habit') {
    if (!habitId || !validHabitIds.has(habitId)) return null;
  }
  if (
    (type === 'create_task' ||
      type === 'create_habit' ||
      type === 'create_goal' ||
      type === 'create_partner_task') &&
    !title
  ) {
    return null;
  }

  const out: CoPilotProposedAction = {
    type,
    label: label || title || `Apply ${type.replace('_', ' ')}`,
    ...(reason ? { reason } : {}),
  };

  if (taskId) out.taskId = taskId;
  if (habitId) out.habitId = habitId;
  if (title) out.title = title;
  out.dateKey = cleanDate;
  out.difficulty = difficulty;
  out.minutes = minutes;
  out.category = category;

  if (typeof o.goalTitle === 'string' && o.goalTitle.trim()) {
    out.goalTitle = stripEmojis(o.goalTitle).trim().slice(0, 80);
  }
  if (o.cadence === 'daily' || o.cadence === 'weekdays' || o.cadence === 'weekends') {
    out.cadence = o.cadence;
  }
  if (
    o.shiftPolicy === 'always' ||
    o.shiftPolicy === 'skip_call_24h' ||
    o.shiftPolicy === 'light_on_post_call'
  ) {
    out.shiftPolicy = o.shiftPolicy;
  }
  if (
    o.timeOfDay === 'morning' ||
    o.timeOfDay === 'afternoon' ||
    o.timeOfDay === 'evening' ||
    o.timeOfDay === 'anytime'
  ) {
    out.timeOfDay = o.timeOfDay;
  }
  if (typeof o.paused === 'boolean') {
    out.paused = o.paused;
  }
  if (
    o.shiftType === 'normal_work' ||
    o.shiftType === 'call_24h' ||
    o.shiftType === 'night' ||
    o.shiftType === 'post_call' ||
    o.shiftType === 'day_off'
  ) {
    out.shiftType = o.shiftType;
  } else if (type === 'paint_shift') {
    return null;
  }
  if (typeof o.targetDays === 'number' && Number.isFinite(o.targetDays)) {
    out.targetDays = Math.max(7, Math.min(365, Math.round(o.targetDays)));
  }
  if (typeof o.timeSlotLabel === 'string' && o.timeSlotLabel.trim()) {
    out.timeSlotLabel = stripEmojis(o.timeSlotLabel).trim().slice(0, 32);
  }
  if (type === 'split_task' && Array.isArray(o.splitParts)) {
    const parts = o.splitParts
      .slice(0, 4)
      .map((p) => {
        if (!p || typeof p !== 'object') return null;
        const po = p as Record<string, unknown>;
        const pTitle = stripEmojis(String(po.title ?? '')).trim().slice(0, 100);
        const pDate =
          typeof po.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(po.dateKey.trim())
            ? po.dateKey.trim()
            : cleanDate;
        const pDiffRaw = String(po.difficulty ?? 'D').toUpperCase();
        const pDiff: 'E' | 'D' | 'C' = pDiffRaw === 'E' || pDiffRaw === 'C' ? pDiffRaw : 'D';
        if (!pTitle) return null;
        return { title: pTitle, dateKey: pDate, difficulty: pDiff };
      })
      .filter((x): x is { title: string; dateKey: string; difficulty: 'E' | 'D' | 'C' } => Boolean(x));
    if (parts.length < 2) return null;
    out.splitParts = parts;
  }

  return out;
}

const COPILOT_ACTION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      enum: [
        'create_task',
        'move_task',
        'shrink_task',
        'split_task',
        'delete_task',
        'create_habit',
        'update_habit',
        'paint_shift',
        'create_goal',
        'create_partner_task',
      ],
    },
    label: { type: 'string' },
    reason: { type: 'string' },
    taskId: { type: 'string' },
    habitId: { type: 'string' },
    title: { type: 'string' },
    dateKey: { type: 'string' },
    difficulty: { type: 'string', enum: ['E', 'D', 'C', 'B', 'A'] },
    minutes: { type: 'number' },
    category: { type: 'string', enum: ['Study', 'Fitness', 'Work', 'Health', 'Personal', 'Other'] },
    goalTitle: { type: 'string' },
    cadence: { type: 'string', enum: ['daily', 'weekdays', 'weekends'] },
    shiftPolicy: { type: 'string', enum: ['always', 'skip_call_24h', 'light_on_post_call'] },
    timeOfDay: { type: 'string', enum: ['morning', 'afternoon', 'evening', 'anytime'] },
    paused: { type: 'boolean' },
    shiftType: { type: 'string', enum: ['normal_work', 'call_24h', 'night', 'post_call', 'day_off'] },
    targetDays: { type: 'number' },
    timeSlotLabel: { type: 'string' },
    splitParts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          dateKey: { type: 'string' },
          difficulty: { type: 'string', enum: ['E', 'D', 'C'] },
        },
        required: ['title', 'dateKey', 'difficulty'],
      },
    },
  },
  required: ['type', 'label'],
};

export async function callCoPilotAI(params: {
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
  userKey: string;
}): Promise<CallSystemAIResult<CoPilotAIResponse>> {
  const validTaskIds = new Set(params.tasks.map((t) => t.id));
  const validHabitIds = new Set(params.habits.map((h) => h.id));

  const schema: SystemAISchema<CoPilotAIResponse> = {
    name: 'copilot_response',
    jsonHint:
      '{"reply":"2-3 crisp sentences","actions":[{"type":"create_task|move_task|shrink_task|split_task|delete_task|create_habit|update_habit|paint_shift|create_goal|create_partner_task","label":"short action label","reason":"why","taskId":"existing id if editing","habitId":"existing id if updating habit","title":"title","dateKey":"YYYY-MM-DD","difficulty":"E|D|C|B|A","minutes":20,"category":"Study|Fitness|Work|Health|Personal|Other","cadence":"daily|weekdays|weekends","shiftPolicy":"always|skip_call_24h|light_on_post_call","timeOfDay":"morning|afternoon|evening|anytime","shiftType":"normal_work|call_24h|night|post_call|day_off","targetDays":30,"timeSlotLabel":"Morning · 20m","splitParts":[{"title":"Part 1","dateKey":"YYYY-MM-DD","difficulty":"D"}]}],"followUpSuggestions":["chip 1","chip 2"]}',
    jsonSchema: {
      type: 'object',
      properties: {
        reply: { type: 'string' },
        actions: { type: 'array', items: COPILOT_ACTION_JSON_SCHEMA },
        followUpSuggestions: { type: 'array', items: { type: 'string' } },
      },
      required: ['reply', 'actions', 'followUpSuggestions'],
    },
    validate: (raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      const reply = stripEmojis(String(obj.reply ?? '')).trim().slice(0, 700);
      if (!reply) return null;
      const actions = Array.isArray(obj.actions)
        ? obj.actions
            .slice(0, 12)
            .map((a) => sanitizeProposedAction(a, params.todayKey, validTaskIds, validHabitIds))
            .filter((x): x is CoPilotProposedAction => Boolean(x))
        : [];
      const followUpSuggestions = Array.isArray(obj.followUpSuggestions)
        ? obj.followUpSuggestions
            .slice(0, 3)
            .map((s) => stripEmojis(String(s ?? '')).trim().slice(0, 48))
            .filter(Boolean)
        : [];
      return { reply, actions, followUpSuggestions };
    },
  };

  const recentHistory = params.history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'AI'}: ${m.text.slice(0, 180)}`)
    .join('\n');

  const compactTasks =
    params.tasks
      .map(
        (t) =>
          `${t.id}|${t.scheduledDate}|${t.difficulty}|${t.minutes ?? 30}m${t.completed ? '|done' : ''}${t.isHabit ? '|habit' : ''}${t.goalTitle ? `|goal:${t.goalTitle}` : ''}|${t.title}`
      )
      .join('\n') || 'None';
  const compactHabits =
    params.habits
      .map(
        (h) =>
          `${h.id}|${h.difficulty}|${h.scheduleLabel}|${h.shiftPolicy}|${h.timeOfDay ?? 'anytime'}|7d:${h.completed7d}${h.paused ? '|paused' : ''}|${h.title}`
      )
      .join('\n') || 'None';
  const compactGoals =
    params.goals
      .map((g) => `${g.title} (${g.category}, ${g.progressPct}%${g.paused ? ', paused' : ''})`)
      .join('; ') || 'None';

  const calendarRef = buildUpcomingCalendarReference(params.todayKey, 14);
  const useHeliumDeep = shouldElevateCoPilotToHelium(params.message);
  const system = `You are ARISE AI Co-Pilot, a sharp, warm personal planner and evidence-based habit coach for shift workers. Answer concisely (2-3 short sentences, no emojis, no filler).
${BEHAVIORAL_SCIENCE_PLAYBOOK}
For habits, apply Habit Stacking (explicit anchor cue), Two-Minute Rule (E/D gateway), Never Miss Twice, and shiftPolicy (skip_call_24h or light_on_post_call). Populate actions using ONLY real taskId/habitId values from context; the user previews before applying.`;

  const userPrompt = `Today: ${params.todayKey} (${params.todayShiftLabel}, ${params.todayFreeMinutes}m free) | Tab: ${params.activeTab} | Partner: ${params.hasPartner ? params.partnerName || 'Partner' : 'No'}
Dates: ${calendarRef}

Upcoming 14d (date|shift|free|tasks):
${formatCompactUpcomingDays(params.upcomingDays)}

Tasks (id|date|rank|mins|title):
${compactTasks}

Habits (id|rank|cadence|policy|time|7d|title):
${compactHabits}

Goals: ${compactGoals}
${recentHistory ? `\nHistory:\n${recentHistory}` : ''}
Request: "${params.message.trim().slice(0, 600)}"

Rules:
- Only include actions clearly requested/implied. Never invent taskId or habitId.
- move_task: pick YYYY-MM-DD with good freeMinutes + optional timeSlotLabel.
- shrink_task: smaller Two-Minute Rule title + lower rank (E/D/C).
- split_task: 2-3 spaced splitParts across suitable dates.
- create_habit/update_habit: anchor cue in reason, realistic timeOfDay, shiftPolicy when on call/nights.
- 2-3 crisp followUpSuggestions (<6 words each). Return strict JSON only.`;

  return runStructuredSmartAI({
    task: 'copilot',
    system,
    userPrompt,
    schema,
    maxTokens: 900,
    tier: useHeliumDeep ? 'helium' : 'fast',
    thinkingLevel: 'minimal',
    userKey: params.userKey,
  });
}

export async function callDailyPlanAI(params: {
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
  userKey: string;
}): Promise<CallSystemAIResult<DailyPlanAIResponse>> {
  const validTaskIds = new Set(params.pendingTasks.map((t) => t.id));
  const validFutureDates = new Set(params.upcomingDays.map((d) => d.dateKey));

  const schema: SystemAISchema<DailyPlanAIResponse> = {
    name: 'daily_plan',
    jsonHint:
      '{"summary":"1-sentence plan","blocks":[{"taskId":"id","period":"morning|afternoon|evening","timeSlotLabel":"07:15 · Pre-shift","reason":"concise cue reason"}],"deferrals":[{"taskId":"id","newDateKey":"YYYY-MM-DD","reason":"overflow reason"}]}',
    jsonSchema: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        blocks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              taskId: { type: 'string' },
              period: { type: 'string', enum: ['morning', 'afternoon', 'evening'] },
              timeSlotLabel: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['taskId', 'period', 'timeSlotLabel', 'reason'],
          },
        },
        deferrals: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              taskId: { type: 'string' },
              newDateKey: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['taskId', 'newDateKey', 'reason'],
          },
        },
      },
      required: ['summary', 'blocks', 'deferrals'],
    },
    validate: (raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      const seen = new Set<string>();
      const blocks: DailyPlanBlock[] = [];
      const deferrals: DailyPlanDeferral[] = [];

      if (Array.isArray(obj.blocks)) {
        for (const item of obj.blocks) {
          if (!item || typeof item !== 'object') continue;
          const o = item as Record<string, unknown>;
          const taskId = String(o.taskId ?? '').trim();
          if (!validTaskIds.has(taskId) || seen.has(taskId)) continue;
          const period =
            o.period === 'morning' || o.period === 'afternoon' || o.period === 'evening'
              ? o.period
              : 'afternoon';
          const timeSlotLabel =
            stripEmojis(String(o.timeSlotLabel ?? '')).trim().slice(0, 32) ||
            (period === 'morning' ? 'Morning' : period === 'evening' ? 'Evening' : 'Afternoon');
          const reason =
            stripEmojis(String(o.reason ?? '')).trim().slice(0, 90) || 'Fits today shift window.';
          seen.add(taskId);
          blocks.push({ taskId, period, timeSlotLabel, reason });
        }
      }

      if (Array.isArray(obj.deferrals)) {
        for (const item of obj.deferrals) {
          if (!item || typeof item !== 'object') continue;
          const o = item as Record<string, unknown>;
          const taskId = String(o.taskId ?? '').trim();
          const newDateKey = String(o.newDateKey ?? '').trim();
          if (!validTaskIds.has(taskId) || seen.has(taskId)) continue;
          if (!validFutureDates.has(newDateKey)) continue;
          const reason =
            stripEmojis(String(o.reason ?? '')).trim().slice(0, 90) ||
            'Over today capacity; moved to lighter day.';
          seen.add(taskId);
          deferrals.push({ taskId, newDateKey, reason });
        }
      }

      // Ensure any unplaced pending task gets a sensible slot
      for (const t of params.pendingTasks) {
        if (!seen.has(t.id)) {
          blocks.push({
            taskId: t.id,
            period: 'afternoon',
            timeSlotLabel: 'Flexible window',
            reason: 'Fits remaining focus window.',
          });
        }
      }

      const summary =
        stripEmojis(String(obj.summary ?? '')).trim().slice(0, 150) ||
        `Scheduled ${blocks.length} items around your ${params.todayShiftLabel} window.`;

      return { summary, blocks, deferrals };
    },
  };

  const pendingLines = params.pendingTasks
    .map(
      (t) =>
        `${t.id}|${t.difficulty}|${t.minutes}m${t.isHabit ? '|habit' : ''}${t.timeOfDay ? `|${t.timeOfDay}` : ''}${t.goalTitle ? `|goal:${t.goalTitle}` : ''}|${t.title}`
    )
    .join('\n');

  const system = `You are a shift-aware daily planner grounded in Implementation Intentions (Gollwitzer) and Atomic Habits (Habit Stacking & energy alignment). Assign pending tasks to Morning, Afternoon, or Evening blocks anchored to daily cues (e.g. pre-shift, after coffee, post-shift unwind) respecting shift & free minutes. Defer only true overflow. Output strict valid JSON only. No emojis.`;
  const userPrompt = `Today: ${params.todayKey} | Shift: ${params.todayShiftLabel} | Free: ${params.todayFreeMinutes}m | Sleep: ${params.sleepStart}-${params.sleepEnd}

Pending today (id|rank|mins|title):
${pendingLines || 'None'}

Upcoming days (for overflow only if total mins > ${params.todayFreeMinutes}m):
${formatCompactUpcomingDays(params.upcomingDays)}

Rules:
- Put every taskId in either blocks OR deferrals (never both).
- Concrete cue in timeSlotLabel (<28 chars, e.g. "07:15 · Pre-shift", "18:30 · Post-shift").
- Respect habit timeOfDay & stack onto natural transitions. Crisp reasons (<12 words).
Return strict JSON only.`;

  return runStructuredSmartAI({
    task: 'daily_plan',
    system,
    userPrompt,
    schema,
    maxTokens: 850,
    tier: 'helium',
    thinkingLevel: 'minimal',
    cacheable: true,
    userKey: params.userKey,
  });
}

export async function callAutoScheduleAI(params: {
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
  userKey: string;
}): Promise<CallSystemAIResult<AutoScheduleAIResponse>> {
  const taskById = new Map(params.tasks.map((t) => [t.id, t]));
  const validDates = new Set(params.upcomingDays.map((d) => d.dateKey));

  const schema: SystemAISchema<AutoScheduleAIResponse> = {
    name: 'auto_schedule',
    jsonHint: '{"summary":"...","moves":[{"taskId":"...","fromDate":"...","toDate":"...","timeSlotLabel":"...","reason":"..."}]}',
    jsonSchema: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        moves: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              taskId: { type: 'string' },
              toDate: { type: 'string' },
              timeSlotLabel: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['taskId', 'toDate', 'timeSlotLabel', 'reason'],
          },
        },
      },
      required: ['summary', 'moves'],
    },
    validate: (raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      const seen = new Set<string>();
      const moves: AutoScheduleMove[] = [];

      if (Array.isArray(obj.moves)) {
        for (const item of obj.moves.slice(0, 20)) {
          if (!item || typeof item !== 'object') continue;
          const o = item as Record<string, unknown>;
          const taskId = String(o.taskId ?? '').trim();
          const toDate = String(o.toDate ?? '').trim();
          const orig = taskById.get(taskId);
          if (!orig || orig.pinned || orig.isHabit || seen.has(taskId)) continue;
          if (!validDates.has(toDate) || toDate === orig.scheduledDate) continue;
          seen.add(taskId);
          moves.push({
            taskId,
            fromDate: orig.scheduledDate,
            toDate,
            timeSlotLabel:
              stripEmojis(String(o.timeSlotLabel ?? '')).trim().slice(0, 32) || 'Flexible block',
            reason:
              stripEmojis(String(o.reason ?? '')).trim().slice(0, 100) ||
              'Better fit for shift capacity.',
          });
        }
      }

      const summary =
        stripEmojis(String(obj.summary ?? '')).trim().slice(0, 160) ||
        (moves.length > 0
          ? `Optimized ${moves.length} tasks around your upcoming shift rota.`
          : 'Your upcoming schedule already fits your shift capacity well.');

      return { summary, moves };
    },
  };

  const taskLines =
    params.tasks
      .map(
        (t) =>
          `${t.id}|${t.scheduledDate}|${t.difficulty}|${t.minutes}m${t.pinned ? '|pinned' : ''}${t.isHabit ? '|habit' : ''}${t.goalTitle ? `|goal:${t.goalTitle}` : ''}|${t.title}`
      )
      .join('\n') || 'None';

  const system = `You are a shift-aware weekly calendar auto-scheduler grounded in Spaced Practice (Bjork/Roediger) and Energy Management. Move overdue tasks and heavy quests off 24h call, night, post-call, or overloaded days onto upcoming high-capacity days—spacing study evenly instead of cramming. Never move pinned tasks or habits. Output strict JSON only. No emojis.`;
  const userPrompt = `Today: ${params.todayKey}.

Upcoming 14d (date|shift|free|tasks):
${formatCompactUpcomingDays(params.upcomingDays)}

Pending tasks (id|date|rank|mins|flags|title):
${taskLines}

Rules:
- Only propose moves that genuinely improve balance (overdue, heavy C/B/A/S on call/post-call/night, or overloaded days).
- Never move pinned or habit tasks.
- Space study/goal work evenly across high freeMinutes days. Crisp reasons (<12 words).
Return strict JSON only.`;

  return runStructuredSmartAI({
    task: 'auto_schedule',
    system,
    userPrompt,
    schema,
    maxTokens: 900,
    tier: 'helium',
    thinkingLevel: 'minimal',
    cacheable: true,
    userKey: params.userKey,
  });
}

export async function callCoachInsightsAI(params: {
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
  userKey: string;
}): Promise<CallSystemAIResult<CoachInsightsAIResponse>> {
  const validTaskIds = new Set(params.overdueTasks.map((t) => t.id));
  const validHabitIds = new Set(params.habits.map((h) => h.id));

  const schema: SystemAISchema<CoachInsightsAIResponse> = {
    name: 'coach_insights',
    jsonHint:
      '{"insights":[{"id":"insight_1","title":"Short title","observation":"Specific 1-sentence data observation","recommendation":"Actionable suggestion naming method (Two-Minute Rule/Habit Stacking/Never Miss Twice/Tiny Habits B=MAP/WOOP)","fixAction":{"type":"update_habit|move_task|shrink_task","label":"One-tap fix label","habitId":"exact habit id","taskId":"exact task id","difficulty":"E|D|C","timeOfDay":"morning|afternoon|evening|anytime","shiftPolicy":"always|skip_call_24h|light_on_post_call","dateKey":"YYYY-MM-DD","title":"optional smaller title"}}]}',
    jsonSchema: {
      type: 'object',
      properties: {
        insights: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              observation: { type: 'string' },
              recommendation: { type: 'string' },
              fixAction: COPILOT_ACTION_JSON_SCHEMA,
            },
            required: ['id', 'title', 'observation', 'recommendation'],
          },
        },
      },
      required: ['insights'],
    },
    validate: (raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (!Array.isArray(obj.insights)) return null;
      const insights: CoachInsightItem[] = [];
      for (const item of obj.insights.slice(0, 3)) {
        if (!item || typeof item !== 'object') continue;
        const o = item as Record<string, unknown>;
        const title = stripEmojis(String(o.title ?? '')).trim().slice(0, 84);
        const observation = stripEmojis(String(o.observation ?? '')).trim().slice(0, 220);
        const recommendation = stripEmojis(String(o.recommendation ?? '')).trim().slice(0, 220);
        if (!title || !observation || !recommendation) continue;
        const id =
          String(o.id ?? '')
            .replace(/[^a-zA-Z0-9_-]/g, '')
            .slice(0, 32) || `insight_${insights.length + 1}`;
        const fixAction = o.fixAction
          ? sanitizeProposedAction(o.fixAction, params.todayKey, validTaskIds, validHabitIds) ??
            undefined
          : undefined;
        insights.push({ id, title, observation, recommendation, ...(fixAction ? { fixAction } : {}) });
      }
      return { insights };
    },
  };

  const habitLines =
    params.habits
      .map(
        (h) =>
          `${h.id}|${h.difficulty}|${h.shiftPolicy}|${h.timeOfDay ?? 'anytime'}|done7d:${h.completed7d}|miss7d:${h.missed7d}${h.paused ? '|paused' : ''}|${h.title}`
      )
      .join('\n') || 'None';
  const overdueLines =
    params.overdueTasks
      .map((t) => `${t.id}|${t.scheduledDate}|${t.difficulty}|${t.title}`)
      .join('\n') || 'None';

  const system = `You are an evidence-based behavioral habit coach.
${BEHAVIORAL_SCIENCE_PLAYBOOK}
Inspect the user 14-day history and return 1-3 specific, scientifically grounded adjustments.
- Name the method in recommendation ("Two-Minute Rule", "Habit Stacking", "Never Miss Twice", "Tiny Habits B=MAP", or "WOOP If-Then Plan").
- Attach a one-tap fixAction using exact habitId/taskId values whenever possible (update_habit to shrink difficulty to E/D, anchor timeOfDay, or set shiftPolicy; or move_task/shrink_task on overdue items).
- Keep observation & recommendation crisp (<180 chars each, complete sentences). No emojis. Strict JSON only.`;
  const userPrompt = `Today: ${params.todayKey} | 14d rate: ${params.completionRate14d}% | Streak: ${params.streak}d | Missed14d: ${params.missedCount14d}
Call/night dates: ${params.upcomingCallDays.join(', ') || 'None'}

Habits (id|rank|policy|time|done7d|miss7d|title):
${habitLines}

Overdue tasks (id|date|rank|title):
${overdueLines}

Return 1-3 concrete, data-backed coaching suggestions with executable fixAction using exact IDs above. Strict JSON only.`;

  return runStructuredSmartAI({
    task: 'coach_insights',
    system,
    userPrompt,
    schema,
    maxTokens: 900,
    tier: 'helium',
    thinkingLevel: 'minimal',
    cacheable: true,
    userKey: params.userKey,
  });
}

export async function transcribeVoiceWithGemini(params: {
  audioBase64: string;
  mimeType: string;
  userKey: string;
}): Promise<{ transcript: string; model: string }> {
  const audioClient = getAudioGeminiClient();
  if (!audioClient) {
    throw new SystemAIError(
      '[SYSTEM] Voice transcription requires GEMINI_API_KEY configured on the server.',
      503
    );
  }
  const userQuota = getOrResetUserQuota(params.userKey);
  if (userQuota.count >= DAILY_AI_LIMIT) {
    throw new SystemAIError('[SYSTEM] Daily AI quota reached.', 429, { quotaExceeded: true });
  }

  const cleanMime = params.mimeType.split(';')[0].trim().toLowerCase();
  const allowedMimes = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/ogg',
    'audio/aac',
    'audio/m4a',
  ]);
  const safeMime = allowedMimes.has(cleanMime) ? cleanMime : 'audio/webm';

  try {
    const interaction = await audioClient.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: params.audioBase64,
          mime_type: safeMime,
        },
        {
          type: 'text',
          text: 'Transcribe the spoken words accurately into clean plain text. Return only the transcript with no commentary.',
        },
      ],
      store: false,
    });
    const transcript = (interaction.output_text ?? '').trim().slice(0, 600);
    if (!transcript) {
      throw new SystemAIError('Could not hear speech clearly. Try speaking closer to the mic.', 422);
    }
    userQuota.count += 1;
    userQuota.lastCallAt = Date.now();
    return { transcript, model: 'gemini-3.5-transcribe' };
  } catch (err) {
    if (err instanceof SystemAIError) throw err;
    throw formatActionableGeminiError(err);
  }
}
