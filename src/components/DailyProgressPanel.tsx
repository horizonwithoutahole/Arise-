import React from 'react';
import { motion } from 'motion/react';
import {
  CalendarDays,
  ChevronRight,
  Repeat,
  Shield,
} from 'lucide-react';
import { CloudHunterProfile } from '../lib/cloudStore';
import {
  DayAvailability,
  DEFAULT_ROTA_SETTINGS,
  getShiftAccentStyles,
  resolveShiftDef,
  RotaSettings,
} from '../lib/shiftRotaEngine';
import { ShiftIcon } from '../lib/shiftIcons';

interface DailyProgressPanelProps {
  completedCount: number;
  totalCount: number;
  mainPendingCount: number;
  sidePendingCount: number;
  profile: CloudHunterProfile;
  todayAvailability: DayAvailability;
  rotaSettings?: RotaSettings;
  activeHabitsCount: number;
  onOpenCalendar: () => void;
  onOpenHabits: () => void;
}

const RING_SIZE = 120;
const STROKE_WIDTH = 8;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const DailyProgressPanel: React.FC<DailyProgressPanelProps> = ({
  completedCount,
  totalCount,
  mainPendingCount,
  sidePendingCount,
  profile,
  todayAvailability,
  rotaSettings,
  activeHabitsCount,
  onOpenCalendar,
  onOpenHabits,
}) => {
  const pct = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;
  const targetOffset = CIRCUMFERENCE * (1 - pct / 100);
  const shiftDef = resolveShiftDef(rotaSettings ?? DEFAULT_ROTA_SETTINGS, todayAvailability.shiftType);
  const shiftAccent = getShiftAccentStyles(shiftDef.color);

  return (
    <aside
      aria-label="Daily Progress"
      className="command-card rounded-2xl p-4 sm:p-6 h-fit divide-y divide-slate-800/75"
    >
      {/* Header + Progress Ring & Counts */}
      <div className="pb-4 sm:pb-5 space-y-4 sm:space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Daily progress
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {totalCount === 0 ? 'Clear' : `${totalCount - completedCount} left`}
          </span>
        </div>

        <div className="flex flex-row lg:flex-col xl:flex-row items-center gap-5">
          <div className="relative w-[120px] h-[120px] shrink-0 flex items-center justify-center">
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
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke="rgba(30,41,59,0.85)"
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
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-2xl font-semibold tabular-nums text-slate-50 leading-none">
                {pct}%
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                {completedCount}/{totalCount}
              </span>
            </div>
          </div>

          <dl className="flex-1 min-w-0 w-full divide-y divide-slate-800/65 text-xs">
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <dt className="text-slate-400">Main quests</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-100">
                {mainPendingCount}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-slate-400">Side quests</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-100">
                {sidePendingCount}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2.5">
              <dt className="text-slate-400">Streak shields</dt>
              <dd className="inline-flex items-center gap-1.5 font-mono tabular-nums font-medium text-slate-100">
                <Shield className="w-3.5 h-3.5 text-sky-400" />
                {profile.streakShields}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Integrated Shift & Habit Navigation Links */}
      <div className="pt-2 divide-y divide-slate-800/60">
        <button
          type="button"
          onClick={onOpenCalendar}
          className="w-full min-h-[48px] py-2.5 flex items-center justify-between gap-2 text-left transition-colors hover:text-white cursor-pointer group"
        >
          <span className="flex items-center gap-3 min-w-0">
            {!shiftDef.isUnknown && shiftDef.icon && shiftDef.icon !== 'none' ? (
              <span
                className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                style={shiftAccent.pillStyle}
              >
                <ShiftIcon iconId={shiftDef.icon} className="w-3.5 h-3.5" />
              </span>
            ) : (
              <CalendarDays className="w-4 h-4 text-slate-400 shrink-0" />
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
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={onOpenHabits}
          className="w-full min-h-[48px] py-2.5 flex items-center justify-between gap-2 text-left transition-colors hover:text-white cursor-pointer group"
        >
          <span className="flex items-center gap-3 min-w-0">
            <Repeat className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="min-w-0">
              <span className="block text-xs font-medium text-slate-200">Daily habits</span>
              <span className="block text-[11px] font-mono tabular-nums text-slate-400">
                {activeHabitsCount} active recurring
              </span>
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </aside>
  );
};
