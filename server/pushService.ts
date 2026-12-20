import crypto from 'crypto';
import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';
import type webpushTypes from 'web-push';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof webpushTypes;

export interface PushScheduleInput {
  enabled: boolean;
  reminderTime: string; // HH:MM
  eodEnabled: boolean;
  eodTime: string; // HH:MM
  timeZone: string;
  pendingTodayCount: number;
  hasTrackedTasksToday: boolean;
  xpAtRisk: number;
  currentStreak: number;
  localDateKey?: string;
}

export interface StoredPushSubscription {
  id: string;
  ownerTokenHash: string;
  authSecretHash: string;
  subscription: {
    endpoint: string;
    expirationTime?: number | null;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
  schedule: PushScheduleInput;
  lastSentDailyDate: string;
  lastSentEodDate: string;
  createdAt: string;
  updatedAt: string;
}

interface PersistedPushStore {
  vapidKeys?: {
    publicKey: string;
    privateKey: string;
  };
  subscriptions: Record<string, StoredPushSubscription>;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'push-store.json');
const DEFAULT_VAPID_SUBJECT = 'mailto:alerts@arise-system.app';
const DISPATCH_WINDOW_MINUTES = 120;
const MAX_SUBSCRIPTIONS = 2000;

let storeCache: PersistedPushStore | null = null;
let vapidConfigured = false;
let resolvedPublicKey = '';
let schedulerTimer: ReturnType<typeof setInterval> | null = null;
let dispatchInProgress = false;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function loadStore(): PersistedPushStore {
  if (storeCache) return storeCache;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedPushStore>;
      storeCache = {
        ...(parsed.vapidKeys?.publicKey && parsed.vapidKeys?.privateKey
          ? {
              vapidKeys: {
                publicKey: String(parsed.vapidKeys.publicKey),
                privateKey: String(parsed.vapidKeys.privateKey),
              },
            }
          : {}),
        subscriptions:
          parsed.subscriptions && typeof parsed.subscriptions === 'object'
            ? parsed.subscriptions
            : {},
      };
      return storeCache;
    }
  } catch (err) {
    console.warn('Unable to read push store, starting fresh:', err);
  }
  storeCache = { subscriptions: {} };
  return storeCache;
}

function saveStore(store: PersistedPushStore): void {
  storeCache = store;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.warn('Unable to persist push store to disk (using memory fallback):', err);
  }
}

function resolveVapidSubject(): string {
  const raw = process.env.VAPID_SUBJECT?.trim() ?? '';
  if (raw.startsWith('mailto:') && raw.includes('@')) {
    return raw;
  }
  if (raw.startsWith('https://')) {
    try {
      const u = new URL(raw);
      if (u.hostname && !u.hostname.includes('localhost') && u.hostname !== '127.0.0.1') {
        return raw;
      }
    } catch {
      // Fall back to default mailto subject
    }
  }
  const appUrl = process.env.APP_URL?.trim() ?? '';
  if (appUrl.startsWith('https://')) {
    try {
      const u = new URL(appUrl);
      if (u.hostname && !u.hostname.includes('localhost') && u.hostname !== '127.0.0.1') {
        return `https://${u.hostname}`;
      }
    } catch {
      // Fall back
    }
  }
  return DEFAULT_VAPID_SUBJECT;
}

export function ensureVapidConfigured(): { publicKey: string } {
  if (vapidConfigured && resolvedPublicKey) {
    return { publicKey: resolvedPublicKey };
  }

  const store = loadStore();
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim() ?? '';
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim() ?? '';

  let publicKey = '';
  let privateKey = '';

  if (envPublic && envPrivate && envPublic.length >= 32 && envPrivate.length >= 20) {
    publicKey = envPublic;
    privateKey = envPrivate;
  } else if (store.vapidKeys?.publicKey && store.vapidKeys?.privateKey) {
    publicKey = store.vapidKeys.publicKey;
    privateKey = store.vapidKeys.privateKey;
  } else {
    const generated = webpush.generateVAPIDKeys();
    publicKey = generated.publicKey;
    privateKey = generated.privateKey;
    store.vapidKeys = { publicKey, privateKey };
    saveStore(store);
  }

  webpush.setVapidDetails(resolveVapidSubject(), publicKey, privateKey);
  resolvedPublicKey = publicKey;
  vapidConfigured = true;
  return { publicKey };
}

