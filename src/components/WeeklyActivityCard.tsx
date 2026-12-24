import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { TrendingUp } from 'lucide-react';
import { DailyTask, HunterProfile } from '../lib/systemEngine';
import { ActivityDayPoint, computeActivitySeries } from '../lib/weeklyBoss';
import { cn } from '../lib/cn';

interface WeeklyActivityCardProps {
  profile: HunterProfile;
  tasks: DailyTask[];
  todayKey: string;
}

const INTENSITY_CLASSES: Record<ActivityDayPoint['intensity'], string> = {
  0: 'bg-slate-900/90 border-slate-800/90 text-slate-500',
  1: 'bg-sky-500/20 border-sky-400/35 text-sky-200',
  2: 'bg-sky-500/40 border-sky-400/55 text-sky-100',
  3: 'bg-sky-400/65 border-sky-300/75 text-slate-950',
  4: 'bg-cyan-300 border-cyan-200 text-slate-950 shadow-[0_0_10px_rgba(56,189,248,0.45)]',
};

export const WeeklyActivityCard: React.FC<WeeklyActivityCardProps> = ({
  profile,
  tasks,
  todayKey,
}) => {
  const [range, setRange] = useState<'7d' | '28d'>('7d');
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  const series7 = useMemo(
    () => computeActivitySeries(profile, tasks, todayKey, 7),
    [profile, tasks, todayKey]
  );

  const series28 = useMemo(
    () => computeActivitySeries(profile, tasks, todayKey, 28),
    [profile, tasks, todayKey]
  );

  const activeSeries = range === '7d' ? series7 : series28;
  const totalXp = useMemo(
    () => activeSeries.reduce((sum, p) => sum + p.xp, 0),
    [activeSeries]
  );
  const totalQuests = useMemo(
    () => activeSeries.reduce((sum, p) => sum + p.completed, 0),
    [activeSeries]
  );

  const inspectedPoint =
    activeSeries.find((p) => p.dateKey === selectedKey) ??
    activeSeries[activeSeries.length - 1];

  // Build crisp SVG sparkline for the active series (7d or last 14d when in 28d view for smooth readability)
  const chartPoints = range === '7d' ? series7 : series28.slice(-14);
  const chartW = 280;
  const chartH = 52;
  const padX = 6;
  const padY = 6;
  const maxChartXp = Math.max(50, ...chartPoints.map((p) => p.xp));

  const coords = chartPoints.map((p, idx) => {
    const x =
      chartPoints.length <= 1
        ? chartW / 2
        : padX + (idx / (chartPoints.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (p.xp / maxChartXp) * (chartH - padY * 2);
    return { x, y, point: p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(chartH - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(chartH - padY).toFixed(1)} Z`
      : '';

  return (
    <section
      aria-label="Activity Heatmap and XP Trend"
      className="command-card rounded-2xl p-4 sm:p-6 space-y-4"
    >
      {/* Header + 7d / 28d switch */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Activity &amp; XP
          </h2>
          <p className="font-mono text-[11px] tabular-nums text-slate-400 mt-0.5">
            +{totalXp.toLocaleString()} XP · {totalQuests} cleared
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Activity range"
          className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950/80 p-0.5 shrink-0"
        >
          {(['7d', '28d'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={range === mode}
              onClick={() => setRange(mode)}
              className={cn(
                'px-2.5 py-1 rounded-md text-[11px] font-mono font-medium transition-colors cursor-pointer',
                range === mode
                  ? 'bg-slate-800 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Heatmap */}
      {range === '7d' ? (
        <div className="grid grid-cols-7 gap-1.5">
          {series7.map((day) => {
            const selected = inspectedPoint?.dateKey === day.dateKey;
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedKey(day.dateKey)}
                aria-label={`${day.dateLabel}: ${day.completed} quests, ${day.xp} XP`}
                className="flex flex-col items-center gap-1.5 py-0.5 cursor-pointer group focus:outline-none"
              >
                <span className="text-[10px] font-mono text-slate-500">
                  {day.shortDay.slice(0, 1)}
                </span>
                <span
                  className={cn(
                    'w-full aspect-square max-w-[36px] rounded-lg border flex items-center justify-center font-mono text-[11px] font-semibold tabular-nums transition-transform group-active:scale-95',
                    INTENSITY_CLASSES[day.intensity],
                    selected && 'ring-2 ring-sky-300/90 ring-offset-1 ring-offset-[#080d1a]',
                    day.isToday && !selected && 'ring-1 ring-slate-500/70'
                  )}
                >
                  {day.completed > 0 ? day.completed : ''}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-1.5">
          {series28.map((day) => {
            const selected = inspectedPoint?.dateKey === day.dateKey;
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedKey(day.dateKey)}
                aria-label={`${day.dateLabel}: ${day.completed} quests, ${day.xp} XP`}
                className={cn(
                  'h-5 sm:h-6 rounded-md border transition-transform active:scale-95 cursor-pointer focus:outline-none',
                  INTENSITY_CLASSES[day.intensity],
                  selected && 'ring-2 ring-sky-300/90 ring-offset-1 ring-offset-[#080d1a]',
                  day.isToday && !selected && 'ring-1 ring-slate-500/80'
                )}
              />
            );
          })}
        </div>
      )}

      {/* Compact Inspected Day Readout */}
      {inspectedPoint && (
        <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums pt-1 border-t border-slate-800/70">
          <span className="text-slate-300">
            {inspectedPoint.isToday ? 'Today' : `${inspectedPoint.shortDay}, ${inspectedPoint.dateLabel}`}
          </span>
          <span className="text-slate-400">
            {inspectedPoint.completed} {inspectedPoint.completed === 1 ? 'quest' : 'quests'} ·{' '}
            <span className="text-sky-300 font-semibold">+{inspectedPoint.xp} XP</span>
          </span>
        </div>
      )}

      {/* Smooth SVG XP Trend Sparkline */}
      <div className="pt-1 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
            <span>XP Trend ({range === '7d' ? '7d' : '14d'})</span>
          </span>
          <span className="tabular-nums text-slate-500">
            Peak {Math.max(...chartPoints.map((p) => p.xp))} XP
          </span>
        </div>

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="w-full h-[54px] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="xpTrendFill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(56, 189, 248, 0.34)" />
              <stop offset="100%" stopColor="rgba(56, 189, 248, 0.0)" />
            </linearGradient>
          </defs>

          {/* Subtle baseline */}
          <line
            x1={padX}
            y1={chartH - padY}
            x2={chartW - padX}
            y2={chartH - padY}
            stroke="rgba(51, 65, 85, 0.55)"
            strokeWidth="1"
          />

          {areaPath && (
            <motion.path
              key={`area-${range}`}
              d={areaPath}
              fill="url(#xpTrendFill)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35 }}
            />
          )}

          {linePath && (
            <motion.path
              key={`line-${range}`}
              d={linePath}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {/* Active/inspected point marker */}
          {coords.map(({ x, y, point }) => {
            const isSelected = inspectedPoint?.dateKey === point.dateKey;
            if (!isSelected && !point.isToday) return null;
            return (
              <circle
                key={point.dateKey}
                cx={x}
                cy={y}
                r={isSelected ? 3.5 : 2.5}
                fill={isSelected ? '#7dd3fc' : '#38bdf8'}
                stroke="#070b14"
                strokeWidth="1.5"
              />
            );
          })}
        </svg>
      </div>
    </section>
  );
};
