import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import systemMinorBackdropImg from '../assets/images/system_minor_backdrop_1798051069709.jpg';
import {
  dismissActiveNotification,
  dismissToast,
  preloadSystemWindowAsset,
  subscribeSystemNotify,
  SYSTEM_WINDOW_ASSET,
  SystemNotificationItem,
  SystemNotifySnapshot,
  SystemNotifyType,
} from '../lib/systemNotify';

interface VariantTheme {
  imageFilter: string;
  fallbackGradient: string;
  outerBorder: string;
  innerBorder: string;
  bracketStroke: string;
  headerAccent: string;
  glowShadow: string;
  stampDefault: string;
  lineFlashBg: string;
  textGlow: string;
  isDanger: boolean;
  isLarger: boolean;
  hasBurst: boolean;
  hasSparkles: boolean;
  hasShake: boolean;
  isFullTakeover: boolean;
}

function getVariantTheme(type: SystemNotifyType): VariantTheme {
  switch (type) {
    case 'quest_complete':
      return {
        imageFilter: 'hue-rotate(-8deg) saturate(1.28) brightness(1.08)',
        fallbackGradient: 'linear-gradient(160deg, #061838 0%, #0b335f 55%, #040d21 100%)',
        outerBorder: 'border-cyan-300/75',
        innerBorder: 'border-white/35',
        bracketStroke: '#67e8f9',
        headerAccent: 'text-cyan-200',
        glowShadow: '0 0 36px -6px rgba(103, 232, 249, 0.55), 0 0 18px -4px rgba(255, 255, 255, 0.25)',
        stampDefault: 'QUEST COMPLETE',
        lineFlashBg: 'bg-cyan-200 shadow-[0_0_24px_6px_rgba(103,232,249,0.95)]',
        textGlow: '0 0 12px rgba(103, 232, 249, 0.45)',
        isDanger: false,
        isLarger: false,
        hasBurst: false,
        hasSparkles: false,
        hasShake: false,
        isFullTakeover: false,
      };
    case 'quest_fail':
    case 'warning':
      return {
        imageFilter: 'hue-rotate(152deg) saturate(1.75) brightness(0.96)',
        fallbackGradient: 'linear-gradient(160deg, #2b0710 0%, #580b1d 52%, #140308 100%)',
        outerBorder: 'border-rose-400/80',
        innerBorder: 'border-rose-300/35',
        bracketStroke: '#fb7185',
        headerAccent: 'text-rose-200',
        glowShadow: '0 0 38px -6px rgba(244, 63, 94, 0.6)',
        stampDefault: type === 'warning' ? 'WARNING' : 'QUEST FAILED',
        lineFlashBg: 'bg-rose-400 shadow-[0_0_24px_6px_rgba(244,63,94,0.95)]',
        textGlow: '0 0 12px rgba(251, 113, 133, 0.45)',
        isDanger: true,
        isLarger: false,
        hasBurst: false,
        hasSparkles: false,
        hasShake: true,
        isFullTakeover: false,
      };
    case 'level_up':
      return {
        imageFilter: 'hue-rotate(12deg) saturate(1.38) brightness(1.12)',
        fallbackGradient: 'linear-gradient(160deg, #071947 0%, #16448a 52%, #050b24 100%)',
        outerBorder: 'border-sky-300/85',
        innerBorder: 'border-cyan-200/45',
        bracketStroke: '#7dd3fc',
        headerAccent: 'text-sky-100',
        glowShadow: '0 0 54px -4px rgba(56, 189, 248, 0.72), 0 0 24px rgba(224, 242, 254, 0.35)',
        stampDefault: 'LEVEL UP',
        lineFlashBg: 'bg-sky-200 shadow-[0_0_28px_8px_rgba(56,189,248,0.98)]',
        textGlow: '0 0 16px rgba(125, 211, 252, 0.6)',
        isDanger: false,
        isLarger: true,
        hasBurst: true,
        hasSparkles: false,
        hasShake: false,
        isFullTakeover: false,
      };
    case 'rank_up':
    case 'title_badge':
      return {
        imageFilter: 'hue-rotate(228deg) saturate(1.58) brightness(1.04)',
        fallbackGradient: 'linear-gradient(160deg, #1a0d3b 0%, #441f70 50%, #24130a 100%)',
        outerBorder: 'border-amber-300/80',
        innerBorder: 'border-purple-300/45',
        bracketStroke: '#fcd34d',
        headerAccent: 'text-amber-200',
        glowShadow: '0 0 42px -6px rgba(251, 191, 36, 0.45), 0 0 34px -6px rgba(168, 85, 247, 0.5)',
        stampDefault: type === 'rank_up' ? 'RANK ASCENSION' : 'TITLE / BADGE',
        lineFlashBg: 'bg-amber-200 shadow-[0_0_24px_6px_rgba(251,191,36,0.9)]',
        textGlow: '0 0 12px rgba(252, 211, 77, 0.45)',
        isDanger: false,
        isLarger: type === 'rank_up',
        hasBurst: false,
        hasSparkles: true,
        hasShake: false,
        isFullTakeover: false,
      };
    case 'penalty':
      return {
        imageFilter: 'hue-rotate(148deg) saturate(1.9) brightness(0.9)',
        fallbackGradient: 'linear-gradient(160deg, #29030a 0%, #63081a 52%, #110105 100%)',
        outerBorder: 'border-rose-500/90',
        innerBorder: 'border-rose-300/40',
        bracketStroke: '#f43f5e',
        headerAccent: 'text-rose-200',
        glowShadow: '0 0 56px -4px rgba(225, 29, 72, 0.78)',
        stampDefault: 'WARNING',
        lineFlashBg: 'bg-rose-400 shadow-[0_0_28px_8px_rgba(225,29,72,0.95)]',
        textGlow: '0 0 14px rgba(244, 63, 94, 0.6)',
        isDanger: true,
        isLarger: true,
        hasBurst: false,
        hasSparkles: false,
        hasShake: true,
        isFullTakeover: true,
      };
    case 'ai_message':
      return {
        imageFilter: 'hue-rotate(-4deg) saturate(1.18)',
        fallbackGradient: 'linear-gradient(160deg, #061332 0%, #0d2a64 55%, #04091b 100%)',
        outerBorder: 'border-sky-400/75',
        innerBorder: 'border-cyan-300/35',
        bracketStroke: '#38bdf8',
        headerAccent: 'text-sky-200',
        glowShadow: '0 0 34px -6px rgba(56, 189, 248, 0.5)',
        stampDefault: 'SYSTEM MESSAGE',
        lineFlashBg: 'bg-sky-300 shadow-[0_0_22px_5px_rgba(56,189,248,0.9)]',
        textGlow: '0 0 10px rgba(56, 189, 248, 0.42)',
        isDanger: false,
        isLarger: false,
        hasBurst: false,
        hasSparkles: false,
        hasShake: false,
        isFullTakeover: false,
      };
    case 'info':
    default:
      return {
        imageFilter: 'hue-rotate(0deg) saturate(1.12)',
        fallbackGradient: 'linear-gradient(160deg, #071433 0%, #0f295c 55%, #04091a 100%)',
        outerBorder: 'border-cyan-400/70',
        innerBorder: 'border-sky-300/30',
        bracketStroke: '#22d3ee',
        headerAccent: 'text-cyan-200',
        glowShadow: '0 0 32px -6px rgba(34, 211, 238, 0.48)',
        stampDefault: 'QUEST INFO',
        lineFlashBg: 'bg-cyan-300 shadow-[0_0_20px_5px_rgba(34,211,238,0.9)]',
        textGlow: '0 0 10px rgba(34, 211, 238, 0.38)',
        isDanger: false,
        isLarger: false,
        hasBurst: false,
        hasSparkles: false,
        hasShake: false,
        isFullTakeover: false,
      };
  }
}

