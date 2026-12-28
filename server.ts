import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  BREAKDOWN_SCHEMA,
  BRIEFING_SCHEMA,
  callAutoScheduleAI,
  callCoachInsightsAI,
  callCoPilotAI,
  callDailyPlanAI,
  callLightenDayAI,
  callSmartCaptureAI,
  callSystemAI,
  CLARIFY_SCHEMA,
  compactSystemContext,
  type CompactSystemContext,
  computeEodDifficultyChange,
  transcribeVoiceWithGemini,
  EVALUATION_SCHEMA,
  getAIStatusForUser,
  getMaxTokensForTask,
  GOAL_LOOKUP_SCHEMA,
  MONTHLY_EVALUATION_SCHEMA,
  PENALTY_TASK_SCHEMA,
  type PlanProvenance,
  shouldRunGoalFactLookup,
  SYSTEM_PERSONA_PROMPT,
  SystemAIError,
  type SystemAITask,
  WEEKLY_EVALUATION_SCHEMA,
} from './server/systemAI.ts';
import { getVerifiedQuestionBankSystems } from './src/lib/goalPlannerUtils.ts';
import {
  dispatchDuePushNotifications,
  ensureVapidConfigured,
  removePushSubscription,
  rotatePushSubscription,
  sanitizeScheduleInput,
  startPushScheduler,
  syncSubscriptionSchedule,
  triggerTestWebPush,
  upsertPushSubscription,
  validatePushSubscriptionInput,
} from './server/pushService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveUserKey(req: express.Request): string {
  const headerId = req.header('x-arise-client-id')?.trim() ?? '';
  const validId = /^[a-zA-Z0-9_-]{6,64}$/.test(headerId) ? headerId : '';
  const ip = (req.ip || req.socket.remoteAddress || 'local').replace(/[^a-zA-Z0-9_.:-]/g, '');
  return validId ? `user:${validId}` : `ip:${ip}`;
}

