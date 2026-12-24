export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface PlatformNotificationStatus {
  permission: NotificationPermissionState;
  isIOS: boolean;
  isStandalone: boolean;
  isInIframe: boolean;
  canUseWebPush: boolean;
  needsIOSInstall: boolean;
}

export interface NotificationDispatchResult {
  osDelivered: boolean;
  permission: NotificationPermissionState;
  isInIframe: boolean;
  isIOS: boolean;
  isStandalone: boolean;
  needsIOSInstall: boolean;
  reason?: string;
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function detectIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isLegacyOrPhone = /iphone|ipad|ipod/.test(ua);
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isLegacyOrPhone || isIPadOS;
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function getPlatformNotificationStatus(): PlatformNotificationStatus {
  const isIOS = detectIOSDevice();
  const isStandalone = isStandalonePWA();
  const isInIframe = isEmbeddedIframe();
  const hasNotificationApi = typeof window !== 'undefined' && 'Notification' in window;
  const permission = hasNotificationApi ? Notification.permission : 'unsupported';
  const needsIOSInstall = isIOS && !isStandalone && !hasNotificationApi;
  const canUseWebPush = hasNotificationApi && !isInIframe;

  return {
    permission,
    isIOS,
    isStandalone,
    isInIframe,
    canUseWebPush,
    needsIOSInstall,
  };
}

export const SYSTEM_NOTIFY_AUDIO_ASSET = '/assets/aistudio/public_glitch-screen_d54d6d6f.mp3';
export const SYSTEM_SOUND_STORAGE_KEY = 'arise_system_sound_v2';

export function isSystemSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = localStorage.getItem(SYSTEM_SOUND_STORAGE_KEY);
    return stored === null ? true : stored !== 'false';
  } catch {
    return true;
  }
}

export function setSystemSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SYSTEM_SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage issues
  }
}

let reusableNotifyAudio: HTMLAudioElement | null = null;
let notifyAudioFailed = false;
let notifyAudioUnlocked = false;
let unlockListenerAttached = false;
let visibilityListenerAttached = false;
let playbackSeq = 0;

type WebKitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;
let rawAudioBytes: ArrayBuffer | null = null;
let rawFetchPromise: Promise<ArrayBuffer | null> | null = null;
let decodedNotifyBuffer: AudioBuffer | null = null;
let decodePromise: Promise<AudioBuffer | null> | null = null;
let bufferStartOffsetSec = 0;
let activeBufferSource: AudioBufferSourceNode | null = null;

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return window.AudioContext ?? (window as WebKitWindow).webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextClass();
  if (!Ctor) return null;
  if (!sharedAudioContext) {
    try {
      sharedAudioContext = new Ctor({ latencyHint: 'interactive' });
    } catch {
      try {
        sharedAudioContext = new Ctor();
      } catch {
        return null;
      }
    }
  }
  return sharedAudioContext;
}

function computeActiveStartOffsetSec(buffer: AudioBuffer): number {
  try {
    const channel = buffer.getChannelData(0);
    const sampleRate = buffer.sampleRate || 44100;
    const maxScan = Math.min(channel.length, Math.floor(sampleRate * 0.25));
    for (let i = 0; i < maxScan; i += 1) {
      if (Math.abs(channel[i]) > 0.01) {
        return Math.max(0, i / sampleRate - 0.002);
      }
    }
  } catch {
    // Default to 0
  }
  return 0;
}

function fetchNotifyBytes(): Promise<ArrayBuffer | null> {
  if (notifyAudioFailed || typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve(null);
  }
  if (rawAudioBytes) return Promise.resolve(rawAudioBytes);
  if (rawFetchPromise) return rawFetchPromise;

  rawFetchPromise = fetch(SYSTEM_NOTIFY_AUDIO_ASSET, { cache: 'force-cache' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = await res.arrayBuffer();
      rawAudioBytes = bytes;
      return bytes;
    })
    .catch(() => {
      rawFetchPromise = null;
      return null;
    });

  return rawFetchPromise;
}

