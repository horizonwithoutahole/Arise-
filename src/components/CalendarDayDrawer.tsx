import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Eraser,
  Moon,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { DailyTask } from '../lib/systemEngine';
import { SharedPartnerItem } from '../lib/partnerStore';
import {
  DayAvailability,
  formatTimeSlot,
  getAllShiftDefs,
  getShiftAccentStyles,
  getTaskEstimatedMinutes,
  PaintedShiftType,
  resolveShiftDef,
  RotaSettings,
  shiftCrossesMidnight,
} from '../lib/shiftRotaEngine';
import { AnimatedDrawer, IconActionButton, TactileButton } from './MotionPrimitives';
import { snappySpring } from '../lib/motionPresets';
import { ShiftIcon } from '../lib/shiftIcons';
import { cn } from '../lib/cn';

interface CalendarDayDrawerProps {
  open: boolean;
  dateKey: string;
  todayKey: string;
  availability: DayAvailability;
  settings: RotaSettings;
  tasks: DailyTask[];
  partnerName?: string | null;
  partnerAvailability?: DayAvailability | null;
  partnerSettings?: RotaSettings | null;
  readOnlyPartnerView?: boolean;
  sharedDayQuests?: SharedPartnerItem[];
  currentUid?: string | null;
  onClose: () => void;
  onQuickAssignShift: (dateKey: string, shiftId: PaintedShiftType | 'clear') => void;
  onOpenDayQuests?: (dateKey: string) => void;
}

function formatLongDateHeading(dateKey: string): { weekday: string; label: string } {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return { weekday: '', label: dateKey };
  }
  const dt = new Date(y, m - 1, d);
  return {
    weekday: dt.toLocaleDateString(undefined, { weekday: 'long' }),
    label: dt.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
  };
}

