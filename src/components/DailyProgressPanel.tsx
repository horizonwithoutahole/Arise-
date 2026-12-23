import React from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  Repeat,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CloudHunterProfile } from '../lib/cloudStore';
import {
  DayAvailability,
  DEFAULT_ROTA_SETTINGS,
  getShiftAccentStyles,
  resolveShiftDef,
  RotaSettings,
} from '../lib/shiftRotaEngine';
import { formatCountdown } from './PenaltyModal';
import { SpotlightCard } from './MotionPrimitives';
import { ShiftIcon } from '../lib/shiftIcons';
import { snappySpring } from '../lib/motionPresets';

interface DailyProgressPanelProps {
  completedCount: number;
  totalCount: number;
  mainPendingCount: number;
  sidePendingCount: number;
  potentialPenaltyXp: number;
  profile: CloudHunterProfile;
  todayAvailability: DayAvailability;
  rotaSettings?: RotaSettings;
  activeHabitsCount: number;
  dimensionSecondsLeft: number;
  onOpenCalendar: () => void;
  onOpenHabits: () => void;
  onOpenPenaltyModal: () => void;
}

const RING_SIZE = 128;
const STROKE_WIDTH = 9;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const DailyProgressPanel: React.FC<DailyProgressPanelProps> = ({
  completedCount,
  totalCount,
  mainPendingCount,
  sidePendingCount,
  potentialPenaltyXp,
  profile,
  todayAvailability,
  rotaSettings,
  activeHabitsCount,
  dimensionSecondsLeft,
  onOpenCalendar,
  onOpenHabits,
  onOpenPenaltyModal,
}) => {
  const pct = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;
  const targetOffset = CIRCUMFERENCE * (1 - pct / 100);
  const shiftDef = resolveShiftDef(rotaSettings ?? DEFAULT_ROTA_SETTINGS, todayAvailability.shiftType);
  const shiftAccent = getShiftAccentStyles(shiftDef.color);
  const penaltyMode = profile.penalty?.mode;
  const missedCount = profile.penalty?.missedTasksCount ?? 0;

  return (
    <SpotlightCard
      aria-label="Daily Progress"
      className="command-card rounded-2xl p-5 h-fit"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-100 tracking-wide">
            Daily Progress
          </h2>
          <motion.span
            key={`${completedCount}-${totalCount}`}
            initial={{ scale: 0.9, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={snappySpring}
            className="font-mono text-[11px] tabular-nums text-sky-300"
          >
            {totalCount === 0 ? 'Clear' : `${totalCount - completedCount} left`}
          </motion.span>
        </div>

        <div className="flex flex-row lg:flex-col xl:flex-row items-center gap-5">
          <div className="relative w-[128px] h-[128px] shrink-0 flex items-center justify-center">
            <svg
              width={RING_SIZE}
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
              className="-rotate-90"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="dailyRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="60%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke="rgba(30,41,59,0.9)"
                strokeWidth={STROKE_WIDTH}
              />
              <motion.circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke="url(#dailyRingGrad)"
                strokeWidth={STROKE_WIDTH}
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                initial={{ strokeDashoffset: CIRCUMFERENCE }}
                animate={{ strokeDashoffset: targetOffset }}
                transition={{ type: 'spring', stiffness: 130, damping: 24 }}
                style={{
                  filter: pct > 0 ? 'drop-shadow(0 0 8px rgba(56,189,248,0.55))' : undefined,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <motion.span
                key={pct}
                initial={{ scale: 0.9, opacity: 0.7 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={snappySpring}
                className="font-mono text-2xl font-bold tabular-nums text-slate-50 leading-none"
              >
                {pct}%
              </motion.span>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                {completedCount}/{totalCount}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 w-full space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/75">
              <span className="text-slate-400">Main Quests</span>
              <span className="font-mono tabular-nums font-semibold text-sky-200">
                {mainPendingCount} pending
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/75">
              <span className="text-slate-400">Side Quests</span>
              <span className="font-mono tabular-nums font-semibold text-violet-200">
                {sidePendingCount} pending
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Streak Shields</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-slate-200">
                <Shield className="w-3.5 h-3.5 text-sky-400" />
                {profile.streakShields}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800/75 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">Penalty Status</span>
            {penaltyMode === 'dimension' || penaltyMode === 'choice' ? (
              <span className="font-mono text-[11px] font-semibold text-rose-300 tabular-nums">
                {penaltyMode === 'dimension'
                  ? formatCountdown(dimensionSecondsLeft)
                  : 'Action Required'}
              </span>
            ) : penaltyMode === 'warning' ? (
              <span className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                {missedCount} / 3 missed
              </span>
            ) : profile.penalty?.active ? (
              <span className="font-mono text-[11px] font-semibold text-rose-300 tabular-nums">
                Recovery {profile.penalty.recoveryCompleted}/{profile.penalty.recoveryTarget}
              </span>
            ) : (
              <span className="font-mono text-[11px] font-semibold text-emerald-300">
                Clear
              </span>
            )}
          </div>

          {penaltyMode === 'choice' || penaltyMode === 'dimension' ? (
            <div className="rounded-xl border border-rose-500/45 bg-rose-950/35 p-3 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-rose-200 leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  {penaltyMode === 'dimension'
                    ? 'Penalty Dimension active. Normal quest XP is halved until cleared.'
                    : '3 missed quests reached. Choose XP deduction or enter the Penalty Dimension.'}
                </span>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.96 }}
                transition={snappySpring}
                onClick={onOpenPenaltyModal}
                className="w-full min-h-[38px] px-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
              >
                {penaltyMode === 'dimension' ? 'Open Penalty Trial' : 'Resolve Judgment'}
              </motion.button>
            </div>
          ) : penaltyMode === 'warning' ? (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 p-3 flex items-start gap-2 text-xs text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                {3 - missedCount} missed quest{3 - missedCount === 1 ? '' : 's'} until judgment (
                <span className="font-mono tabular-nums">
                  -{profile.penalty?.pendingPenaltyXp ?? 0} XP
                </span>{' '}
                at stake).
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800/80 bg-[#070c18]/80 px-3 py-2.5 flex items-center gap-2 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="leading-snug">
                {potentialPenaltyXp > 0 ? (
                  <>
                    No active penalty ·{' '}
                    <span className="font-mono tabular-nums text-rose-300/90">
                      -{potentialPenaltyXp} XP
                    </span>{' '}
                    at risk today
                  </>
                ) : (
                  'All clear — no XP at risk today.'
                )}
              </span>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-800/75 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          <motion.button
            type="button"
            whileHover={{ x: 2, scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            transition={snappySpring}
            onClick={onOpenCalendar}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-800/85 bg-[#070c18]/70 hover:border-sky-400/40 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer group/shortcut"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              {!shiftDef.isUnknown && shiftDef.icon && shiftDef.icon !== 'none' ? (
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={shiftAccent.pillStyle}
                >
                  <ShiftIcon iconId={shiftDef.icon} className="w-3.5 h-3.5" />
                </span>
              ) : (
                <>
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={shiftAccent.dotStyle}
                    aria-hidden="true"
                  />
                  <CalendarDays className="w-4 h-4 text-sky-400 shrink-0" />
                </>
              )}
              <span className="min-w-0">
                <span className="block text-xs font-medium text-slate-200 truncate">
                  {shiftDef.label}
                </span>
                <span className="block text-[11px] font-mono tabular-nums text-slate-400">
                  {todayAvailability.availableMinutes}m free
                  {todayAvailability.lightReviewOnly ? ' · light' : ''}
                </span>
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-hover/shortcut:translate-x-0.5" />
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ x: 2, scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            transition={snappySpring}
            onClick={onOpenHabits}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-800/85 bg-[#070c18]/70 hover:border-emerald-400/40 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer group/shortcut"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Repeat className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="min-w-0">
                <span className="block text-xs font-medium text-slate-200">Daily Habits</span>
                <span className="block text-[11px] font-mono tabular-nums text-slate-400">
                  {activeHabitsCount} active recurring
                </span>
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-hover/shortcut:translate-x-0.5" />
          </motion.button>
        </div>
      </div>
    </SpotlightCard>
  );
};