function ensureDecodedNotifyBuffer(): Promise<AudioBuffer | null> {
  if (notifyAudioFailed) return Promise.resolve(null);
  if (decodedNotifyBuffer) return Promise.resolve(decodedNotifyBuffer);
  if (decodePromise) return decodePromise;

  decodePromise = fetchNotifyBytes()
    .then((bytes) => {
      if (!bytes) return null;
      const ctx = getOrCreateAudioContext();
      if (!ctx) return null;
      return ctx.decodeAudioData(bytes.slice(0));
    })
    .then((buffer) => {
      if (buffer) {
        decodedNotifyBuffer = buffer;
        bufferStartOffsetSec = computeActiveStartOffsetSec(buffer);
      }
      return buffer;
    })
    .catch(() => {
      decodePromise = null;
      return null;
    });

  return decodePromise;
}

function getOrCreateNotifyAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined' || notifyAudioFailed) {
    return null;
  }
  if (!reusableNotifyAudio) {
    try {
      const audio = new Audio(SYSTEM_NOTIFY_AUDIO_ASSET);
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      audio.addEventListener(
        'error',
        () => {
          notifyAudioFailed = true;
        },
        { once: true }
      );
      reusableNotifyAudio = audio;
    } catch {
      notifyAudioFailed = true;
      return null;
    }
  }
  return reusableNotifyAudio;
}

function removeUnlockListeners() {
  if (!unlockListenerAttached || typeof window === 'undefined') return;
  window.removeEventListener('pointerdown', handleFirstTapUnlock, true);
  window.removeEventListener('touchstart', handleFirstTapUnlock, true);
  window.removeEventListener('keydown', handleFirstTapUnlock, true);
  unlockListenerAttached = false;
}

function stopActiveSources() {
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // Already stopped
    }
    activeBufferSource = null;
  }
  if (reusableNotifyAudio && !reusableNotifyAudio.paused) {
    try {
      reusableNotifyAudio.pause();
    } catch {
      // Ignore
    }
  }
}

function resumeAudioContextForIOS(ctx: AudioContext) {
  try {
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore
  }
}

function handleFirstTapUnlock() {
  if (notifyAudioFailed) {
    removeUnlockListeners();
    return;
  }

  const ctx = getOrCreateAudioContext();
  if (ctx) {
    resumeAudioContextForIOS(ctx);
    // Unlock iOS WebKit audio hardware with an empty 1-sample zeroed buffer (no tone)
    if (!notifyAudioUnlocked) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore
      }
    }
    void ensureDecodedNotifyBuffer();
  }

  if (notifyAudioUnlocked) {
    if (!ctx || ctx.state === 'running') {
      removeUnlockListeners();
    }
    return;
  }

  const audio = getOrCreateNotifyAudio();
  if (!audio) {
    notifyAudioUnlocked = true;
    if (!ctx || ctx.state === 'running') {
      removeUnlockListeners();
    }
    return;
  }

  const seqBeforeUnlock = playbackSeq;
  try {
    if (seqBeforeUnlock !== playbackSeq || !audio.paused) {
      notifyAudioUnlocked = true;
      return;
    }
    audio.muted = true;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          notifyAudioUnlocked = true;
          if (playbackSeq === seqBeforeUnlock) {
            try {
              audio.pause();
              audio.currentTime = 0;
            } catch {
              // Ignore seek before metadata ready
            }
            audio.muted = false;
          }
          if (!ctx || ctx.state === 'running') {
            removeUnlockListeners();
          }
        })
        .catch(() => {
          if (playbackSeq === seqBeforeUnlock) {
            audio.muted = false;
          }
        });
    } else {
      notifyAudioUnlocked = true;
      if (playbackSeq === seqBeforeUnlock) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Ignore
        }
        audio.muted = false;
      }
    }
  } catch {
    audio.muted = false;
  }
}