export const CalendarDayDrawer: React.FC<CalendarDayDrawerProps> = ({
  open,
  dateKey,
  todayKey,
  availability,
  settings,
  tasks,
  partnerName,
  partnerAvailability,
  partnerSettings,
  readOnlyPartnerView = false,
  sharedDayQuests = [],
  currentUid,
  onClose,
  onQuickAssignShift,
  onOpenDayQuests,
}) => {
  const shiftDef = resolveShiftDef(settings, availability.shiftType);
  const accent = getShiftAccentStyles(shiftDef.color, { strong: true });
  const partnerShiftDef =
    partnerAvailability && partnerSettings
      ? resolveShiftDef(partnerSettings, partnerAvailability.shiftType)
      : null;
  const partnerAccent = partnerShiftDef
    ? getShiftAccentStyles(partnerShiftDef.color, { strong: true })
    : null;
  const partnerCrosses = Boolean(
    partnerShiftDef &&
      !partnerShiftDef.isUnknown &&
      shiftCrossesMidnight(
        partnerShiftDef.start,
        partnerShiftDef.end,
        partnerShiftDef.id,
        partnerShiftDef.hasShiftBlock
      )
  );
  const allShifts = getAllShiftDefs(settings);
  const { weekday, label } = formatLongDateHeading(dateKey);
  const isToday = dateKey === todayKey;
  const crosses =
    !shiftDef.isUnknown &&
    shiftCrossesMidnight(shiftDef.start, shiftDef.end, shiftDef.id, shiftDef.hasShiftBlock);

  const dayTasks = tasks.filter((t) => t.scheduledDate === dateKey);
  const mainTasks = dayTasks.filter((t) => (t.questType ?? 'main') === 'main');
  const sideTasks = dayTasks.filter((t) => t.questType === 'side');
  const completedCount = dayTasks.filter((t) => t.completed).length;

  return (
    <AnimatedDrawer
      open={open}
      onClose={onClose}
      ariaLabel={`Shift and quest details for ${dateKey}`}
      zIndexClass="z-[58]"
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3.5 border-b border-slate-800/80 flex items-start justify-between gap-3 shrink-0">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-sky-400">
              {weekday}
            </span>
            {isToday && (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/45 text-[10px] font-mono font-semibold text-sky-200">
                TODAY
              </span>
            )}
          </div>
          <h3 className="font-display text-xl font-semibold text-slate-50 leading-tight truncate">
            {label}
          </h3>
        </div>
        <IconActionButton
          kick="spin"
          onClick={onClose}
          aria-label="Close day drawer"
          className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/70"
        >
          <X className="w-5 h-5" />
        </IconActionButton>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-5">
        {/* Assigned Shift Hero Strip (Yours) */}
        <div
          className="rounded-xl border p-4 space-y-3"
          style={accent.cellStyle}
        >
          {partnerName && (
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-sky-300">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              <span>Your Shift</span>
            </div>
          )}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {!shiftDef.isUnknown && shiftDef.icon && shiftDef.icon !== 'none' ? (
                <span
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                  style={accent.pillStyle}
                >
                  <ShiftIcon iconId={shiftDef.icon} className="w-4.5 h-4.5" />
                </span>
              ) : (
                <span className="w-3 h-3 rounded-full shrink-0" style={accent.dotStyle} />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-base font-semibold text-slate-50 truncate">
                    {shiftDef.label}
                  </span>
                  {crosses && (
                    <span className="px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/35 text-[10px] font-mono text-violet-200">
                      +1d overnight
                    </span>
                  )}
                  {shiftDef.lightReviewOnly && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[10px] font-mono text-amber-200">
                      Light review
                    </span>
                  )}
                </div>
                {!shiftDef.isUnknown && shiftDef.hasShiftBlock ? (
                  <p className="text-xs font-mono tabular-nums text-slate-300 mt-0.5 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 opacity-80" />
                    {shiftDef.start} – {shiftDef.end}
                  </p>
                ) : (
                  <p className="text-xs text-slate-300/90 mt-0.5">
                    {shiftDef.isUnknown ? 'No shift assigned yet' : 'No shift work block'}
                  </p>
                )}
              </div>
            </div>

            <div className="text-right font-mono tabular-nums shrink-0">
              <div className="text-lg font-bold text-sky-200 leading-none">
                {availability.availableMinutes}m
              </div>
              <div className="text-[10px] text-slate-300/80 mt-1">study cap</div>
            </div>
          </div>

          <p className="text-xs text-slate-200/90 leading-relaxed flex items-start gap-2 pt-2 border-t border-white/10">
            <Moon className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
            <span>{availability.explanation}</span>
          </p>
        </div>

        {/* Partner's Shift Card (Read-only when paired) */}
        {partnerName && partnerAvailability && partnerShiftDef && partnerAccent && (
          <div
            className="rounded-xl border p-4 space-y-2.5"
            style={partnerAccent.cellStyle}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-violet-300">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                <span>{partnerName}&apos;s Shift</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">Read-only</span>
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {!partnerShiftDef.isUnknown && partnerShiftDef.icon && partnerShiftDef.icon !== 'none' ? (
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={partnerAccent.pillStyle}
                  >
                    <ShiftIcon iconId={partnerShiftDef.icon} className="w-4 h-4" />
                  </span>
                ) : (
                  <span className="w-3 h-3 rounded-full shrink-0" style={partnerAccent.dotStyle} />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-sm font-semibold text-slate-50 truncate">
                      {partnerShiftDef.label}
                    </span>
                    {partnerCrosses && (
                      <span className="text-[10px] font-mono text-violet-200">+1d overnight</span>
                    )}
                  </div>
                  {!partnerShiftDef.isUnknown && partnerShiftDef.hasShiftBlock ? (
                    <p className="text-xs font-mono tabular-nums text-slate-300 mt-0.5 flex items-center gap-1.5">
                      <Clock className="w-3 h-3 opacity-80" />
                      {partnerShiftDef.start} – {partnerShiftDef.end}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-300/85 mt-0.5">
                      {partnerShiftDef.isUnknown ? 'No shift assigned' : 'No shift work block'}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-base font-bold text-violet-200 leading-none">
                  {partnerAvailability.availableMinutes}m
                </div>
                <div className="text-[10px] text-slate-300/75 mt-1">free est.</div>
              </div>
            </div>
          </div>
        )}

        {/* Free Study Windows */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
            <span>Open Study Windows</span>
            <span className="text-sky-300">
              {availability.freeWindows.length} window{availability.freeWindows.length === 1 ? '' : 's'}
            </span>
          </div>
          {availability.freeWindows.length > 0 && availability.availableMinutes > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {availability.freeWindows.map((w, idx) => (
                <span
                  key={`${w.startMin}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-sky-400/30 bg-sky-950/30 font-mono text-[11px] tabular-nums text-sky-200"
                >
                  <Sparkles className="w-3 h-3 text-sky-400" />
                  {formatTimeSlot(w.startMin, w.endMin)}
                  <span className="text-sky-300/70">({w.durationMin}m)</span>
                </span>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 text-xs text-slate-400">
              No study window open — protected shift, sleep, or recovery fills the day.
            </div>
          )}
        </div>

        {/* Quick Shift Switcher (hidden in read-only Partner filter) */}
        {!readOnlyPartnerView && (
          <div className="space-y-2">
            <span className="block text-[11px] font-mono uppercase tracking-wider text-slate-400">
              {partnerName ? 'Quick Change Your Shift' : 'Quick Change Shift'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {allShifts.map((s) => {
                const sAccent = getShiftAccentStyles(s.color, { strong: s.id === shiftDef.id });
                const active = s.id === shiftDef.id;
                return (
                  <motion.button
                    key={s.id}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    transition={snappySpring}
                    onClick={() => onQuickAssignShift(dateKey, s.id)}
                    className={cn(
                      'min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer',
                      active ? 'ring-1 ring-sky-300/80 font-semibold text-white' : 'text-slate-300 hover:border-slate-500 border-slate-800 bg-slate-900/70'
                    )}
                    style={active ? sAccent.pillStyle : undefined}
                  >
                    {s.icon && s.icon !== 'none' ? (
                      <ShiftIcon iconId={s.icon} className="w-3 h-3 shrink-0" />
                    ) : (
                      <span className="w-2 h-2 rounded-full shrink-0" style={sAccent.dotStyle} />
                    )}
                    <span>{s.shortLabel}</span>
                  </motion.button>
                );
              })}
              <motion.button
                type="button"
                whileTap={{ scale: 0.93 }}
                transition={snappySpring}
                onClick={() => onQuickAssignShift(dateKey, 'clear')}
                className={cn(
                  'min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer',
                  shiftDef.isUnknown
                    ? 'border-slate-400 bg-slate-800 text-slate-100 ring-1 ring-sky-300/60'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-600'
                )}
              >
                <Eraser className="w-3 h-3" />
                <span>Blank</span>
              </motion.button>
            </div>
          </div>
        )}

        {/* Scheduled Quests */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-sky-400" />
              Scheduled Quests
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-300">
              {completedCount}/{dayTasks.length} done
            </span>
          </div>

          {dayTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-5 text-center text-xs text-slate-400">
              No quests scheduled on this day yet.
            </div>
          ) : (
            <div className="space-y-1.5">
              {[...mainTasks, ...sideTasks].map((task) => {
                const isHabit = Boolean(task.habitId);
                const isSide = task.questType === 'side';
                return (
                  <div
                    key={task.id}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 flex items-start gap-2.5 text-xs transition-colors',
                      task.completed
                        ? 'border-emerald-500/20 bg-emerald-950/15 text-slate-400'
                        : 'border-slate-800/90 bg-slate-950/70 text-slate-100'
                    )}
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle
                        className={cn(
                          'w-4 h-4 shrink-0 mt-0.5',
                          isHabit ? 'text-emerald-400' : isSide ? 'text-violet-400' : 'text-sky-400'
                        )}
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className={cn('font-medium leading-snug', task.completed && 'line-through text-slate-400')}>
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-400">
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded border',
                            isHabit
                              ? 'border-emerald-400/35 bg-emerald-950/40 text-emerald-200'
                              : isSide
                                ? 'border-violet-400/35 bg-violet-950/40 text-violet-200'
                                : 'border-sky-400/35 bg-sky-950/40 text-sky-200'
                          )}
                        >
                          {isHabit ? 'Habit' : isSide ? 'Side' : 'Main'}
                        </span>
                        <span>{task.difficulty}-Rank</span>
                        <span>· {getTaskEstimatedMinutes(task)}m</span>
                        {task.timeSlotLabel && <span className="text-sky-300">· {task.timeSlotLabel}</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {sharedDayQuests.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-800/70">
              <span className="text-[10px] font-mono uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                <Users className="w-3 h-3" />
                Shared &amp; Partner Quests
              </span>
              {sharedDayQuests.map((item) => {
                const mineDone = Boolean(currentUid && item.memberProgress?.[currentUid]?.completed);
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'rounded-xl border px-3 py-2 flex items-start gap-2.5 text-xs',
                      mineDone
                        ? 'border-emerald-500/20 bg-emerald-950/15 text-slate-400'
                        : 'border-violet-400/25 bg-violet-950/20 text-slate-100'
                    )}
                  >
                    {mineDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className={cn('font-medium leading-snug', mineDone && 'line-through text-slate-400')}>
                        {item.title}
                      </p>
                      <p className="text-[10px] font-mono text-violet-300/90 mt-0.5">
                        {item.kind === 'assigned_quest'
                          ? `Assigned by ${partnerName ?? 'Partner'}`
                          : 'Shared Quest'}{' '}
                        · {item.difficulty}-Rank
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer CTA */}
      {onOpenDayQuests && (
        <div className="px-5 py-3.5 border-t border-slate-800/80 bg-[#060a14]/90 shrink-0 space-y-1.5">
          <TactileButton
            lift
            onClick={() => onOpenDayQuests(dateKey)}
            className="w-full min-h-[44px] px-4 rounded-xl system-btn-primary text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Open Day&apos;s Quests</span>
            <ArrowRight className="w-4 h-4" />
          </TactileButton>
          <p className="text-[10px] text-center text-slate-500">
            Tip: clicking the same selected date again jumps straight to its quests.
          </p>
        </div>
      )}
    </AnimatedDrawer>
  );
};