export function isTrustedPushEndpoint(rawEndpoint: unknown): rawEndpoint is string {
  if (typeof rawEndpoint !== 'string') return false;
  const trimmed = rawEndpoint.trim();
  if (trimmed.length < 16 || trimmed.length > 1024) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password || parsed.port) return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return false;
  }

  return (
    host === 'push.apple.com' ||
    host.endsWith('.push.apple.com') ||
    host === 'fcm.googleapis.com' ||
    host.endsWith('.fcm.googleapis.com') ||
    host === 'updates.push.services.mozilla.com' ||
    host.endsWith('.push.services.mozilla.com') ||
    host.endsWith('.notify.windows.com')
  );
}

function isValidPushKey(value: unknown, minLen = 10, maxLen = 512): value is string {
  return (
    typeof value === 'string' &&
    value.length >= minLen &&
    value.length <= maxLen &&
    /^[A-Za-z0-9+/_-]+={0,2}$/.test(value)
  );
}

export function validatePushSubscriptionInput(
  raw: unknown
): { ok: true; subscription: StoredPushSubscription['subscription'] } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Missing push subscription object.' };
  }
  const obj = raw as {
    endpoint?: unknown;
    expirationTime?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  if (!isTrustedPushEndpoint(obj.endpoint)) {
    return { ok: false, error: 'Push subscription endpoint is missing or untrusted.' };
  }
  if (!obj.keys || typeof obj.keys !== 'object') {
    return { ok: false, error: 'Missing Web Push encryption keys.' };
  }
  if (!isValidPushKey(obj.keys.p256dh, 20, 256) || !isValidPushKey(obj.keys.auth, 10, 128)) {
    return { ok: false, error: 'Invalid Web Push encryption keys.' };
  }
  const expirationTime =
    typeof obj.expirationTime === 'number' && Number.isFinite(obj.expirationTime)
      ? obj.expirationTime
      : null;

  return {
    ok: true,
    subscription: {
      endpoint: obj.endpoint.trim(),
      expirationTime,
      keys: {
        p256dh: obj.keys.p256dh,
        auth: obj.keys.auth,
      },
    },
  };
}

function sanitizeTimeZone(raw: unknown): string {
  if (typeof raw !== 'string') return 'UTC';
  const trimmed = raw.trim().slice(0, 64);
  if (!trimmed) return 'UTC';
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return trimmed;
  } catch {
    return 'UTC';
  }
}

