import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, Shield, ShieldAlert, X } from 'lucide-react';
import { PenaltyState } from '../lib/systemEngine';
import { formatCountdown } from './PenaltyModal';
import { popoverVariants, snappySpring } from '../lib/motionPresets';
import { cn } from '../lib/cn';

export interface MissedQuestRingIndicatorProps {
  penalty: PenaltyState | null;
  totalXp: number;
  streakShields: number;
  dimensionSecondsLeft: number;
  activeTab: string;
  variant: 'mobile-header' | 'desktop-fixed';
  onOpenPenaltyModal: () => void;
  onAbandonDimension: () => Promise<void>;
}

const CX = 18;
const CY = 18;
const RADIUS = 13.5;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

// 3 symmetrical 98° arcs separated by 22° center-to-center gaps, centered cleanly at 12 o'clock
const SEGMENT_PATHS: readonly string[] = [
  describeArc(CX, CY, RADIUS, -79, 19),
  describeArc(CX, CY, RADIUS, 41, 139),
  describeArc(CX, CY, RADIUS, 161, 259),
];

export function isMissedQuestIndicatorVisible(penalty: PenaltyState | null): boolean {
  if (!penalty) return false;
  if (penalty.mode === 'choice' || penalty.mode === 'dimension') return true;
  if (penalty.mode === 'warning' && (penalty.missedTasksCount ?? 0) >= 1) return true;
  if (penalty.active) return true;
  return (penalty.missedTasksCount ?? 0) >= 1;
}

