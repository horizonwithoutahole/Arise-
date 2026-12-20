import {
  playSystemNotificationSound,
  preloadSystemNotificationAudio,
} from './notifications';

export const SYSTEM_WINDOW_ASSET =
  '/assets/aistudio/3f7db077-a49f-407f-be93-1c776a0cba59_7ea2f91c.jpeg';

export type SystemNotifyType =
  | 'info'
  | 'quest_complete'
  | 'quest_fail'
  | 'warning'
  | 'level_up'
  | 'rank_up'
  | 'title_badge'
  | 'penalty'
  | 'ai_message';

export interface SystemNotifyStats {
  xp?: number;
  points?: number;
  streakBonusPct?: number;
  penaltyXp?: number;
  fromLevel?: number;
  toLevel?: number;
  countLabel?: string;
}

export interface SystemNotifyAction {
  id: string;
  label: string;
  sublabel?: string;
  tone?: 'danger' | 'primary' | 'neutral';
  onSelect: () => void | Promise<void>;
}

export interface SystemNotifyInput {
  type: SystemNotifyType;
  title: string;
  body: string;
  stats?: SystemNotifyStats;
  duration?: number;
  actions?: SystemNotifyAction[];
  stamp?: string;
  requiresTap?: boolean;
}

export interface SystemNotificationItem extends SystemNotifyInput {
  id: string;
  seq: number;
  priority: number;
  requiresTap: boolean;
  durationMs: number;
}

export interface SystemNotifySnapshot {
  active: SystemNotificationItem | null;
  queueLength: number;
  assetStatus: 'idle' | 'loading' | 'loaded' | 'failed';
}

const PRIORITY_MAP: Record<SystemNotifyType, number> = {
  quest_complete: 10,
  level_up: 20,
  rank_up: 30,
  title_badge: 40,
  info: 50,
  ai_message: 55,
  warning: 60,
  quest_fail: 65,
  penalty: 70,
};

function defaultRequiresTap(input: SystemNotifyInput): boolean {
  if (typeof input.requiresTap === 'boolean') return input.requiresTap;
  if (input.actions && input.actions.length > 0) return true;
  return (
    input.type === 'level_up' ||
    input.type === 'rank_up' ||
    input.type === 'penalty'
  );
}

function defaultDurationMs(input: SystemNotifyInput): number {
  if (typeof input.duration === 'number' && input.duration > 0) {
    return input.duration;
  }

  let baseMs = 5500;
  switch (input.type) {
    case 'quest_complete':
      baseMs = 6000;
      break;
    case 'quest_fail':
    case 'warning':
      baseMs = 6500;
      break;
    case 'title_badge':
      baseMs = 7000;
      break;
    case 'ai_message':
      baseMs = 8000;
      break;
    case 'info':
    default:
      baseMs = 5500;
      break;
  }

  const trimmedLen = input.body.trim().length;
  const readingBonusMs = Math.min(3500, Math.max(0, (trimmedLen - 65) * 32));
  const statsBonusMs = input.stats ? 500 : 0;

  return baseMs + readingBonusMs + statsBonusMs;
}

let seqCounter = 0;
let activeItem: SystemNotificationItem | null = null;
const pendingQueue: SystemNotificationItem[] = [];
let flushScheduled = false;
let assetStatus: SystemNotifySnapshot['assetStatus'] = 'idle';
let preloadPromise: Promise<boolean> | null = null;

type Listener = (snapshot: SystemNotifySnapshot) => void;
const listeners = new Set<Listener>();

function emitSnapshot() {
  const snapshot: SystemNotifySnapshot = {
    active: activeItem,
    queueLength: pendingQueue.length,
    assetStatus,
  };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

function sortQueueInPlace() {
  pendingQueue.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.seq - b.seq;
  });
}

function activateNextFromQueue() {
  if (activeItem || pendingQueue.length === 0) return;
  sortQueueInPlace();
  const next = pendingQueue.shift() ?? null;
  activeItem = next;
  if (next) {
    playSystemNotificationSound();
  }
  emitSnapshot();
}

export function preloadSystemWindowAsset(): Promise<boolean> {
  preloadSystemNotificationAudio();
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    assetStatus = 'failed';
    return Promise.resolve(false);
  }
  if (assetStatus === 'loaded') return Promise.resolve(true);
  if (preloadPromise) return preloadPromise;

  assetStatus = 'loading';
  emitSnapshot();

  preloadPromise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => {
      assetStatus = 'loaded';
      emitSnapshot();
      resolve(true);
    };
    img.onerror = () => {
      assetStatus = 'failed';
      emitSnapshot();
      resolve(false);
    };
    img.src = SYSTEM_WINDOW_ASSET;
  });

  return preloadPromise;
}

export function notify(input: SystemNotifyInput): string {
  const seq = ++seqCounter;
  const id = `sys_notif_${Date.now().toString(36)}_${seq}`;
  const item: SystemNotificationItem = {
    ...input,
    id,
    seq,
    priority: PRIORITY_MAP[input.type] ?? 50,
    requiresTap: defaultRequiresTap(input),
    durationMs: defaultDurationMs(input),
  };

  pendingQueue.push(item);
  sortQueueInPlace();

  if (!activeItem && !flushScheduled) {
    flushScheduled = true;
    const triggerFlush = () => {
      flushScheduled = false;
      activateNextFromQueue();
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(triggerFlush);
    } else {
      Promise.resolve().then(triggerFlush);
    }
  } else {
    emitSnapshot();
  }

  return id;
}

export function dismissActiveNotification(targetId?: string) {
  if (!activeItem) return;
  if (targetId && activeItem.id !== targetId) return;
  activeItem = null;
  emitSnapshot();
  if (pendingQueue.length > 0) {
    activateNextFromQueue();
  }
}

export function clearNotificationQueue() {
  pendingQueue.length = 0;
  activeItem = null;
  emitSnapshot();
}

export function subscribeSystemNotify(listener: Listener): () => void {
  listeners.add(listener);
  listener({
    active: activeItem,
    queueLength: pendingQueue.length,
    assetStatus,
  });
  return () => {
    listeners.delete(listener);
  };
}