function sanitizeHHMM(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeScheduleInput(raw: unknown): PushScheduleInput {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pendingRaw = Number(obj.pendingTodayCount ?? 0);
  const xpRaw = Number(obj.xpAtRisk ?? 0);
  const streakRaw = Number(obj.currentStreak ?? 0);
  const localDateRaw = typeof obj.localDateKey === 'string' ? obj.localDateKey.trim() : '';

  return {
    enabled: obj.enabled !== false,
    reminderTime: sanitizeHHMM(obj.reminderTime, '18:00'),
    eodEnabled: obj.eodEnabled !== false,
    eodTime: sanitizeHHMM(obj.eodTime, '21:00'),
    timeZone: sanitizeTimeZone(obj.timeZone),
    pendingTodayCount: Number.isFinite(pendingRaw)
      ? Math.min(500, Math.max(0, Math.round(pendingRaw)))
      : 0,
    hasTrackedTasksToday: Boolean(obj.hasTrackedTasksToday),
    xpAtRisk: Number.isFinite(xpRaw) ? Math.min(10000, Math.max(0, Math.round(xpRaw))) : 0,
    currentStreak: Number.isFinite(streakRaw)
      ? Math.min(10000, Math.max(0, Math.round(streakRaw)))
      : 0,
    ...(/^\d{4}-\d{2}-\d{2}$/.test(localDateRaw) ? { localDateKey: localDateRaw } : {}),
  };
}

function parseHHMMToMinutes(hhmm: string): number {
  const [hhStr, mmStr] = hhmm.split(':');
  return Number(hhStr) * 60 + Number(mmStr);
}

export function getLocalClockParts(timeZone: string, now = new Date()): {
  dateKey: string;
  hhmm: string;
  minutesOfDay: number;
} {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  }

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = Number(map.hour ?? '0') % 24;
  const minute = Number(map.minute ?? '0') % 60;
  const dateKey = `${map.year}-${map.month}-${map.day}`;
  const hhmm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return {
    dateKey,
    hhmm,
    minutesOfDay: hour * 60 + minute,
  };
}

function sanitizeOwnerToken(raw: unknown): string {
  if (typeof raw === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(raw.trim())) {
    return raw.trim();
  }
  return crypto.randomBytes(24).toString('base64url');
}

export function upsertPushSubscription(params: {
  subscription: StoredPushSubscription['subscription'];
  schedule: PushScheduleInput;
  ownerToken?: unknown;
}): { subscriptionId: string; ownerToken: string } {
  ensureVapidConfigured();
  const store = loadStore();
  const id = sha256Hex(params.subscription.endpoint).slice(0, 32);
  const existing = store.subscriptions[id];
  const ownerToken = sanitizeOwnerToken(params.ownerToken);
  const ownerTokenHash = sha256Hex(ownerToken);
  const authSecretHash = sha256Hex(params.subscription.keys.auth);
  const nowIso = new Date().toISOString();

  const clock = getLocalClockParts(params.schedule.timeZone);
  const dailyTarget = parseHHMMToMinutes(params.schedule.reminderTime);
  const eodTarget = parseHHMMToMinutes(params.schedule.eodTime);

  // If user is enabling push after today's scheduled time already passed, arm for tomorrow instead of firing retroactively
  let lastSentDailyDate = existing?.lastSentDailyDate ?? '';
  if (!existing && clock.minutesOfDay > dailyTarget + 1) {
    lastSentDailyDate = clock.dateKey;
  } else if (
    existing &&
    existing.schedule.reminderTime !== params.schedule.reminderTime &&
    clock.minutesOfDay > dailyTarget + 1
  ) {
    lastSentDailyDate = clock.dateKey;
  } else if (
    existing &&
    existing.schedule.reminderTime !== params.schedule.reminderTime &&
    clock.minutesOfDay <= dailyTarget
  ) {
    lastSentDailyDate = '';
  }

  let lastSentEodDate = existing?.lastSentEodDate ?? '';
  if (!existing && clock.minutesOfDay > eodTarget + 1) {
    lastSentEodDate = clock.dateKey;
  } else if (
    existing &&
    existing.schedule.eodTime !== params.schedule.eodTime &&
    clock.minutesOfDay > eodTarget + 1
  ) {
    lastSentEodDate = clock.dateKey;
  } else if (
    existing &&
    existing.schedule.eodTime !== params.schedule.eodTime &&
    clock.minutesOfDay <= eodTarget
  ) {
    lastSentEodDate = '';
  }

  // Prune oldest records if ever at capacity
  const keys = Object.keys(store.subscriptions);
  if (!existing && keys.length >= MAX_SUBSCRIPTIONS) {
    const oldest = keys.sort((a, b) =>
      (store.subscriptions[a]?.updatedAt ?? '').localeCompare(
        store.subscriptions[b]?.updatedAt ?? ''
      )
    )[0];
    if (oldest) {
      delete store.subscriptions[oldest];
    }
  }

  store.subscriptions[id] = {
    id,
    ownerTokenHash,
    authSecretHash,
    subscription: params.subscription,
    schedule: params.schedule,
    lastSentDailyDate,
    lastSentEodDate,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };
  saveStore(store);

  return { subscriptionId: id, ownerToken };
}