function attachUnlockListeners() {
  if (unlockListenerAttached || typeof window === 'undefined') return;
  window.addEventListener('pointerdown', handleFirstTapUnlock, {
    capture: true,
    passive: true,
  });
  window.addEventListener('touchstart', handleFirstTapUnlock, {
    capture: true,
    passive: true,
  });
  window.addEventListener('keydown', handleFirstTapUnlock, {
    capture: true,
    passive: true,
  });
  unlockListenerAttached = true;
}

export function preloadSystemNotificationAudio(): void {
  const audio = getOrCreateNotifyAudio();
  if (audio) {
    try {
      audio.load();
    } catch {
      // Silent on unsupported load
    }
  }

  void ensureDecodedNotifyBuffer();
  attachUnlockListeners();

  if (!visibilityListenerAttached && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const ctx = sharedAudioContext;
        if (ctx && ctx.state !== 'running') {
          resumeAudioContextForIOS(ctx);
          attachUnlockListeners();
        }
      }
    });
    visibilityListenerAttached = true;
  }
}

export function playSystemNotificationSound(force = false): void {
  if (notifyAudioFailed) return;
  if (!force && !isSystemSoundEnabled()) return;

  playbackSeq += 1;
  stopActiveSources();

  const ctx = getOrCreateAudioContext();
  if (ctx) {
    resumeAudioContextForIOS(ctx);
    if (decodedNotifyBuffer) {
      try {
        const source = ctx.createBufferSource();
        source.buffer = decodedNotifyBuffer;
        source.connect(ctx.destination);
        source.onended = () => {
          if (activeBufferSource === source) {
            activeBufferSource = null;
          }
          try {
            source.disconnect();
          } catch {
            // Ignore
          }
        };
        activeBufferSource = source;
        source.start(0, bufferStartOffsetSec);
        notifyAudioUnlocked = true;
        if (ctx.state === 'running') {
          removeUnlockListeners();
        }
        return;
      } catch {
        // Fall through to HTMLAudioElement backup
      }
    } else {
      void ensureDecodedNotifyBuffer();
    }
  }

  const audio = getOrCreateNotifyAudio();
  if (!audio) return;

  try {
    audio.muted = false;
    if (audio.currentTime > 0.02) {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore if metadata is not ready yet
      }
    }
    const playResult = audio.play();
    if (playResult && typeof playResult.then === 'function') {
      playResult
        .then(() => {
          notifyAudioUnlocked = true;
        })
        .catch(() => {
          // Fail silently if playback is blocked or unavailable
        });
    }
  } catch {
    // Fail silently
  }
}

let lastMinorSoundAtMs = 0;
const MINOR_SOUND_COOLDOWN_MS = 90;

/**
 * Plays a soft, Solo Leveling-inspired holographic techno chime for minor events
 * (quest completions and routine info notices) using the shared Web Audio context.
 */