function handleAIErrorResponse(res: express.Response, error: unknown) {
  if (error instanceof SystemAIError) {
    return res.status(error.status).json({
      error: error.message,
      quotaExceeded: error.quotaExceeded,
      cooldownSeconds: error.cooldownSeconds,
    });
  }
  console.error('System AI unexpected error:', error);
  return res.status(502).json({
    error: '[SYSTEM] Unable to complete AI request right now.',
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);

  // Voice transcription route gets a scoped 6MB body limit while all other routes stay strict at 256KB
  app.post('/api/ai/transcribe', express.json({ limit: '6mb' }), async (req, res) => {
    try {
      const body = (req.body ?? {}) as { audioBase64?: unknown; mimeType?: unknown };
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';
      if (!audioBase64 || audioBase64.length < 100 || audioBase64.length > 7_500_000) {
        return res.status(400).json({ error: 'Audio clip is empty or too large (max ~30s).' });
      }
      const userKey = resolveUserKey(req);
      const result = await transcribeVoiceWithGemini({ audioBase64, mimeType, userKey });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/push/vapid-public-key', (_req, res) => {
    try {
      const { publicKey } = ensureVapidConfigured();
      return res.json({ publicKey });
    } catch (err) {
      console.error('VAPID key error:', err);
      return res.status(500).json({ error: 'Unable to initialize Web Push public key.' });
    }
  });

  app.post('/api/push/subscribe', (req, res) => {
    const body = (req.body ?? {}) as {
      subscription?: unknown;
      schedule?: unknown;
      ownerToken?: unknown;
    };
    const validated = validatePushSubscriptionInput(body.subscription);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error });
    }
    const schedule = sanitizeScheduleInput(body.schedule);
    const { subscriptionId, ownerToken } = upsertPushSubscription({
      subscription: validated.subscription,
      schedule,
      ownerToken: body.ownerToken,
    });
    return res.json({ ok: true, subscribed: true, subscriptionId, ownerToken });
  });

  app.post('/api/push/sync-schedule', (req, res) => {
    const body = (req.body ?? {}) as {
      endpoint?: unknown;
      subscriptionId?: unknown;
      ownerToken?: unknown;
      authKey?: unknown;
      schedule?: unknown;
    };
    const schedule = sanitizeScheduleInput(body.schedule);
    const result = syncSubscriptionSchedule({
      endpoint: body.endpoint,
      subscriptionId: body.subscriptionId,
      ownerToken: body.ownerToken,
      authKey: body.authKey,
      schedule,
    });
    if (!result.ok) {
      return res.status(404).json({ ok: false, error: result.reason });
    }
    return res.json({ ok: true });
  });

  app.post('/api/push/resubscribe', (req, res) => {
    const body = (req.body ?? {}) as {
      oldEndpoint?: unknown;
      oldAuthKey?: unknown;
      newSubscription?: unknown;
    };
    if (typeof body.oldEndpoint !== 'string' || typeof body.oldAuthKey !== 'string') {
      return res.status(400).json({ ok: false, error: 'Missing previous subscription credentials.' });
    }
    const validated = validatePushSubscriptionInput(body.newSubscription);
    if (!validated.ok) {
      return res.status(400).json({ ok: false, error: validated.error });
    }
    const rotated = rotatePushSubscription({
      oldEndpoint: body.oldEndpoint,
      oldAuthKey: body.oldAuthKey,
      newSubscription: validated.subscription,
    });
    if (!rotated.ok) {
      return res.status(404).json({ ok: false, error: 'Previous subscription not found.' });
    }
    return res.json({ ok: true, subscriptionId: rotated.subscriptionId });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const body = (req.body ?? {}) as {
      endpoint?: unknown;
      subscriptionId?: unknown;
      ownerToken?: unknown;
      authKey?: unknown;
    };
    const removed = removePushSubscription({
      endpoint: body.endpoint,
      subscriptionId: body.subscriptionId,
      ownerToken: body.ownerToken,
      authKey: body.authKey,
    });
    return res.json({ ok: true, removed });
  });

  app.post('/api/push/test', async (req, res) => {
    const body = (req.body ?? {}) as {
      endpoint?: unknown;
      subscriptionId?: unknown;
      ownerToken?: unknown;
      authKey?: unknown;
      delaySeconds?: unknown;
    };
    const result = await triggerTestWebPush({
      endpoint: body.endpoint,
      subscriptionId: body.subscriptionId,
      ownerToken: body.ownerToken,
      authKey: body.authKey,
      delaySeconds: body.delaySeconds,
    });
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, error: result.error });
    }
    return res.json(result);
  });

  app.post('/api/push/dispatch-due', async (req, res) => {
    const cronSecret = process.env.PUSH_CRON_SECRET?.trim();
    if (cronSecret) {
      const authHeader = req.header('authorization')?.trim() ?? '';
      if (authHeader !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ error: 'Unauthorized cron trigger.' });
      }
    }
    const stats = await dispatchDuePushNotifications();
    return res.json({ ok: true, ...stats });
  });

  app.get('/api/ai/status', (req, res) => {
    const userKey = resolveUserKey(req);
    return res.json(getAIStatusForUser(userKey));
  });

  app.post('/api/ai/system', async (req, res) => {
    try {
      const { task, context } = (req.body ?? {}) as {
        task?: unknown;
        context?: Partial<CompactSystemContext>;
      };

      const validTasks = new Set<SystemAITask>([
        'breakdown',
        'evaluation',
        'weekly_evaluation',
        'monthly_evaluation',
        'briefing',
        'penalty',
        'penalty_task',
      ]);
      if (typeof task !== 'string' || !validTasks.has(task as SystemAITask)) {
        return res.status(400).json({ error: '[SYSTEM] Unsupported AI task type.' });
      }

      const typedTask = task as SystemAITask;
      const cleanContext = compactSystemContext(context ?? {});
      const userKey = resolveUserKey(req);
      const maxTokens = getMaxTokensForTask(typedTask);

      if (typedTask === 'breakdown') {
        const result = await callSystemAI({
          task: 'breakdown',
          system: SYSTEM_PERSONA_PROMPT,
          context: cleanContext,
          schema: BREAKDOWN_SCHEMA,
          maxTokens,
          userKey,
        });
        return res.json(result);
      }

      if (typedTask === 'evaluation') {
        const result = await callSystemAI({
          task: 'evaluation',
          system: SYSTEM_PERSONA_PROMPT,
          context: cleanContext,
          schema: EVALUATION_SCHEMA,
          maxTokens,
          userKey,
        });
        const deterministicChange = computeEodDifficultyChange(cleanContext);
        return res.json({
          ...result,
          data: {
            ...result.data,
            difficulty_change: deterministicChange,
          },
        });
      }

      if (typedTask === 'weekly_evaluation') {
        const weeklyOnlyContext = compactSystemContext({
          goalTitle: 'Weekly Evaluation',
          deadline: '7 days',
          dailyMinutes: 30,
          todayQuests: [],
          streak: cleanContext.weeklyStats?.bestStreak ?? cleanContext.streak,
          recentLogs: [],
          weeklyStats: cleanContext.weeklyStats,
        });
        const result = await callSystemAI({
          task: 'weekly_evaluation',
          system: SYSTEM_PERSONA_PROMPT,
          context: weeklyOnlyContext,
          schema: WEEKLY_EVALUATION_SCHEMA,
          maxTokens,
          userKey,
        });
        return res.json(result);
      }

      if (typedTask === 'monthly_evaluation') {
        const monthlyOnlyContext = compactSystemContext({
          goalTitle: 'Monthly Evaluation',
          deadline: '30 days',
          dailyMinutes: 30,
          todayQuests: [],
          streak: cleanContext.monthlyStats?.bestStreak ?? cleanContext.streak,
          recentLogs: [],
          monthlyStats: cleanContext.monthlyStats,
          lastMonthStats: cleanContext.lastMonthStats ?? null,
        });
        const result = await callSystemAI({
          task: 'monthly_evaluation',
          system: SYSTEM_PERSONA_PROMPT,
          context: monthlyOnlyContext,
          schema: MONTHLY_EVALUATION_SCHEMA,
          maxTokens,
          userKey,
        });
        return res.json(result);
      }

      if (typedTask === 'penalty_task') {
        const result = await callSystemAI({
          task: 'penalty_task',
          system: SYSTEM_PERSONA_PROMPT,
          context: cleanContext,
          schema: PENALTY_TASK_SCHEMA,
          maxTokens,
          userKey,
        });
        return res.json(result);
      }

      const result = await callSystemAI({
        task: typedTask,
        system: SYSTEM_PERSONA_PROMPT,
        context: cleanContext,
        schema: BRIEFING_SCHEMA,
        maxTokens,
        userKey,
      });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/goals/clarify', async (req, res) => {
    const { goalTitle, category, targetDays, hasPastedOutline, pastedOutlineCount } = req.body ?? {};
    const cleanTitle = typeof goalTitle === 'string' ? goalTitle.trim() : '';
    const cleanCategory = typeof category === 'string' ? category.trim() : 'Skill';
    const days =
      typeof targetDays === 'number' && Number.isFinite(targetDays)
        ? Math.min(365, Math.max(1, Math.round(targetDays)))
        : 14;

    if (!cleanTitle || cleanTitle.length > 120) {
      return res.status(400).json({ error: 'Goal title must be between 1 and 120 characters.' });
    }

    const userKey = resolveUserKey(req);
    try {
      const context = compactSystemContext({
        goalTitle: cleanTitle,
        category: cleanCategory,
        targetDays: days,
        deadline: `${days} days`,
        dailyMinutes: 30,
        hasPastedOutline: Boolean(hasPastedOutline),
        pastedOutlineCount: typeof pastedOutlineCount === 'number' ? pastedOutlineCount : 0,
      });

      const result = await callSystemAI({
        task: 'clarify',
        system:
          'You are a concise goal-planning assistant. Output valid JSON only matching the requested schema. No emojis or commentary.',
        context,
        schema: CLARIFY_SCHEMA,
        maxTokens: getMaxTokensForTask('clarify'),
        userKey,
      });

      const statusSnap = getAIStatusForUser(userKey);
      return res.json({
        questions: result.data.questions,
        fallbackQuestionsUsed: false,
        provider: result.provider,
        model: result.model,
        cached: result.cached,
        fallbackUsed: result.fallbackUsed,
        ...statusSnap,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to generate tailored questions.';
      const statusSnap = getAIStatusForUser(userKey);
      return res.json({
        questions: null,
        fallbackQuestionsUsed: true,
        diagnostic: message,
        ...statusSnap,
      });
    }
  });

  app.post('/api/goals/lookup', async (req, res) => {
    try {
      const { goalTitle } = req.body ?? {};
      const cleanTitle = typeof goalTitle === 'string' ? goalTitle.trim() : '';
      if (!cleanTitle || cleanTitle.length > 120) {
        return res.status(400).json({ error: 'Goal title must be between 1 and 120 characters.' });
      }

      const userKey = resolveUserKey(req);
      const verifiedBank = getVerifiedQuestionBankSystems(cleanTitle);
      if (verifiedBank) {
        const statusSnap = getAIStatusForUser(userKey);
        return res.json({
          shouldLookup: true,
          status: 'verified',
          reason: 'verified_qbank_taxonomy',
          sources: [],
          outline_items: verifiedBank.systems,
          fact: {
            item_name: verifiedBank.bankLabel,
            unit_name: 'questions',
            total_units: 4000,
            typical_minutes_per_unit: 1.5,
            source: verifiedBank.source,
            confidence: 'high',
            outline_items: verifiedBank.systems,
            status: 'verified',
          },
          cached: true,
          ...statusSnap,
        });
      }

      const heuristic = shouldRunGoalFactLookup(cleanTitle);
      if (!heuristic.shouldLookup) {
        const statusSnap = getAIStatusForUser(userKey);
        return res.json({
          shouldLookup: false,
          status: 'skipped',
          reason: heuristic.reason,
          fact: null,
          sources: [],
          outline_items: [],
          cached: false,
          ...statusSnap,
        });
      }

      const context = compactSystemContext({
        goalTitle: cleanTitle,
      });

      const result = await callSystemAI({
        task: 'lookup',
        context,
        schema: GOAL_LOOKUP_SCHEMA,
        maxTokens: getMaxTokensForTask('lookup'),
        userKey,
      });

      const statusSnap = getAIStatusForUser(userKey);
      return res.json({
        shouldLookup: true,
        status: result.data.status,
        reason: result.data.reason ?? heuristic.reason,
        diagnostic: result.data.diagnostic,
        sources: result.data.sources ?? [],
        outline_items: result.data.outline_items ?? [],
        fact: result.data.found ? result.data : null,
        provider: result.provider,
        model: result.model,
        cached: result.cached,
        fallbackUsed: result.fallbackUsed,
        ...statusSnap,
      });
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/goals/breakdown', async (req, res) => {
    try {
      const {
        goalTitle,
        category,
        targetDays,
        deadline,
        dailyMinutes,
        todayQuests,
        streak,
        recentLogs,
        isRegenerate,
        goalFact,
        needsEstimateAssumptions,
        clarificationAnswers,
        outlineItems,
        planProvenance,
        alreadyCompleted,
        studyDaysPerWeek,
        rotaContext,
      } = req.body ?? {};

      const cleanTitle = typeof goalTitle === 'string' ? goalTitle.trim() : '';
      const cleanCategory = typeof category === 'string' ? category.trim() : 'Skill';
      const days =
        typeof targetDays === 'number' && Number.isFinite(targetDays)
          ? Math.min(365, Math.max(1, Math.round(targetDays)))
          : 14;
      const cleanDeadline =
        typeof deadline === 'string' && deadline.trim() ? deadline.trim().slice(0, 40) : `${days} days`;

      if (!cleanTitle || cleanTitle.length > 120) {
        return res.status(400).json({ error: 'Goal title must be between 1 and 120 characters.' });
      }

      const validProvenance: PlanProvenance | undefined =
        planProvenance === 'user_outline' ||
        planProvenance === 'search_verified' ||
        planProvenance === 'unit_only'
          ? planProvenance
          : undefined;

      const context = compactSystemContext({
        goalTitle: cleanTitle,
        category: cleanCategory,
        targetDays: days,
        deadline: cleanDeadline,
        dailyMinutes: typeof dailyMinutes === 'number' ? dailyMinutes : 30,
        todayQuests: Array.isArray(todayQuests) ? todayQuests : [],
        streak: typeof streak === 'number' ? streak : 0,
        recentLogs: Array.isArray(recentLogs) ? recentLogs : [],
        ...(goalFact && typeof goalFact === 'object' ? { goalFact } : {}),
        ...(typeof needsEstimateAssumptions === 'boolean' ? { needsEstimateAssumptions } : {}),
        ...(clarificationAnswers && typeof clarificationAnswers === 'object'
          ? { clarificationAnswers }
          : {}),
        ...(Array.isArray(outlineItems) ? { outlineItems } : {}),
        ...(validProvenance ? { planProvenance: validProvenance } : {}),
        ...(typeof alreadyCompleted === 'number' ? { alreadyCompleted } : {}),
        ...(typeof studyDaysPerWeek === 'number' ? { studyDaysPerWeek } : {}),
        ...(typeof rotaContext === 'string' && rotaContext.trim() ? { rotaContext } : {}),
      });

      const userKey = resolveUserKey(req);
      const result = await callSystemAI({
        task: 'breakdown',
        system: SYSTEM_PERSONA_PROMPT,
        context,
        schema: BREAKDOWN_SCHEMA,
        maxTokens: getMaxTokensForTask('breakdown'),
        userKey,
        isRegenerate: Boolean(isRegenerate),
      });

      // Enforce date offsets strictly in code
      const maxQuestOffset = Math.max(0, days - 1);
      const normalizedQuests = result.data.quests.map((q, idx) => ({
        ...q,
        dayOffset: Math.min(
          maxQuestOffset,
          Math.max(0, Number.isFinite(q.dayOffset) ? q.dayOffset : idx)
        ),
      }));
      const normalizedBoss = {
        ...result.data.boss_milestone,
        dayOffset: Math.max(1, maxQuestOffset),
      };

      const statusSnap = getAIStatusForUser(userKey);
      return res.json({
        quests: normalizedQuests,
        boss_milestone: normalizedBoss,
        systemNotice: result.data.systemNotice,
        assumptions: result.data.assumptions ?? null,
        planProvenance: validProvenance ?? (context.outlineItems?.length ? 'user_outline' : 'unit_only'),
        provider: result.provider,
        model: result.model,
        cached: result.cached,
        fallbackUsed: result.fallbackUsed,
        quotaUsed: result.quotaUsed,
        quotaRemaining: result.quotaRemaining,
        dailyLimit: result.dailyLimit,
        lookupsUsed: statusSnap.lookupsUsed,
        lookupsRemaining: statusSnap.lookupsRemaining,
        dailyLookupLimit: statusSnap.dailyLookupLimit,
        regeneratesRemaining: result.regeneratesRemaining ?? 1,
      });
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/ai/capture', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        text?: unknown;
        todayKey?: unknown;
        goals?: unknown;
        hasPartner?: unknown;
        partnerName?: unknown;
      };
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 500) {
        return res
          .status(400)
          .json({ error: '[SYSTEM] Enter a command between 1 and 500 characters.' });
      }
      const todayKey =
        typeof body.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
          ? body.todayKey
          : new Date().toISOString().slice(0, 10);
      const goals = Array.isArray(body.goals)
        ? body.goals
            .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
            .map((g) => g.trim().slice(0, 80))
            .slice(0, 10)
        : [];
      const hasPartner = Boolean(body.hasPartner);
      const partnerName =
        typeof body.partnerName === 'string' ? body.partnerName.trim().slice(0, 40) : undefined;
      const userKey = resolveUserKey(req);

      const result = await callSmartCaptureAI({
        text,
        todayKey,
        goals,
        hasPartner,
        partnerName,
        userKey,
      });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/ai/lighten-day', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        todayKey?: unknown;
        energyLevel?: unknown;
        todayShiftLabel?: unknown;
        pendingTasks?: unknown;
        upcomingDays?: unknown;
      };
      const todayKey =
        typeof body.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
          ? body.todayKey
          : new Date().toISOString().slice(0, 10);
      const energyLevel =
        body.energyLevel === 'post_call' ||
        body.energyLevel === 'exhausted' ||
        body.energyLevel === 'packed'
          ? body.energyLevel
          : 'exhausted';
      const todayShiftLabel =
        typeof body.todayShiftLabel === 'string' && body.todayShiftLabel.trim()
          ? body.todayShiftLabel.trim().slice(0, 60)
          : 'Regular Day';

      const pendingTasks = Array.isArray(body.pendingTasks)
        ? body.pendingTasks
            .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
            .slice(0, 20)
            .map((t) => ({
              id: String(t.id ?? '').trim().slice(0, 64),
              title: String(t.title ?? '').trim().slice(0, 100),
              difficulty: String(t.difficulty ?? 'D').slice(0, 2),
              category: String(t.category ?? 'Other').slice(0, 24),
              isGoalTask: Boolean(t.isGoalTask),
              isHabit: Boolean(t.isHabit),
            }))
            .filter((t) => t.id && t.title)
        : [];

      if (pendingTasks.length === 0) {
        return res.status(400).json({ error: '[SYSTEM] No pending quests to rebalance today.' });
      }

      const upcomingDays = Array.isArray(body.upcomingDays)
        ? body.upcomingDays
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .slice(0, 10)
            .map((d) => ({
              dateKey: String(d.dateKey ?? '').trim().slice(0, 10),
              dayLabel: String(d.dayLabel ?? '').trim().slice(0, 24),
              shiftLabel: String(d.shiftLabel ?? 'Regular').trim().slice(0, 32),
              freeMinutes: Math.max(0, Math.min(720, Math.round(Number(d.freeMinutes ?? 120)))),
              existingTaskCount: Math.max(0, Math.min(50, Math.round(Number(d.existingTaskCount ?? 0)))),
            }))
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.dateKey))
        : [];

      const userKey = resolveUserKey(req);
      const result = await callLightenDayAI({
        todayKey,
        energyLevel,
        todayShiftLabel,
        pendingTasks,
        upcomingDays,
        userKey,
      });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/ai/copilot', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message || message.length > 600) {
        return res.status(400).json({ error: 'Enter a message between 1 and 600 characters.' });
      }
      const todayKey =
        typeof body.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
          ? body.todayKey
          : new Date().toISOString().slice(0, 10);
      const activeTab = typeof body.activeTab === 'string' ? body.activeTab.slice(0, 24) : 'today';
      const todayShiftLabel =
        typeof body.todayShiftLabel === 'string' && body.todayShiftLabel.trim()
          ? body.todayShiftLabel.trim().slice(0, 60)
          : 'Regular Day';
      const todayFreeMinutes = Math.max(
        0,
        Math.min(960, Math.round(Number(body.todayFreeMinutes ?? 120)))
      );
      const history = Array.isArray(body.history)
        ? body.history
            .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
            .slice(-6)
            .map((m) => ({
              role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
              text: String(m.text ?? '').trim().slice(0, 260),
            }))
            .filter((m) => m.text.length > 0)
        : [];
      const tasks = Array.isArray(body.tasks)
        ? body.tasks
            .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
            .slice(0, 35)
            .map((t) => ({
              id: String(t.id ?? '').trim().slice(0, 80),
              title: String(t.title ?? '').trim().slice(0, 100),
              scheduledDate: String(t.scheduledDate ?? todayKey).trim().slice(0, 10),
              difficulty: String(t.difficulty ?? 'D').slice(0, 2),
              minutes: Math.max(5, Math.min(240, Math.round(Number(t.minutes ?? 25)))),
              completed: Boolean(t.completed),
              isHabit: Boolean(t.isHabit),
              ...(typeof t.goalTitle === 'string' && t.goalTitle.trim()
                ? { goalTitle: t.goalTitle.trim().slice(0, 60) }
                : {}),
              ...(typeof t.timeSlotLabel === 'string' && t.timeSlotLabel.trim()
                ? { timeSlotLabel: t.timeSlotLabel.trim().slice(0, 32) }
                : {}),
            }))
            .filter((t) => t.id && t.title)
        : [];
      const habits = Array.isArray(body.habits)
        ? body.habits
            .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
            .slice(0, 20)
            .map((h) => ({
              id: String(h.id ?? '').trim().slice(0, 80),
              title: String(h.title ?? '').trim().slice(0, 80),
              difficulty: String(h.difficulty ?? 'E').slice(0, 2),
              scheduleLabel: String(h.scheduleLabel ?? 'Daily').slice(0, 32),
              shiftPolicy: String(h.shiftPolicy ?? 'always').slice(0, 24),
              timeOfDay: String(h.timeOfDay ?? 'anytime').slice(0, 16),
              paused: Boolean(h.paused),
              completed7d: Math.max(0, Math.min(7, Math.round(Number(h.completed7d ?? 0)))),
            }))
            .filter((h) => h.id && h.title)
        : [];
      const goals = Array.isArray(body.goals)
        ? body.goals
            .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
            .slice(0, 12)
            .map((g) => ({
              id: String(g.id ?? '').trim().slice(0, 80),
              title: String(g.title ?? '').trim().slice(0, 80),
              category: String(g.category ?? 'Skill').slice(0, 20),
              progressPct: Math.max(0, Math.min(100, Math.round(Number(g.progressPct ?? 0)))),
              paused: Boolean(g.paused),
            }))
            .filter((g) => g.id && g.title)
        : [];
      const upcomingDays = Array.isArray(body.upcomingDays)
        ? body.upcomingDays
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .slice(0, 14)
            .map((d) => ({
              dateKey: String(d.dateKey ?? '').trim().slice(0, 10),
              dayLabel: String(d.dayLabel ?? '').trim().slice(0, 24),
              shiftLabel: String(d.shiftLabel ?? 'Regular').trim().slice(0, 32),
              freeMinutes: Math.max(0, Math.min(960, Math.round(Number(d.freeMinutes ?? 120)))),
              existingTaskCount: Math.max(
                0,
                Math.min(50, Math.round(Number(d.existingTaskCount ?? 0)))
              ),
            }))
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.dateKey))
        : [];

      const userKey = resolveUserKey(req);
      const result = await callCoPilotAI({
        message,
        history,
        activeTab,
        todayKey,
        todayShiftLabel,
        todayFreeMinutes,
        tasks,
        habits,
        goals,
        upcomingDays,
        hasPartner: Boolean(body.hasPartner),
        partnerName:
          typeof body.partnerName === 'string' ? body.partnerName.trim().slice(0, 40) : undefined,
        userKey,
      });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/ai/daily-plan', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayKey =
        typeof body.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
          ? body.todayKey
          : new Date().toISOString().slice(0, 10);
      const todayShiftLabel =
        typeof body.todayShiftLabel === 'string' && body.todayShiftLabel.trim()
          ? body.todayShiftLabel.trim().slice(0, 60)
          : 'Regular Day';
      const todayFreeMinutes = Math.max(
        0,
        Math.min(960, Math.round(Number(body.todayFreeMinutes ?? 120)))
      );
      const sleepStart =
        typeof body.sleepStart === 'string' && /^\d{2}:\d{2}$/.test(body.sleepStart)
          ? body.sleepStart
          : '23:00';
      const sleepEnd =
        typeof body.sleepEnd === 'string' && /^\d{2}:\d{2}$/.test(body.sleepEnd)
          ? body.sleepEnd
          : '07:00';
      const pendingTasks = Array.isArray(body.pendingTasks)
        ? body.pendingTasks
            .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
            .slice(0, 20)
            .map((t) => ({
              id: String(t.id ?? '').trim().slice(0, 80),
              title: String(t.title ?? '').trim().slice(0, 100),
              difficulty: String(t.difficulty ?? 'D').slice(0, 2),
              minutes: Math.max(5, Math.min(240, Math.round(Number(t.minutes ?? 25)))),
              isHabit: Boolean(t.isHabit),
              ...(typeof t.timeOfDay === 'string' ? { timeOfDay: t.timeOfDay.slice(0, 16) } : {}),
              ...(typeof t.goalTitle === 'string' && t.goalTitle.trim()
                ? { goalTitle: t.goalTitle.trim().slice(0, 60) }
                : {}),
            }))
            .filter((t) => t.id && t.title)
        : [];
      if (pendingTasks.length === 0) {
        return res.status(400).json({ error: 'No pending quests today to build a schedule.' });
      }
      const upcomingDays = Array.isArray(body.upcomingDays)
        ? body.upcomingDays
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .slice(0, 7)
            .map((d) => ({
              dateKey: String(d.dateKey ?? '').trim().slice(0, 10),
              dayLabel: String(d.dayLabel ?? '').trim().slice(0, 24),
              shiftLabel: String(d.shiftLabel ?? 'Regular').trim().slice(0, 32),
              freeMinutes: Math.max(0, Math.min(960, Math.round(Number(d.freeMinutes ?? 120)))),
              existingTaskCount: Math.max(
                0,
                Math.min(50, Math.round(Number(d.existingTaskCount ?? 0)))
              ),
            }))
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.dateKey))
        : [];

      const userKey = resolveUserKey(req);
      const result = await callDailyPlanAI({
        todayKey,
        todayShiftLabel,
        todayFreeMinutes,
        sleepStart,
        sleepEnd,
        pendingTasks,
        upcomingDays,
        userKey,
      });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/ai/auto-schedule', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayKey =
        typeof body.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
          ? body.todayKey
          : new Date().toISOString().slice(0, 10);
      const tasks = Array.isArray(body.tasks)
        ? body.tasks
            .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
            .slice(0, 40)
            .map((t) => ({
              id: String(t.id ?? '').trim().slice(0, 80),
              title: String(t.title ?? '').trim().slice(0, 100),
              scheduledDate: String(t.scheduledDate ?? todayKey).trim().slice(0, 10),
              difficulty: String(t.difficulty ?? 'D').slice(0, 2),
              minutes: Math.max(5, Math.min(240, Math.round(Number(t.minutes ?? 25)))),
              pinned: Boolean(t.pinned),
              isHabit: Boolean(t.isHabit),
              ...(typeof t.goalTitle === 'string' && t.goalTitle.trim()
                ? { goalTitle: t.goalTitle.trim().slice(0, 60) }
                : {}),
            }))
            .filter((t) => t.id && t.title)
        : [];
      if (tasks.length === 0) {
        return res.status(400).json({ error: 'No pending quests found to auto-schedule.' });
      }
      const upcomingDays = Array.isArray(body.upcomingDays)
        ? body.upcomingDays
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .slice(0, 14)
            .map((d) => ({
              dateKey: String(d.dateKey ?? '').trim().slice(0, 10),
              dayLabel: String(d.dayLabel ?? '').trim().slice(0, 24),
              shiftLabel: String(d.shiftLabel ?? 'Regular').trim().slice(0, 32),
              freeMinutes: Math.max(0, Math.min(960, Math.round(Number(d.freeMinutes ?? 120)))),
              existingTaskCount: Math.max(
                0,
                Math.min(50, Math.round(Number(d.existingTaskCount ?? 0)))
              ),
            }))
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.dateKey))
        : [];

      const userKey = resolveUserKey(req);
      const result = await callAutoScheduleAI({
        todayKey,
        tasks,
        upcomingDays,
        userKey,
      });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  app.post('/api/ai/coach-insights', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayKey =
        typeof body.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
          ? body.todayKey
          : new Date().toISOString().slice(0, 10);
      const completionRate14d = Math.max(
        0,
        Math.min(100, Math.round(Number(body.completionRate14d ?? 0)))
      );
      const streak = Math.max(0, Math.min(10000, Math.round(Number(body.streak ?? 0))));
      const missedCount14d = Math.max(
        0,
        Math.min(500, Math.round(Number(body.missedCount14d ?? 0)))
      );
      const habits = Array.isArray(body.habits)
        ? body.habits
            .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
            .slice(0, 20)
            .map((h) => ({
              id: String(h.id ?? '').trim().slice(0, 80),
              title: String(h.title ?? '').trim().slice(0, 80),
              difficulty: String(h.difficulty ?? 'E').slice(0, 2),
              shiftPolicy: String(h.shiftPolicy ?? 'always').slice(0, 24),
              timeOfDay: String(h.timeOfDay ?? 'anytime').slice(0, 16),
              completed7d: Math.max(0, Math.min(7, Math.round(Number(h.completed7d ?? 0)))),
              missed7d: Math.max(0, Math.min(7, Math.round(Number(h.missed7d ?? 0)))),
              paused: Boolean(h.paused),
            }))
            .filter((h) => h.id && h.title)
        : [];
      const overdueTasks = Array.isArray(body.overdueTasks)
        ? body.overdueTasks
            .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
            .slice(0, 15)
            .map((t) => ({
              id: String(t.id ?? '').trim().slice(0, 80),
              title: String(t.title ?? '').trim().slice(0, 100),
              scheduledDate: String(t.scheduledDate ?? todayKey).trim().slice(0, 10),
              difficulty: String(t.difficulty ?? 'D').slice(0, 2),
            }))
            .filter((t) => t.id && t.title)
        : [];
      const upcomingCallDays = Array.isArray(body.upcomingCallDays)
        ? body.upcomingCallDays
            .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
            .slice(0, 10)
        : [];

      const userKey = resolveUserKey(req);
      const result = await callCoachInsightsAI({
        todayKey,
        completionRate14d,
        streak,
        missedCount14d,
        habits,
        overdueTasks,
        upcomingCallDays,
        userKey,
      });
      return res.json(result);
    } catch (error) {
      return handleAIErrorResponse(res, error);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    startPushScheduler();
  });
}

startServer();