export const MissedQuestRingIndicator: React.FC<MissedQuestRingIndicatorProps> = ({
  penalty,
  totalXp,
  streakShields,
  dimensionSecondsLeft,
  activeTab,
  variant,
  onOpenPenaltyModal,
  onAbandonDimension,
}) => {
  const [open, setOpen] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const visible = isMissedQuestIndicatorVisible(penalty);
  const mode = penalty?.mode;
  const isChoice = mode === 'choice';
  const isDimension = mode === 'dimension';
  const isLegacyRecovery = Boolean(penalty?.active && !isChoice && !isDimension);
  const isCritical = isChoice || isDimension || isLegacyRecovery;

  const rawMissed = Math.max(0, penalty?.missedTasksCount ?? 0);
  const filledSegments = isCritical ? 3 : Math.min(3, rawMissed);

  const stage: 'amber' | 'orange' | 'critical' =
    isCritical || filledSegments >= 3
      ? 'critical'
      : filledSegments === 2
        ? 'orange'
        : 'amber';

  const prevFilledRef = useRef<number>(filledSegments);
  useEffect(() => {
    if (filledSegments > prevFilledRef.current) {
      setPulseKey((k) => k + 1);
    }
    prevFilledRef.current = filledSegments;
  }, [filledSegments]);

  useEffect(() => {
    setOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!visible) setOpen(false);
  }, [visible]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const strokeColor =
    stage === 'critical' ? '#f43f5e' : stage === 'orange' ? '#f97316' : '#f59e0b';
  const glowFilter =
    stage === 'critical'
      ? 'drop-shadow(0 0 6px rgba(244,63,94,0.68))'
      : stage === 'orange'
        ? 'drop-shadow(0 0 5px rgba(249,115,22,0.58))'
        : 'drop-shadow(0 0 4px rgba(245,158,11,0.5))';

  const centerTextClass =
    stage === 'critical'
      ? 'text-rose-200'
      : stage === 'orange'
        ? 'text-orange-200'
        : 'text-amber-200';

  const popoverBorderClass =
    stage === 'critical'
      ? 'border-rose-500/45'
      : stage === 'orange'
        ? 'border-orange-400/40'
        : 'border-amber-400/35';

  const pendingLossXp = Math.min(totalXp, penalty?.pendingPenaltyXp ?? 0);
  const recoveryRemaining = penalty
    ? Math.max(0, (penalty.recoveryTarget ?? 0) - (penalty.recoveryCompleted ?? 0))
    : 0;
  const remainingBeforeJudgment = Math.max(0, 3 - filledSegments);

  const ariaLabel = isDimension
    ? `Penalty Dimension active, ${formatCountdown(dimensionSecondsLeft)} remaining. Open details`
    : isChoice
      ? `3 of 3 missed quests reached, judgment required. Open details`
      : isLegacyRecovery
        ? `Penalty recovery active, ${recoveryRemaining} quests remaining. Open details`
        : `${filledSegments} of 3 missed quests. Open penalty details`;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          ref={containerRef}
          key={`missed-ring-${variant}`}
          initial={{ opacity: 0, scale: 0.72 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.72 }}
          transition={snappySpring}
          className={cn(
            variant === 'desktop-fixed'
              ? 'hidden md:block fixed top-3 right-5 z-40'
              : 'relative md:hidden flex items-center'
          )}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            transition={snappySpring}
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label={ariaLabel}
            className={cn(
              'relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-2',
              isDimension
                ? 'gap-2 pl-1.5 pr-3 border border-rose-500/45 bg-[#0b0d19]/92 backdrop-blur-xl shadow-[0_8px_24px_-8px_rgba(244,63,94,0.45)]'
                : variant === 'desktop-fixed'
                  ? cn(
                      'w-11 h-11 border bg-[#080d1a]/92 backdrop-blur-xl shadow-[0_10px_28px_-10px_rgba(0,0,0,0.85)] hover:bg-[#0e1629]',
                      stage === 'critical'
                        ? 'border-rose-500/45'
                        : stage === 'orange'
                          ? 'border-orange-400/35'
                          : 'border-amber-400/30'
                    )
                  : 'w-11 h-11 -mr-1.5 hover:bg-slate-800/45'
            )}
          >
            {/* Ring container */}
            <motion.span
              key={pulseKey}
              initial={pulseKey > 0 ? { scale: 1.16 } : false}
              animate={{ scale: 1 }}
              transition={snappySpring}
              className="relative w-8 h-8 flex items-center justify-center shrink-0"
            >
              {/* Soft outer pulse ring at 3/3 critical states */}
              {stage === 'critical' && (
                <span
                  aria-hidden="true"
                  className="penalty-ring-pulse pointer-events-none absolute -inset-0.5 rounded-full border border-rose-500/65"
                />
              )}

              <svg
                viewBox="0 0 36 36"
                className="w-8 h-8 overflow-visible"
                aria-hidden="true"
              >
                {/* Hollow 3-segment track */}
                {SEGMENT_PATHS.map((d, idx) => (
                  <path
                    key={`track-${idx}`}
                    d={d}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.24)"
                    strokeWidth={3.1}
                    strokeLinecap="round"
                  />
                ))}

                {/* Animated filled arc segments */}
                {SEGMENT_PATHS.map((d, idx) => {
                  const isFilled = idx < filledSegments;
                  return (
                    <motion.path
                      key={`seg-${idx}`}
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={3.3}
                      strokeLinecap="round"
                      style={{ filter: isFilled ? glowFilter : undefined }}
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{
                        pathLength: isFilled ? 1 : 0,
                        opacity: isFilled ? 1 : 0,
                        stroke: strokeColor,
                      }}
                      transition={{
                        pathLength: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
                        opacity: { duration: 0.18 },
                        stroke: { duration: 0.25 },
                      }}
                    />
                  );
                })}
              </svg>

              {/* Center numeral / alert glyph */}
              <span
                className={cn(
                  'absolute inset-0 flex items-center justify-center font-mono tabular-nums text-[11px] font-bold leading-none select-none',
                  centerTextClass
                )}
              >
                {isDimension || isChoice ? '!' : filledSegments}
              </span>
            </motion.span>

            {/* Live countdown readout when 30-min Penalty Dimension is actively ticking */}
            {isDimension && (
              <span className="font-mono tabular-nums text-xs font-bold text-rose-200 whitespace-nowrap">
                {formatCountdown(dimensionSecondsLeft)}
              </span>
            )}
          </motion.button>

          {/* Anchored HUD Popover Submenu */}
          <AnimatePresence>
            {open && (
              <motion.div
                role="dialog"
                aria-label="Missed quest and penalty status"
                variants={popoverVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                style={{ transformOrigin: 'top right' }}
                className={cn(
                  'absolute right-0 top-[calc(100%+8px)] w-[300px] max-w-[calc(100vw-1.5rem)] rounded-2xl border bg-[#090f1e]/96 backdrop-blur-xl p-4 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.92)] z-50 space-y-3.5 text-left',
                  popoverBorderClass
                )}
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {stage === 'critical' && (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <h3 className="font-display text-sm font-semibold text-slate-100 leading-tight truncate">
                        {isDimension
                          ? 'Penalty Dimension'
                          : isChoice
                            ? 'Judgment Required'
                            : isLegacyRecovery
                              ? 'Penalty Recovery'
                              : 'Missed Quests'}
                      </h3>
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                      {isDimension
                        ? `${formatCountdown(dimensionSecondsLeft)} remaining`
                        : isLegacyRecovery
                          ? `${penalty?.recoveryCompleted ?? 0} / ${penalty?.recoveryTarget ?? 0} recovery quests`
                          : `${filledSegments} / 3 missed`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close missed quest details"
                    className="w-8 h-8 -mr-1.5 -mt-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 3-Segment Horizontal Meter */}
                <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
                  {[0, 1, 2].map((idx) => {
                    const active = idx < filledSegments;
                    const barColor =
                      stage === 'critical'
                        ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.55)]'
                        : stage === 'orange'
                          ? 'bg-orange-400 shadow-[0_0_8px_rgba(249,115,22,0.45)]'
                          : 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.4)]';
                    return (
                      <div
                        key={idx}
                        className="h-1.5 rounded-full bg-slate-800/90 overflow-hidden"
                      >
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: active ? 1 : 0 }}
                          transition={{
                            duration: 0.3,
                            delay: active ? idx * 0.05 : 0,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          style={{ transformOrigin: 'left center' }}
                          className={cn('h-full w-full rounded-full', active && barColor)}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Key Metrics (clean unboxed hairline list) */}
                <dl className="divide-y divide-slate-800/75 text-xs">
                  <div className="flex items-center justify-between gap-2 py-2">
                    <dt className="text-slate-400">
                      {isLegacyRecovery ? 'XP deducted' : 'XP at stake'}
                    </dt>
                    <dd
                      className={cn(
                        'font-mono tabular-nums font-semibold',
                        stage === 'critical'
                          ? 'text-rose-300'
                          : stage === 'orange'
                            ? 'text-orange-300'
                            : 'text-amber-300'
                      )}
                    >
                      -{isLegacyRecovery ? (penalty?.xpDeducted ?? 0) : pendingLossXp} XP
                    </dd>
                  </div>

                  {!isCritical && (
                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="text-slate-400">Before judgment</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-200">
                        {remainingBeforeJudgment}{' '}
                        {remainingBeforeJudgment === 1 ? 'miss left' : 'misses left'}
                      </dd>
                    </div>
                  )}

                  {isDimension && (
                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="text-slate-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Trial timer</span>
                      </dt>
                      <dd className="font-mono tabular-nums font-semibold text-amber-200">
                        {formatCountdown(dimensionSecondsLeft)}
                      </dd>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 py-2">
                    <dt className="text-slate-400">Streak shields</dt>
                    <dd className="inline-flex items-center gap-1.5 font-mono tabular-nums font-medium text-slate-200">
                      <Shield className="w-3.5 h-3.5 text-sky-400" />
                      <span>{streakShields} held</span>
                    </dd>
                  </div>
                </dl>

                {/* Concise status description */}
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isDimension
                    ? 'Normal quest XP is halved. Clear a trial task before 00:00 to avoid XP loss.'
                    : isChoice
                      ? 'Three missed quests reached. Choose XP deduction or enter the 30-minute Penalty Dimension.'
                      : isLegacyRecovery
                        ? `Normal quest XP is halved. Complete ${recoveryRemaining} more quest${recoveryRemaining === 1 ? '' : 's'} to recover 50% of lost XP.`
                        : 'Missing 3 pending quests triggers an XP deduction or the 30-minute Penalty Dimension.'}
                </p>

                {/* Direct Resolution Actions */}
                {isChoice && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenPenaltyModal();
                    }}
                    className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Open Penalty Choice
                  </button>
                )}

                {isDimension && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenPenaltyModal();
                      }}
                      className="w-full min-h-[40px] px-4 py-2 rounded-xl system-btn-primary font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Open Penalty Dimension
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void onAbandonDimension();
                      }}
                      className="w-full min-h-[38px] px-3.5 py-2 rounded-xl border border-rose-500/45 bg-rose-950/50 text-rose-200 hover:bg-rose-600 hover:text-white font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Abandon (-{pendingLossXp} XP)
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