function authorizeSubscription(
  sub: StoredPushSubscription | undefined,
  ownerToken: unknown,
  authKey?: unknown
): boolean {
  if (!sub) return false;
  if (typeof ownerToken === 'string' && ownerToken.trim().length >= 16) {
    if (timingSafeHexEqual(sub.ownerTokenHash, sha256Hex(ownerToken.trim()))) {
      return true;
    }
  }
  if (typeof authKey === 'string' && authKey.length >= 10) {
    if (timingSafeHexEqual(sub.authSecretHash, sha256Hex(authKey))) {
      return true;
    }
  }
  return false;
}

export function syncSubscriptionSchedule(params: {
  endpoint?: unknown;
  subscriptionId?: unknown;
  ownerToken?: unknown;
  authKey?: unknown;
  schedule: PushScheduleInput;
}): { ok: boolean; reason?: string } {
  const store = loadStore();
  let id = typeof params.subscriptionId === 'string' ? params.subscriptionId.trim() : '';
  if (!id && isTrustedPushEndpoint(params.endpoint)) {
    id = sha256Hex(params.endpoint.trim()).slice(0, 32);
  }
  if (!id) {
    return { ok: false, reason: 'Missing subscription identifier.' };
  }

  const sub = store.subscriptions[id];
  if (!authorizeSubscription(sub, params.ownerToken, params.authKey)) {
    return { ok: false, reason: 'Subscription not found or unauthorized.' };
  }

  const clock = getLocalClockParts(params.schedule.timeZone);
  const dailyTarget = parseHHMMToMinutes(params.schedule.reminderTime);
  const eodTarget = parseHHMMToMinutes(params.schedule.eodTime);

  if (sub.schedule.reminderTime !== params.schedule.reminderTime) {
    sub.lastSentDailyDate = clock.minutesOfDay > dailyTarget + 1 ? clock.dateKey : '';
  }
  if (sub.schedule.eodTime !== params.schedule.eodTime) {
    sub.lastSentEodDate = clock.minutesOfDay > eodTarget + 1 ? clock.dateKey : '';
  }

  sub.schedule = params.schedule;
  sub.updatedAt = new Date().toISOString();
  saveStore(store);
  return { ok: true };
}

export function removePushSubscription(params: {
  endpoint?: unknown;
  subscriptionId?: unknown;
  ownerToken?: unknown;
  authKey?: unknown;
}): boolean {
  const store = loadStore();
  let id = typeof params.subscriptionId === 'string' ? params.subscriptionId.trim() : '';
  if (!id && isTrustedPushEndpoint(params.endpoint)) {
    id = sha256Hex(params.endpoint.trim()).slice(0, 32);
  }
  const sub = store.subscriptions[id];
  if (!authorizeSubscription(sub, params.ownerToken, params.authKey)) {
    return false;
  }
  delete store.subscriptions[id];
  saveStore(store);
  return true;
}

export function rotatePushSubscription(params: {
  oldEndpoint: string;
  oldAuthKey: string;
  newSubscription: StoredPushSubscription['subscription'];
}): { ok: boolean; subscriptionId?: string } {
  const store = loadStore();
  if (!isTrustedPushEndpoint(params.oldEndpoint)) {
    return { ok: false };
  }
  const oldId = sha256Hex(params.oldEndpoint.trim()).slice(0, 32);
  const oldRecord = store.subscriptions[oldId];
  if (!oldRecord || !timingSafeHexEqual(oldRecord.authSecretHash, sha256Hex(params.oldAuthKey))) {
    return { ok: false };
  }

  const newId = sha256Hex(params.newSubscription.endpoint).slice(0, 32);
  delete store.subscriptions[oldId];
  store.subscriptions[newId] = {
    ...oldRecord,
    id: newId,
    authSecretHash: sha256Hex(params.newSubscription.keys.auth),
    subscription: params.newSubscription,
    updatedAt: new Date().toISOString(),
  };
  saveStore(store);
  return { ok: true, subscriptionId: newId };
}