export function playMinorSystemSound(
  variant: 'quest_complete' | 'info' = 'quest_complete',
  force = false
): void {
  if (!force && !isSystemSoundEnabled()) return;

  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!force && nowMs - lastMinorSoundAtMs < MINOR_SOUND_COOLDOWN_MS) return;
  lastMinorSoundAtMs = nowMs;

  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  resumeAudioContextForIOS(ctx);

  try {
    const startAt = ctx.currentTime + 0.004;

    // Soft master low-pass + gain so the cue stays glassy, warm-techno, and non-harsh.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(variant === 'quest_complete' ? 2800 : 2300, startAt);
    filter.frequency.exponentialRampToValueAtTime(
      variant === 'quest_complete' ? 1550 : 1200,
      startAt + 0.28
    );
    filter.Q.setValueAtTime(1.1, startAt);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, startAt);
    master.gain.linearRampToValueAtTime(variant === 'quest_complete' ? 0.1 : 0.075, startAt + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, startAt + (variant === 'quest_complete' ? 0.31 : 0.21));

    filter.connect(master);
    master.connect(ctx.destination);

    const scheduleTone = (
      type: OscillatorType,
      freqStart: number,
      freqEnd: number | null,
      offsetSec: number,
      durSec: number,
      peakGain: number
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      const t0 = startAt + offsetSec;
      osc.frequency.setValueAtTime(freqStart, t0);
      if (freqEnd !== null && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + durSec);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(t0);
      osc.stop(t0 + durSec + 0.02);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Already disconnected
        }
      };
    };

    if (variant === 'quest_complete') {
      // Tiny crystalline digital lock-in tick (subtle techno signature)
      scheduleTone('triangle', 1480, 990, 0, 0.032, 0.22);
      // Ascending holographic fifth shimmer (E5 -> B5 + gentle octave/fifth air)
      scheduleTone('sine', 659.25, null, 0.004, 0.17, 0.72);
      scheduleTone('triangle', 1318.5, null, 0.004, 0.095, 0.16);
      scheduleTone('sine', 987.77, null, 0.068, 0.22, 0.8);
      scheduleTone('sine', 1479.98, null, 0.072, 0.18, 0.14);
    } else {
      // Calm, brief futuristic two-tone telemetry ping (D5 -> A5)
      scheduleTone('sine', 587.33, null, 0, 0.085, 0.68);
      scheduleTone('triangle', 1174.66, null, 0, 0.045, 0.1);
      scheduleTone('sine', 880, null, 0.056, 0.14, 0.64);
    }

    // Disconnect shared filter/master shortly after tail finishes
    window.setTimeout(() => {
      try {
        filter.disconnect();
        master.disconnect();
      } catch {
        // Ignore
      }
    }, 450);

    notifyAudioUnlocked = true;
    if (ctx.state === 'running') {
      removeUnlockListeners();
    }
  } catch {
    // Fail silently on restricted devices
  }
}