const SPARKLE_POSITIONS = [
  { top: '12%', left: '14%', delay: '0ms', size: 10 },
  { top: '20%', left: '84%', delay: '280ms', size: 12 },
  { top: '68%', left: '10%', delay: '520ms', size: 9 },
  { top: '76%', left: '88%', delay: '160ms', size: 11 },
  { top: '38%', left: '92%', delay: '680ms', size: 8 },
  { top: '86%', left: '28%', delay: '400ms', size: 10 },
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useCountUpNumber(
  target: number | undefined,
  activeId: string,
  reducedMotion: boolean,
  start = 0,
  durationMs = 760
): number {
  const [value, setValue] = useState<number>(reducedMotion ? (target ?? start) : start);

  useEffect(() => {
    if (typeof target !== 'number' || !Number.isFinite(target)) {
      return;
    }
    if (reducedMotion || target === start) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const startedAt = performance.now();

    const step = (now: number) => {
      const elapsed = now - startedAt;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(start + (target - start) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    setValue(start);
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, activeId, reducedMotion, start, durationMs]);

  return value;
}

const MinorSystemBanner: React.FC<{
  item: SystemNotificationItem;
  reducedMotion: boolean;
  minorAssetReady: boolean;
}> = ({ item, reducedMotion, minorAssetReady }) => {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  const isInfo = item.type === 'info';
  const bracketColor = isInfo ? '#38bdf8' : '#67e8f9';
  const hasStats =
    typeof item.stats?.xp === 'number' && item.stats.xp > 0 ||
    typeof item.stats?.points === 'number' && item.stats.points > 0 ||
    typeof item.stats?.streakBonusPct === 'number' && item.stats.streakBonusPct > 0 ||
    Boolean(item.stats?.countLabel);

  const beginClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const delay = reducedMotion ? 120 : 180;
    exitTimerRef.current = window.setTimeout(() => {
      dismissToast(item.id);
    }, delay);
  }, [item.id, reducedMotion]);

  useEffect(() => {
    const autoTimer = window.setTimeout(() => {
      beginClose();
    }, item.durationMs);
    return () => {
      window.clearTimeout(autoTimer);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, [item.durationMs, beginClose]);

  const fallbackGradient = isInfo
    ? 'linear-gradient(135deg, #040d21 0%, #092045 50%, #040c1e 100%)'
    : 'linear-gradient(135deg, #041129 0%, #0b2d58 50%, #040d21 100%)';

  return (
    <motion.div
      layout
      initial={reducedMotion ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, transition: { duration: 0.12 } }}
      transition={{ layout: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
      className="pointer-events-auto relative w-full"
    >
      {/* Brief Horizontal Beam Flash on Entrance */}
      {!reducedMotion && !closing && (
        <span
          aria-hidden="true"
          className={
            isInfo
              ? 'pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] rounded-full bg-sky-300 shadow-[0_0_16px_4px_rgba(56,189,248,0.85)] sys-minor-line-flash z-20'
              : 'pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] rounded-full bg-cyan-200 shadow-[0_0_20px_5px_rgba(103,232,249,0.95)] sys-minor-line-flash z-20'
          }
        />
      )}

      <div
        role="status"
        onClick={beginClose}
        style={{
          boxShadow: isInfo
            ? '0 10px 28px -10px rgba(2, 6, 23, 0.9), 0 0 22px -10px rgba(56, 189, 248, 0.45)'
            : '0 12px 32px -10px rgba(2, 6, 23, 0.92), 0 0 28px -8px rgba(103, 232, 249, 0.55)',
        }}
        className={`relative overflow-hidden rounded-sm cursor-pointer select-none backdrop-blur-md ${
          closing
            ? reducedMotion
              ? 'sys-fade-out-only'
              : 'sys-minor-collapse'
            : reducedMotion
              ? 'sys-fade-in-only'
              : 'sys-minor-unfold'
        }`}
      >
        {/* Generated Simplified Holographic Backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: minorAssetReady
              ? `url("${systemMinorBackdropImg}")`
              : fallbackGradient,
            filter: minorAssetReady
              ? isInfo
                ? 'saturate(0.92) brightness(0.94)'
                : 'saturate(1.18) brightness(1.06)'
              : undefined,
          }}
        />

        {/* Dark Navy Readability Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundColor: isInfo ? 'rgba(3, 9, 24, 0.48)' : 'rgba(3, 10, 26, 0.38)',
          }}
        />

        {/* Subtle Hairline Border */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 border pointer-events-none ${
            isInfo ? 'border-sky-400/50' : 'border-cyan-300/65'
          }`}
        />

        {/* Single Diagonal Light Sweep */}
        {!reducedMotion && !closing && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 sys-toast-sweep"
            style={{
              background: isInfo
                ? 'linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.2) 50%, transparent 100%)'
                : 'linear-gradient(90deg, transparent 0%, rgba(103, 232, 249, 0.3) 50%, transparent 100%)',
            }}
          />
        )}

        {/* Minimalist Corner Brackets */}
        <svg aria-hidden="true" viewBox="0 0 16 16" className="absolute top-[2px] left-[2px] w-3 h-3 pointer-events-none">
          <path d="M1 11V1H11" fill="none" stroke={bracketColor} strokeWidth="2" strokeLinecap="square" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 16 16" className="absolute top-[2px] right-[2px] w-3 h-3 pointer-events-none">
          <path d="M5 1H15V11" fill="none" stroke={bracketColor} strokeWidth="2" strokeLinecap="square" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 16 16" className="absolute bottom-[2px] left-[2px] w-3 h-3 pointer-events-none">
          <path d="M1 5V15H11" fill="none" stroke={bracketColor} strokeWidth="2" strokeLinecap="square" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 16 16" className="absolute bottom-[2px] right-[2px] w-3 h-3 pointer-events-none">
          <path d="M5 15H15V5" fill="none" stroke={bracketColor} strokeWidth="2" strokeLinecap="square" />
        </svg>

        {/* Content */}
        <div className="relative z-10 px-4 py-2.5 flex items-center gap-3">
          {isInfo ? (
            <span className="w-7 h-7 rounded-sm border border-sky-400/55 bg-sky-500/12 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 20 20" className="w-4 h-4 text-sky-300" aria-hidden="true">
                <rect
                  x="2.5"
                  y="2.5"
                  width="15"
                  height="15"
                  rx="1.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M10 6.2V10.6M10 13.6H10.01"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          ) : (
            <span className="w-7 h-7 rounded-full border border-cyan-300/75 bg-cyan-400/15 flex items-center justify-center shrink-0 shadow-[0_0_12px_-2px_rgba(103,232,249,0.6)]">
              <svg viewBox="0 0 16 16" className="w-4 h-4 text-cyan-200" aria-hidden="true">
                <motion.path
                  d="M3.2 8.4L6.4 11.6L12.8 4.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={reducedMotion ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.28, delay: 0.08, ease: 'easeOut' }}
                />
              </svg>
            </span>
          )}

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] leading-none ${
                  isInfo ? 'text-sky-300/95' : 'text-cyan-200'
                }`}
              >
                {item.stamp || (isInfo ? 'SYSTEM INFO' : 'QUEST COMPLETE')}
              </span>
            </div>

            <p className="text-[13px] font-semibold text-white leading-tight truncate">
              {item.title}
            </p>

            {isInfo || (!hasStats && item.body) ? (
              <p className="text-[11.5px] text-slate-200/90 leading-snug line-clamp-2">
                {item.body}
              </p>
            ) : (
              <p className="text-[11px] font-mono tabular-nums text-cyan-200 flex flex-wrap items-center gap-x-2.5 leading-snug">
                {typeof item.stats?.xp === 'number' && item.stats.xp > 0 && (
                  <span className="font-semibold">+{item.stats.xp} XP</span>
                )}
                {typeof item.stats?.points === 'number' && item.stats.points > 0 && (
                  <span className="text-violet-200 font-semibold">+{item.stats.points} pts</span>
                )}
                {typeof item.stats?.streakBonusPct === 'number' && item.stats.streakBonusPct > 0 && (
                  <span className="text-sky-300">+{item.stats.streakBonusPct}% streak</span>
                )}
                {item.stats?.countLabel && (
                  <span className="text-slate-200">{item.stats.countLabel}</span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Hairline Auto-Dismiss Countdown */}
        {!reducedMotion && (
          <div
            aria-hidden="true"
            style={{ animationDuration: `${item.durationMs}ms` }}
            className={`absolute bottom-0 left-0 right-0 h-[2px] sys-minor-timer ${
              isInfo ? 'bg-sky-400/75' : 'bg-cyan-300/90'
            }`}
          />
        )}
      </div>
    </motion.div>
  );
};

export const SystemNotificationHost: React.FC = () => {
  const [snapshot, setSnapshot] = useState<SystemNotifySnapshot>({
    active: null,
    toasts: [],
    queueLength: 0,
    assetStatus: 'idle',
  });
  const [minorAssetStatus, setMinorAssetStatus] = useState<'idle' | 'loaded' | 'failed'>('idle');
  const [closingId, setClosingId] = useState<string | null>(null);
  const [typedLength, setTypedLength] = useState(0);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const closeTimerRef = useRef<number | null>(null);
  const autoDismissTimerRef = useRef<number | null>(null);
  const closingIdRef = useRef<string | null>(null);
  const reducedMotionRef = useRef<boolean>(reducedMotion);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    void preloadSystemWindowAsset();
    const img = new Image();
    img.onload = () => setMinorAssetStatus('loaded');
    img.onerror = () => setMinorAssetStatus('failed');
    img.src = systemMinorBackdropImg;
    return subscribeSystemNotify(setSnapshot);
  }, []);

  const active = snapshot.active;
  const activeId = active?.id ?? null;
  const isClosing = Boolean(active && closingId === active.id);

  const triggerDismiss = useCallback((item: SystemNotificationItem | null) => {
    if (!item) return;
    if (closingIdRef.current !== null) return;

    if (autoDismissTimerRef.current !== null) {
      window.clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    closingIdRef.current = item.id;
    setClosingId(item.id);
    const exitDelay = reducedMotionRef.current ? 160 : 250;
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      closingIdRef.current = null;
      setClosingId(null);
      setActionBusyId(null);
      dismissActiveNotification(item.id);
    }, exitDelay);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (autoDismissTimerRef.current !== null) window.clearTimeout(autoDismissTimerRef.current);
    };
  }, []);

  // Typewriter reveal + clean timer reset strictly when activeId changes
  useEffect(() => {
    if (autoDismissTimerRef.current !== null) {
      window.clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    closingIdRef.current = null;
    setClosingId(null);
    setActionBusyId(null);

    if (!activeId || !active) {
      setTypedLength(0);
      return;
    }

    const fullLen = active.body.length;
    const isInstantReadable =
      active.type === 'info' || active.type === 'ai_message';
    if (reducedMotionRef.current || fullLen === 0 || isInstantReadable) {
      setTypedLength(fullLen);
      return;
    }

    setTypedLength(0);
    const stepChars = fullLen > 110 ? 4 : fullLen > 50 ? 3 : 2;
    const intervalMs = Math.max(
      8,
      Math.min(18, Math.floor(550 / Math.max(1, fullLen / stepChars)))
    );
    const timer = window.setInterval(() => {
      setTypedLength((prev) => {
        const next = Math.min(fullLen, prev + stepChars);
        if (next >= fullLen) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
    };
    // Keyed strictly on activeId so queued items never reset or shorten the active reveal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // Isolated auto-dismiss timer per activeId (includes opening unfold lead time)
  useEffect(() => {
    if (!activeId || !active || active.requiresTap) return;

    const itemSnapshot = active;
    const openLeadMs = reducedMotionRef.current ? 0 : 450;
    const totalWaitMs = itemSnapshot.durationMs + openLeadMs;

    const timer = window.setTimeout(() => {
      autoDismissTimerRef.current = null;
      triggerDismiss(itemSnapshot);
    }, totalWaitMs);
    autoDismissTimerRef.current = timer;

    return () => {
      window.clearTimeout(timer);
      if (autoDismissTimerRef.current === timer) {
        autoDismissTimerRef.current = null;
      }
    };
    // Keyed strictly on activeId so queueing another notification never resets/shortens duration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, triggerDismiss]);

  const theme = useMemo(
    () => (active ? getVariantTheme(active.type) : getVariantTheme('info')),
    [active]
  );

  const animatedXp = useCountUpNumber(
    active?.stats?.xp,
    active?.id ?? '',
    reducedMotion,
    0,
    720
  );
  const animatedPoints = useCountUpNumber(
    active?.stats?.points,
    active?.id ?? '',
    reducedMotion,
    0,
    720
  );
  const animatedPenaltyXp = useCountUpNumber(
    active?.stats?.penaltyXp,
    active?.id ?? '',
    reducedMotion,
    0,
    720
  );
  const animatedToLevel = useCountUpNumber(
    active?.stats?.toLevel,
    active?.id ?? '',
    reducedMotion,
    active?.stats?.fromLevel ?? 1,
    850
  );

  const visibleBody = active ? active.body.slice(0, typedLength) : '';
  const isTyping = active ? typedLength < active.body.length : false;
  const stampLabel = active ? active.stamp || theme.stampDefault : '';
  const imageReady = snapshot.assetStatus !== 'failed';

  const handleBackdropOrPanelTap = () => {
    if (!active || actionBusyId || closingIdRef.current !== null) return;
    triggerDismiss(active);
  };

  return (
    <>
      {/* Nonblocking Top-Center Minor Holographic Notification Stack (Mobile & Desktop) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 w-[calc(100vw-1.5rem)] max-w-[390px] z-[85] flex flex-col gap-2 pt-safe"
      >
        <AnimatePresence initial={false}>
          {snapshot.toasts.map((item) => (
            <MinorSystemBanner
              key={item.id}
              item={item}
              reducedMotion={reducedMotion}
              minorAssetReady={minorAssetStatus !== 'failed'}
            />
          ))}
        </AnimatePresence>
      </div>

      {active && (
        <div
          key={active.id}
          role="dialog"
          aria-modal="true"
          aria-live="assertive"
          aria-label={active.title}
          onClick={handleBackdropOrPanelTap}
          className={`fixed inset-0 z-[90] flex items-center justify-center sys-safe-insets select-none cursor-pointer ${
        isClosing
          ? reducedMotion
            ? 'sys-fade-out-only'
            : 'sys-backdrop-out'
          : reducedMotion
            ? 'sys-fade-in-only'
            : 'sys-backdrop-in'
      }`}
    >
      {/* Dimmed Backdrop or Full-Screen Dark-Red Penalty Takeover */}
      {theme.isFullTakeover ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#140207]/90 sys-penalty-vignette pointer-events-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#020510]/72 backdrop-blur-[2px] pointer-events-none"
        />
      )}

      {/* Center Stage Wrapper (screen shake on fail, radial burst / shockwave on level-up) */}
      <div
        className={`relative w-full flex items-center justify-center ${
          theme.isLarger ? 'max-w-lg' : 'max-w-md'
        } ${
          theme.hasShake && !reducedMotion && !isClosing ? 'sys-screen-shake' : ''
        }`}
      >
        {/* Opening Horizontal Line Flash */}
        {!reducedMotion && !isClosing && (
          <div
            aria-hidden="true"
            className={`absolute left-0 right-0 top-1/2 h-[2px] rounded-full pointer-events-none sys-center-flash ${theme.lineFlashBg}`}
          />
        )}

        {/* Level-Up Radial Light Burst & Shockwave Ring Behind Window */}
        {theme.hasBurst && !reducedMotion && !isClosing && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-visible"
          >
            <div
              className="absolute left-1/2 top-1/2 w-80 h-80 rounded-full sys-radial-burst"
              style={{
                background:
                  'radial-gradient(circle, rgba(125,211,252,0.55) 0%, rgba(56,189,248,0.2) 45%, transparent 72%)',
              }}
            />
            <svg
              viewBox="0 0 200 200"
              className="absolute left-1/2 top-1/2 w-72 h-72 sys-shockwave-ring"
            >
              <circle
                cx="100"
                cy="100"
                r="76"
                fill="none"
                stroke="rgba(125,211,252,0.75)"
                strokeWidth="2.2"
              />
              <circle
                cx="100"
                cy="100"
                r="62"
                fill="none"
                stroke="rgba(224,242,254,0.45)"
                strokeWidth="1.2"
                strokeDasharray="6 6"
              />
            </svg>
          </div>
        )}

        {/* Rank-Up / Title / Badge Sparkle Particles */}
        {theme.hasSparkles && !reducedMotion && !isClosing && (
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none z-20">
            {SPARKLE_POSITIONS.map((sp, idx) => (
              <svg
                key={idx}
                viewBox="0 0 24 24"
                style={{
                  top: sp.top,
                  left: sp.left,
                  width: sp.size,
                  height: sp.size,
                  animationDelay: sp.delay,
                }}
                className="absolute sys-sparkle text-amber-300 drop-shadow-[0_0_6px_rgba(252,211,77,0.9)]"
              >
                <path
                  fill="currentColor"
                  d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4Z"
                />
              </svg>
            ))}
          </div>
        )}

        {/* Main Solo Leveling System Panel */}
        <div
          style={{ boxShadow: theme.glowShadow }}
          className={`relative w-full max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-sm backdrop-blur-md ${
            isClosing
              ? reducedMotion
                ? 'sys-fade-out-only'
                : 'sys-window-close'
              : reducedMotion
                ? 'sys-fade-in-only'
                : 'sys-window-open'
          } ${
            theme.isFullTakeover && !reducedMotion && !isClosing
              ? 'sys-jagged-glitch'
              : theme.hasShake && !reducedMotion && !isClosing
                ? 'sys-red-glitch'
                : ''
          }`}
        >
          {/* Layer 1 (bottom): Local System Texture Image with per-variant hue-rotate + saturate, or navy-to-blue gradient fallback */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: imageReady
                ? `url("${SYSTEM_WINDOW_ASSET}")`
                : theme.fallbackGradient,
              filter: imageReady ? theme.imageFilter : undefined,
            }}
          />

          {/* Layer 2: Dark Navy Overlay (~55% opacity) for text readability */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              backgroundColor: theme.isDanger
                ? 'rgba(20, 5, 12, 0.58)'
                : 'rgba(4, 10, 26, 0.55)',
            }}
          />

          {/* Layer 3: Faint Drifting Scanlines */}
          <div
            aria-hidden="true"
            className="absolute -top-4 left-0 right-0 -bottom-4 sys-scanlines opacity-75 pointer-events-none"
          />

          {/* Layer 4: Thin Glowing Cyan (or Variant) Double Border */}
          <div
            aria-hidden="true"
            className={`absolute inset-0 border ${theme.outerBorder} pointer-events-none sys-border-pulse`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-[4px] border ${theme.innerBorder} pointer-events-none`}
          />

          {/* Layer 5: Slow Light Sweep */}
          <div
            aria-hidden="true"
            className="absolute inset-0 overflow-hidden pointer-events-none"
          >
            <div
              className="w-1/3 h-full sys-light-sweep"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.16) 50%, transparent 100%)',
              }}
            />
          </div>

          {/* Layer 6: Bright SVG Corner Brackets */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute top-1 left-1 w-5 h-5 pointer-events-none"
          >
            <path
              d="M2 16V2H16"
              fill="none"
              stroke={theme.bracketStroke}
              strokeWidth="2.5"
              strokeLinecap="square"
            />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute top-1 right-1 w-5 h-5 pointer-events-none"
          >
            <path
              d="M8 2H22V16"
              fill="none"
              stroke={theme.bracketStroke}
              strokeWidth="2.5"
              strokeLinecap="square"
            />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute bottom-1 left-1 w-5 h-5 pointer-events-none"
          >
            <path
              d="M2 8V22H16"
              fill="none"
              stroke={theme.bracketStroke}
              strokeWidth="2.5"
              strokeLinecap="square"
            />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute bottom-1 right-1 w-5 h-5 pointer-events-none"
          >
            <path
              d="M8 22H22V8"
              fill="none"
              stroke={theme.bracketStroke}
              strokeWidth="2.5"
              strokeLinecap="square"
            />
          </svg>

          {/* Foreground Content */}
          <div className="relative z-10 px-5 py-4 sm:px-6 sm:py-5 space-y-3">
            {/* Header Strip: Small Icon + Spaced Uppercase Monospace "NOTIFICATION" */}
            <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-2.5">
              <div className="flex items-center gap-2.5">
                {theme.isDanger ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-5 h-5 shrink-0 text-rose-300 drop-shadow-[0_0_8px_rgba(251,113,133,0.85)]"
                  >
                    <path
                      d="M12 3L22 20H2L12 3Z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M12 9.5V14.2M12 17.2H12.01"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    className={`w-5 h-5 shrink-0 ${theme.headerAccent}`}
                  >
                    <rect
                      x="3.5"
                      y="3.5"
                      width="17"
                      height="17"
                      rx="2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                    <path
                      d="M12 7.5V13.2M12 16.5H12.01"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
                <span
                  style={{ textShadow: theme.textGlow }}
                  className={`font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.28em] ${theme.headerAccent}`}
                >
                  NOTIFICATION
                </span>
              </div>

              <span
                style={{ textShadow: theme.textGlow }}
                className={`font-mono text-[10px] sm:text-xs font-bold uppercase tracking-[0.18em] px-2 py-0.5 border ${theme.innerBorder} bg-black/35 ${theme.headerAccent}`}
              >
                {stampLabel}
              </span>
            </div>

            {/* Main Window Title + Typed Sans-Serif Body */}
            <div className="space-y-1.5 text-center sm:text-left">
              <h2
                style={{ textShadow: theme.textGlow }}
                className="font-mono text-[15px] sm:text-base font-bold tracking-wide text-white uppercase"
              >
                {active.title}
              </h2>

              <p
                style={{ textShadow: theme.textGlow }}
                className="font-sans text-[13.5px] sm:text-sm text-slate-100/95 leading-snug min-h-[1.9rem] max-w-[60ch]"
              >
                {visibleBody}
                {isTyping && !reducedMotion && (
                  <span
                    aria-hidden="true"
                    className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-current animate-pulse"
                  />
                )}
              </p>
            </div>

            {/* Count-Up Numeric Readouts (Level, XP, Points, Penalty XP, Streak Bonus) */}
            {(typeof active.stats?.toLevel === 'number' ||
              typeof active.stats?.xp === 'number' ||
              typeof active.stats?.points === 'number' ||
              typeof active.stats?.penaltyXp === 'number' ||
              typeof active.stats?.streakBonusPct === 'number' ||
              active.stats?.countLabel) && (
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center sm:justify-start gap-3 pt-1">
                {typeof active.stats?.toLevel === 'number' && (
                  <div className="px-3.5 py-2 border border-sky-300/45 bg-sky-950/55 rounded-sm font-mono tabular-nums">
                    <span className="block text-[10px] uppercase tracking-widest text-sky-300/80">
                      Hunter Level
                    </span>
                    <span className="text-base sm:text-lg font-bold text-white">
                      {typeof active.stats.fromLevel === 'number'
                        ? `Lv ${active.stats.fromLevel} → Lv ${animatedToLevel}`
                        : `Lv ${animatedToLevel}`}
                    </span>
                  </div>
                )}

                {typeof active.stats?.xp === 'number' && active.stats.xp > 0 && (
                  <div className="px-3.5 py-2 border border-cyan-300/45 bg-cyan-950/50 rounded-sm font-mono tabular-nums">
                    <span className="block text-[10px] uppercase tracking-widest text-cyan-200/80">
                      Experience
                    </span>
                    <span className="text-base sm:text-lg font-bold text-white">
                      +{animatedXp} XP
                    </span>
                  </div>
                )}

                {typeof active.stats?.points === 'number' && active.stats.points > 0 && (
                  <div className="px-3.5 py-2 border border-purple-300/45 bg-purple-950/45 rounded-sm font-mono tabular-nums">
                    <span className="block text-[10px] uppercase tracking-widest text-purple-200/80">
                      Reward Pts
                    </span>
                    <span className="text-base sm:text-lg font-bold text-purple-100">
                      +{animatedPoints} pts
                    </span>
                  </div>
                )}

                {typeof active.stats?.streakBonusPct === 'number' &&
                  active.stats.streakBonusPct > 0 && (
                    <div className="px-3.5 py-2 border border-sky-300/35 bg-slate-950/60 rounded-sm font-mono tabular-nums">
                      <span className="block text-[10px] uppercase tracking-widest text-sky-300/80">
                        Streak Bonus
                      </span>
                      <span className="text-base sm:text-lg font-bold text-sky-200">
                        +{active.stats.streakBonusPct}%
                      </span>
                    </div>
                  )}

                {typeof active.stats?.penaltyXp === 'number' &&
                  active.stats.penaltyXp > 0 && (
                    <div className="px-3.5 py-2 border border-rose-400/55 bg-rose-950/55 rounded-sm font-mono tabular-nums">
                      <span className="block text-[10px] uppercase tracking-widest text-rose-200/80">
                        XP Penalty
                      </span>
                      <span className="text-base sm:text-lg font-bold text-rose-200">
                        -{animatedPenaltyXp} XP
                      </span>
                    </div>
                  )}

                {active.stats?.countLabel && (
                  <div className="px-3.5 py-2 border border-white/25 bg-black/40 rounded-sm font-mono tabular-nums">
                    <span className="block text-[10px] uppercase tracking-widest text-slate-300/80">
                      Status
                    </span>
                    <span className="text-sm sm:text-base font-bold text-white">
                      {active.stats.countLabel}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Embedded Interactive Choice Buttons (e.g. Penalty Judgment choices) */}
            {active.actions && active.actions.length > 0 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2"
              >
                {active.actions.map((action) => {
                  const toneClasses =
                    action.tone === 'danger'
                      ? 'border-rose-400/70 bg-rose-950/75 hover:bg-rose-900/90 text-rose-100'
                      : action.tone === 'primary'
                        ? 'border-purple-400/75 bg-purple-950/70 hover:bg-purple-900/85 text-purple-100'
                        : 'border-cyan-400/60 bg-slate-950/80 hover:bg-slate-900 text-slate-100';

                  return (
                    <button
                      key={action.id}
                      type="button"
                      disabled={Boolean(actionBusyId)}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (actionBusyId) return;
                        setActionBusyId(action.id);
                        try {
                          await action.onSelect();
                        } finally {
                          triggerDismiss(active);
                        }
                      }}
                      className={`min-h-[48px] px-4 py-2.5 rounded-sm border text-left transition-colors cursor-pointer disabled:opacity-60 ${toneClasses}`}
                    >
                      <span className="block font-mono text-xs font-bold uppercase tracking-wider">
                        {actionBusyId === action.id ? 'Processing...' : action.label}
                      </span>
                      {action.sublabel && (
                        <span className="block text-[11px] text-slate-300 mt-0.5">
                          {action.sublabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Footer Prompt */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.18em] text-slate-300/85">
              <span>
                {active.requiresTap
                  ? 'Tap anywhere to acknowledge'
                  : 'Tap anywhere to close'}
              </span>
              {snapshot.queueLength > 0 && (
                <span className={theme.headerAccent}>
                  +{snapshot.queueLength} queued
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
        </div>
      )}
    </>
  );
};