async function sendWebPush(
  subRecord: StoredPushSubscription,
  payload: PushNotificationPayload
): Promise<{ ok: true; statusCode: number } | { ok: false; expired: boolean; statusCode?: number; error: string }> {
  ensureVapidConfigured();
  try {
    const res = await webpush.sendNotification(
      subRecord.subscription,
      JSON.stringify(payload),
      {
        TTL: 3600,
        urgency: 'high',
      }
    );
    return { ok: true, statusCode: res.statusCode };
  } catch (err) {
    const wpErr = err as { statusCode?: number; body?: string; message?: string };
    const statusCode = typeof wpErr?.statusCode === 'number' ? wpErr.statusCode : undefined;
    const expired = statusCode === 404 || statusCode === 410;
    if (expired) {
      const store = loadStore();
      delete store.subscriptions[subRecord.id];
      saveStore(store);
    }
    return {
      ok: false,
      expired,
      statusCode,
      error: wpErr?.body || wpErr?.message || 'Push delivery failed.',
    };
  }
}

export async function triggerTestWebPush(params: {
  endpoint?: unknown;
  subscriptionId?: unknown;
  ownerToken?: unknown;
  authKey?: unknown;
  delaySeconds?: unknown;
}): Promise<
  | { ok: true; scheduled: boolean; delaySeconds: number; statusCode?: number }
  | { ok: false; status: number; error: string }
> {
  const store = loadStore();
  let id = typeof params.subscriptionId === 'string' ? params.subscriptionId.trim() : '';
  if (!id && isTrustedPushEndpoint(params.endpoint)) {
    id = sha256Hex(params.endpoint.trim()).slice(0, 32);
  }
  const sub = store.subscriptions[id];
  if (!authorizeSubscription(sub, params.ownerToken, params.authKey)) {
    return {
      ok: false,
      status: 404,
      error: 'Active device push subscription not found. Tap Enable Push Alerts first.',
    };
  }

  const rawDelay = Number(params.delaySeconds ?? 0);
  const delaySeconds = Number.isFinite(rawDelay)
    ? Math.min(30, Math.max(0, Math.round(rawDelay)))
    : 0;

  const payload: PushNotificationPayload = {
    title: 'Arise System Background Alert',
    body:
      sub.schedule.pendingTodayCount > 0
        ? `${sub.schedule.pendingTodayCount} quest(s) awaiting. Protect your ${sub.schedule.currentStreak}-day streak.`
        : `Background push channel active (${sub.schedule.currentStreak}-day streak).`,
    tag: 'arise-background-test',
    url: '/',
  };

  if (delaySeconds > 0) {
    const targetId = sub.id;
    setTimeout(() => {
      const latestStore = loadStore();
      const latestSub = latestStore.subscriptions[targetId];
      if (!latestSub) return;
      void sendWebPush(latestSub, payload);
    }, delaySeconds * 1000);
    return { ok: true, scheduled: true, delaySeconds };
  }

  const delivery = await sendWebPush(sub, payload);
  if (!delivery.ok) {
    return {
      ok: false,
      status: delivery.expired ? 410 : 502,
      error: delivery.error,
    };
  }

  return {
    ok: true,
    scheduled: false,
    delaySeconds: 0,
    statusCode: delivery.statusCode,
  };
}