function requestPermissionCompat(): Promise<NotificationPermission> {
  return new Promise((resolve, reject) => {
    try {
      const maybePromise = Notification.requestPermission((cbResult) => {
        resolve(cbResult);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve).catch(reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

async function getReadyServiceWorker(): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return undefined;
  }

  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;

    const timeout = new Promise<undefined>((resolve) => {
      setTimeout(() => resolve(undefined), 1500);
    });
    const ready = await Promise.race([navigator.serviceWorker.ready, timeout]);
    return ready ?? existing;
  } catch {
    return undefined;
  }
}

export async function requestNotificationPermission(): Promise<{
  permission: NotificationPermissionState;
  isInIframe: boolean;
  isIOS: boolean;
  isStandalone: boolean;
  needsIOSInstall: boolean;
  reason?: string;
}> {
  const status = getPlatformNotificationStatus();

  if (status.needsIOSInstall) {
    return {
      permission: 'unsupported',
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: true,
      reason:
        'On iPhone/iPad, Web Push only works after adding Arise to your Home Screen: tap Share -> Add to Home Screen in Safari, open the Home Screen app, then enable Push Alerts.',
    };
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      permission: 'unsupported',
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
      reason: 'This browser does not expose the Web Notifications API.',
    };
  }

  if (Notification.permission === 'granted') {
    return {
      permission: 'granted',
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
    };
  }

  try {
    const result = await requestPermissionCompat();
    if (result === 'denied') {
      return {
        permission: 'denied',
        isInIframe: status.isInIframe,
        isIOS: status.isIOS,
        isStandalone: status.isStandalone,
        needsIOSInstall: false,
        reason: status.isInIframe
          ? 'Browser OS notifications are blocked inside embedded preview frames. Open in a standalone tab or install the app to receive device push alerts.'
          : status.isIOS
            ? 'Notifications are blocked for Arise in iOS Settings -> Notifications -> Arise.'
            : 'Notifications are blocked in your browser site settings. Enable them to receive device alerts.',
      };
    }
    return {
      permission: result,
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
    };
  } catch {
    return {
      permission: Notification.permission,
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
      reason: 'Could not request notification permission in this context.',
    };
  }
}

export async function dispatchSystemNotification(
  title: string,
  body: string,
  tag = 'arise-system-alert'
): Promise<NotificationDispatchResult> {
  const status = getPlatformNotificationStatus();

  if (status.needsIOSInstall) {
    return {
      osDelivered: false,
      permission: 'unsupported',
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: true,
      reason:
        'iOS browsers block Web Push in standard tabs. Add Arise to your Home Screen via Safari Share -> Add to Home Screen for iOS lock-screen push alerts.',
    };
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      osDelivered: false,
      permission: 'unsupported',
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
      reason: 'Web Notifications API is unavailable in this browser.',
    };
  }

  if (Notification.permission !== 'granted') {
    return {
      osDelivered: false,
      permission: Notification.permission,
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
      reason:
        Notification.permission === 'denied' && status.isInIframe
          ? 'OS push alerts are blocked inside preview iframes; open in a new tab or install the PWA.'
          : 'Tap "Enable Background Push" to grant notification permission.',
    };
  }

  try {
    const reg = await getReadyServiceWorker();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
      });
      return {
        osDelivered: true,
        permission: 'granted',
        isInIframe: status.isInIframe,
        isIOS: status.isIOS,
        isStandalone: status.isStandalone,
        needsIOSInstall: false,
      };
    }

    if (status.isIOS) {
      return {
        osDelivered: false,
        permission: 'granted',
        isInIframe: status.isInIframe,
        isIOS: true,
        isStandalone: status.isStandalone,
        needsIOSInstall: false,
        reason:
          'Service worker is still initializing for iOS push. Wait a moment and try again.',
      };
    }

    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    return {
      osDelivered: true,
      permission: 'granted',
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
    };
  } catch (err) {
    return {
      osDelivered: false,
      permission: Notification.permission,
      isInIframe: status.isInIframe,
      isIOS: status.isIOS,
      isStandalone: status.isStandalone,
      needsIOSInstall: false,
      reason: err instanceof Error ? err.message : 'Notification dispatch failed.',
    };
  }
}

export interface WebPushSchedulePayload {
  enabled: boolean;
  reminderTime: string;
  eodEnabled: boolean;
  eodTime: string;
  timeZone: string;
  pendingTodayCount: number;
  hasTrackedTasksToday: boolean;
  xpAtRisk: number;
  currentStreak: number;
  localDateKey: string;
}

export interface WebPushState {
  supported: boolean;
  subscribed: boolean;
  endpoint: string | null;
}

const PUSH_OWNER_TOKEN_KEY = 'arise_push_owner_token_v1';
const PUSH_SUB_ID_KEY = 'arise_push_sub_id_v1';
const PUSH_VAPID_PUB_KEY = 'arise_push_vapid_pub_v1';

let sessionVapidPublicKey: string | null = null;
let lastSyncedScheduleSignature = '';

