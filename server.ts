import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  BREAKDOWN_SCHEMA,
  BRIEFING_SCHEMA,
  callSystemAI,
  CLARIFY_SCHEMA,
  compactSystemContext,
  type CompactSystemContext,
  computeEodDifficultyChange,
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