export async function dispatchDuePushNotifications(): Promise<{
  checked: number;
  sent: number;
  removed: number;
}> {
  if (dispatchInProgress) {
    return { checked: 0, sent: 0, removed: 0 };
  }
  dispatchInProgress = true;
  let checked = 0;
  let sent = 0;
  let removed = 0;

  try {
    ensureVapidConfigured();
    const store = loadStore();
    const entries = Object.values(store.subscriptions);
    const now = new Date();
    let mutated = false;

    for (const sub of entries) {
      checked += 1;
      const clock = getLocalClockParts(sub.schedule.timeZone, now);
      const isSyncedToday = sub.schedule.localDateKey === clock.dateKey;

      // 1. Daily Quest Reminder
      if (sub.schedule.enabled && sub.lastSentDailyDate !== clock.dateKey) {
        const targetMins = parseHHMMToMinutes(sub.schedule.reminderTime);
        const delta = clock.minutesOfDay - targetMins;
        const alreadyClearedToday =
          isSyncedToday && sub.schedule.hasTrackedTasksToday && sub.schedule.pendingTodayCount === 0;

        if (delta >= 0 && delta <= DISPATCH_WINDOW_MINUTES && !alreadyClearedToday) {
          const payload: PushNotificationPayload =
            isSyncedToday && sub.schedule.pendingTodayCount > 0
              ? {
                  title: 'Daily Quest Reminder',
                  body: `Complete today's ${sub.schedule.pendingTodayCount} quest(s) to protect your ${sub.schedule.currentStreak}-day streak.`,
                  tag: 'arise-daily-reminder',
                  url: '/?tab=quests',
                }
              : {
                  title: 'Daily Quests Awaiting',
                  body: `Open Arise to view today's quests and protect your ${sub.schedule.currentStreak}-day streak.`,
                  tag: 'arise-daily-reminder',
                  url: '/?tab=quests',
                };

          sub.lastSentDailyDate = clock.dateKey;
          mutated = true;
          const res = await sendWebPush(sub, payload);
          if (res.ok) {
            sent += 1;
          } else if (res.expired) {
            removed += 1;
            continue;
          }
        }
      }

      // 2. End-of-Day Progress Check-In
      if (sub.schedule.eodEnabled && sub.lastSentEodDate !== clock.dateKey) {
        const eodTargetMins = parseHHMMToMinutes(sub.schedule.eodTime);
        const eodDelta = clock.minutesOfDay - eodTargetMins;

        if (eodDelta >= 0 && eodDelta <= DISPATCH_WINDOW_MINUTES) {
          let eodBody =
            'Time to log today’s remaining quests before midnight rollover penalty checks.';
          let eodTitle = 'End-of-Day Progress Check-In';

          if (isSyncedToday && sub.schedule.pendingTodayCount > 0) {
            eodBody = `${sub.schedule.pendingTodayCount} quest(s) unlogged (-${sub.schedule.xpAtRisk} XP at risk). Open End-of-Day Check-In to log progress.`;
          } else if (
            isSyncedToday &&
            sub.schedule.hasTrackedTasksToday &&
            sub.schedule.pendingTodayCount === 0
          ) {
            eodTitle = 'End-of-Day System Log';
            eodBody = 'All daily quests cleared today. Review your End-of-Day System Log.';
          }

          sub.lastSentEodDate = clock.dateKey;
          mutated = true;
          const res = await sendWebPush(sub, {
            title: eodTitle,
            body: eodBody,
            tag: 'arise-eod-reminder',
            url: '/?eod=1',
          });
          if (res.ok) {
            sent += 1;
          } else if (res.expired) {
            removed += 1;
          }
        }
      }
    }

    if (mutated) {
      saveStore(store);
    }
  } finally {
    dispatchInProgress = false;
  }

  return { checked, sent, removed };
}

export function startPushScheduler(): void {
  ensureVapidConfigured();
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    void dispatchDuePushNotifications();
  }, 30_000);
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
}