export function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function hasPushManagerSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function getOrCreatePushOwnerToken(): string {
  try {
    const existing = localStorage.getItem(PUSH_OWNER_TOKEN_KEY);
    if (existing && /^[A-Za-z0-9_-]{16,128}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    const token = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    localStorage.setItem(PUSH_OWNER_TOKEN_KEY, token);
    return token;
  } catch {
    return `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function extractAuthKey(sub: PushSubscription): string | undefined {
  try {
    const json = sub.toJSON();
    return json.keys?.auth;
  } catch {
    return undefined;
  }
}

async function fetchServerVapidPublicKey(forceRefresh = false): Promise<string> {
  if (sessionVapidPublicKey && !forceRefresh) {
    return sessionVapidPublicKey;
  }
  const res = await fetch('/api/push/vapid-public-key');
  if (!res.ok) {
    throw new Error('Failed to retrieve push server key.');
  }
  const data = (await res.json()) as { publicKey?: string };
  if (!data.publicKey) {
    throw new Error('Server did not provide a valid VAPID public key.');
  }
  sessionVapidPublicKey = data.publicKey;
  return data.publicKey;
}

async function registerSubscriptionWithServer(
  sub: PushSubscription,
  schedule: WebPushSchedulePayload,
  vapidPublicKey: string
): Promise<string | null> {
  const ownerToken = getOrCreatePushOwnerToken();
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subscription: sub.toJSON(),
      ownerToken,
      schedule,
    }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    subscriptionId?: string;
    ownerToken?: string;
    error?: string;
  };
  if (!res.ok || !payload.ok) {
    throw new Error(payload.error || 'Unable to register device for background push.');
  }
  try {
    if (payload.subscriptionId) localStorage.setItem(PUSH_SUB_ID_KEY, payload.subscriptionId);
    if (payload.ownerToken) localStorage.setItem(PUSH_OWNER_TOKEN_KEY, payload.ownerToken);
    localStorage.setItem(PUSH_VAPID_PUB_KEY, vapidPublicKey);
  } catch {
    // Ignore storage issues
  }
  lastSyncedScheduleSignature = JSON.stringify({ endpoint: sub.endpoint, schedule });
  return payload.subscriptionId ?? null;
}

export async function getWebPushState(): Promise<WebPushState> {
  if (!hasPushManagerSupport()) {
    return { supported: false, subscribed: false, endpoint: null };
  }
  try {
    const reg = await getReadyServiceWorker();
    if (!reg?.pushManager) {
      return { supported: false, subscribed: false, endpoint: null };
    }
    const existing = await reg.pushManager.getSubscription();
    return {
      supported: true,
      subscribed: Boolean(existing),
      endpoint: existing?.endpoint ?? null,
    };
  } catch {
    return { supported: true, subscribed: false, endpoint: null };
  }
}

export async function ensureWebPushSubscribed(
  schedule: WebPushSchedulePayload
): Promise<{ ok: boolean; subscribed: boolean; endpoint?: string; reason?: string }> {
  const status = getPlatformNotificationStatus();
  if (status.needsIOSInstall) {
    return {
      ok: false,
      subscribed: false,
      reason:
        'Add Arise to your Home Screen in Safari first to enable iOS background push.',
    };
  }
  if (!hasPushManagerSupport()) {
    return {
      ok: false,
      subscribed: false,
      reason: 'PushManager is unavailable in this browser context.',
    };
  }
  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      subscribed: false,
      reason: 'Notification permission is not granted yet.',
    };
  }

  try {
    const reg = await getReadyServiceWorker();
    if (!reg?.pushManager) {
      return {
        ok: false,
        subscribed: false,
        reason: 'Service worker is still starting up. Wait a moment and tap again.',
      };
    }

    const publicKey = await fetchServerVapidPublicKey(true);
    let storedVapidKey: string | null = null;
    try {
      storedVapidKey = localStorage.getItem(PUSH_VAPID_PUB_KEY);
    } catch {
      storedVapidKey = null;
    }

    let sub = await reg.pushManager.getSubscription();
    if (sub && storedVapidKey && storedVapidKey !== publicKey) {
      await sub.unsubscribe().catch(() => false);
      sub = null;
    }

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    await registerSubscriptionWithServer(sub, schedule, publicKey);
    return { ok: true, subscribed: true, endpoint: sub.endpoint };
  } catch (err) {
    return {
      ok: false,
      subscribed: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Unable to subscribe this device to background push notifications.',
    };
  }
}

export async function syncWebPushSchedule(
  schedule: WebPushSchedulePayload,
  force = false
): Promise<boolean> {
  if (!hasPushManagerSupport() || Notification.permission !== 'granted') {
    return false;
  }

  try {
    const reg = await getReadyServiceWorker();
    if (!reg?.pushManager) return false;

    const publicKey = await fetchServerVapidPublicKey(false);
    let storedVapidKey: string | null = null;
    try {
      storedVapidKey = localStorage.getItem(PUSH_VAPID_PUB_KEY);
    } catch {
      storedVapidKey = null;
    }

    let sub = await reg.pushManager.getSubscription();
    if (!sub || (storedVapidKey && storedVapidKey !== publicKey)) {
      const subscribed = await ensureWebPushSubscribed(schedule);
      return subscribed.ok;
    }

    const sig = JSON.stringify({ endpoint: sub.endpoint, schedule });
    if (!force && sig === lastSyncedScheduleSignature) {
      return true;
    }

    const ownerToken = getOrCreatePushOwnerToken();
    const subscriptionId = (() => {
      try {
        return localStorage.getItem(PUSH_SUB_ID_KEY) || undefined;
      } catch {
        return undefined;
      }
    })();

    const res = await fetch('/api/push/sync-schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: sub.endpoint,
        subscriptionId,
        ownerToken,
        authKey: extractAuthKey(sub),
        schedule,
      }),
    });

    if (res.status === 404) {
      await registerSubscriptionWithServer(sub, schedule, publicKey);
      return true;
    }

    if (res.ok) {
      lastSyncedScheduleSignature = sig;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function unsubscribeFromWebPush(): Promise<boolean> {
  if (!hasPushManagerSupport()) return false;
  try {
    const reg = await getReadyServiceWorker();
    const sub = await reg?.pushManager?.getSubscription();
    const ownerToken = getOrCreatePushOwnerToken();
    const subscriptionId = (() => {
      try {
        return localStorage.getItem(PUSH_SUB_ID_KEY) || undefined;
      } catch {
        return undefined;
      }
    })();

    if (sub) {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          subscriptionId,
          ownerToken,
          authKey: extractAuthKey(sub),
        }),
      }).catch(() => {});
      await sub.unsubscribe().catch(() => false);
    }

    try {
      localStorage.removeItem(PUSH_SUB_ID_KEY);
      localStorage.removeItem(PUSH_VAPID_PUB_KEY);
    } catch {
      // Ignore
    }
    lastSyncedScheduleSignature = '';
    return true;
  } catch {
    return false;
  }
}

export async function sendBackgroundPushTest(
  schedule: WebPushSchedulePayload,
  delaySeconds = 10
): Promise<{ ok: boolean; scheduled: boolean; delaySeconds: number; error?: string }> {
  const ensure = await ensureWebPushSubscribed(schedule);
  if (!ensure.ok) {
    return {
      ok: false,
      scheduled: false,
      delaySeconds,
      error: ensure.reason || 'Push subscription could not be initialized.',
    };
  }

  try {
    const reg = await getReadyServiceWorker();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) {
      return {
        ok: false,
        scheduled: false,
        delaySeconds,
        error: 'Device push subscription is unavailable.',
      };
    }

    const ownerToken = getOrCreatePushOwnerToken();
    const subscriptionId = (() => {
      try {
        return localStorage.getItem(PUSH_SUB_ID_KEY) || undefined;
      } catch {
        return undefined;
      }
    })();

    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: sub.endpoint,
        subscriptionId,
        ownerToken,
        authKey: extractAuthKey(sub),
        delaySeconds,
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      scheduled?: boolean;
      delaySeconds?: number;
      error?: string;
    };

    if (!res.ok || !payload.ok) {
      return {
        ok: false,
        scheduled: false,
        delaySeconds,
        error: payload.error || 'Background push test failed.',
      };
    }

    return {
      ok: true,
      scheduled: Boolean(payload.scheduled),
      delaySeconds: payload.delaySeconds ?? delaySeconds,
    };
  } catch (err) {
    return {
      ok: false,
      scheduled: false,
      delaySeconds,
      error: err instanceof Error ? err.message : 'Unable to schedule background push.',
    };
  }
}

