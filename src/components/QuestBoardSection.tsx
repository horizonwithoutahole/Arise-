import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Pin,
  Plus,
  Repeat,
  Scissors,
  Target,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_KEYS,
  AttributeKey,
  calculateTaskReward,
  DailyTask,
  DIFFICULTY_TABLE,
  getStatXpForDifficulty,
  getTaskPrimaryStat,
  Goal,
  QuestType,
  TaskDifficulty,
} from '../lib/systemEngine';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { CloudHunterProfile } from '../lib/cloudStore';
import { SharedPartnerItem } from '../lib/partnerStore';
import { IconActionButton, TactileButton } from './MotionPrimitives';
import { snappySpring } from '../lib/motionPresets';

type QuestFilterMode = 'all' | 'main' | 'side' | 'habit';

interface QuestBoardSectionProps {
  layoutIdPrefix: string;
  profile: CloudHunterProfile;
  goals: Goal[];
  pendingMainQuests: DailyTask[];
  pendingSideQuests: DailyTask[];
  completedTasks: DailyTask[];
  selectedDate: string;
  todayKey: string;
  addQuestOpen: boolean;
  onToggleAddQuest: () => void;
  quickQuestType: QuestType;
  onChangeQuickQuestType: (type: QuestType) => void;
  quickTaskTitle: string;
  onChangeQuickTaskTitle: (title: string) => void;
  quickTaskGoalId: string;
  onChangeQuickTaskGoalId: (id: string) => void;
  quickTaskDifficulty: TaskDifficulty;
  onChangeQuickTaskDifficulty: (diff: TaskDifficulty) => void;
  quickTaskStat: 'AUTO' | AttributeKey;
  onChangeQuickTaskStat: (stat: 'AUTO' | AttributeKey) => void;
  onSubmitQuickAdd: (e: React.FormEvent) => void;
  onCompleteTask: (task: DailyTask) => void;
  onTogglePinTask: (task: DailyTask) => void;
  onOpenSplitTask: (task: DailyTask) => void;
  onMarkTaskMissed: (task: DailyTask) => void;
  onRescheduleTomorrow?: (task: DailyTask) => void;
  onDeleteTask: (taskId: string) => void;
  onOpenPlanner: () => void;
  getTaskQuestType: (task: DailyTask) => QuestType;
  compactHeader?: boolean;
  isPaired?: boolean;
  partnerName?: string | null;
  currentUid?: string | null;
  partnerUid?: string | null;
  quickQuestScope?: 'personal' | 'shared';
  onChangeQuickQuestScope?: (scope: 'personal' | 'shared') => void;
  sharedQuestsForDate?: SharedPartnerItem[];
  onCompleteSharedQuest?: (item: SharedPartnerItem) => void;
  onDeleteSharedQuest?: (itemId: string) => void;
  hideInlineAdd?: boolean;
}

const RANK_TEXT_COLOR: Record<TaskDifficulty, string> = {
  E: 'text-slate-300',
  D: 'text-sky-300',
  C: 'text-teal-300',
  B: 'text-indigo-300',
  A: 'text-purple-300',
  S: 'text-amber-300',
};

const HOLD_MISS_DURATION_MS = 750;
const RING_RADIUS = 12;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface HoldToMissCircleProps {
  taskTitle: string;
  penaltyXp: number;
  onConfirm: () => void;
}

export const HoldToMissCircle: React.FC<HoldToMissCircleProps> = ({
  taskTitle,
  penaltyXp,
  onConfirm,
}) => {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const activeRef = useRef<boolean>(false);
  const confirmedRef = useRef<boolean>(false);
  const confirmTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const onConfirmRef = useRef(onConfirm);

  useEffect(() => {
    onConfirmRef.current = onConfirm;
  }, [onConfirm]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopLoop();
      if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, [stopLoop]);

  const cancelHold = useCallback(
    (allowHint = true) => {
      if (confirmedRef.current) return;
      const elapsed = performance.now() - startedAtRef.current;
      const wasHolding = activeRef.current;
      activeRef.current = false;
      setHolding(false);
      stopLoop();
      setProgress(0);

      if (wasHolding && allowHint && elapsed < HOLD_MISS_DURATION_MS) {
        setShowHint(true);
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => {
          setShowHint(false);
          hintTimerRef.current = null;
        }, 1300);
      }
    },
    [stopLoop]
  );

  const startHold = useCallback(() => {
    if (confirmedRef.current || activeRef.current) return;
    activeRef.current = true;
    setHolding(true);
    setShowHint(false);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    startedAtRef.current = performance.now();

    const tick = (now: number) => {
      if (!activeRef.current) return;
      const ratio = Math.min(1, (now - startedAtRef.current) / HOLD_MISS_DURATION_MS);
      setProgress(ratio);

      if (ratio >= 1) {
        activeRef.current = false;
        confirmedRef.current = true;
        setHolding(false);
        setConfirmed(true);
        stopLoop();
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(24);
          }
        } catch {
          // Ignore vibration errors on unsupported browsers
        }
        confirmTimerRef.current = window.setTimeout(() => {
          confirmTimerRef.current = null;
          onConfirmRef.current();
          // Reset state in case the task stays mounted (e.g. confirm dialog or undo)
          confirmedRef.current = false;
          setConfirmed(false);
          setProgress(0);
        }, 180);
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop]);

  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);
  const label = `Hold to mark ${taskTitle} missed (-${penaltyXp} XP)`;

  return (
    <div className="relative shrink-0 flex items-center justify-center">
      <AnimatePresence>
        {(showHint || holding) && !confirmed && (
          <motion.span
            key="hold-miss-hint"
            initial={{ opacity: 0, x: 6, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 4, scale: 0.94 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md border border-rose-400/40 bg-[#14050b]/95 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-200 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.85)] z-20"
          >
            {holding ? 'Keep holding...' : 'Hold to miss'}
          </motion.span>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          startHold();
        }}
        onPointerUp={() => cancelHold(true)}
        onPointerLeave={() => cancelHold(false)}
        onPointerCancel={() => cancelHold(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            cancelHold(true);
          }
        }}
        onBlur={() => cancelHold(false)}
        animate={
          confirmed
            ? { scale: [1, 1.2, 1] }
            : holding
              ? { scale: 0.92 }
              : { scale: 1 }
        }
        transition={{ duration: confirmed ? 0.2 : 0.12, ease: [0.22, 1, 0.36, 1] }}
        aria-label={label}
        title={`Hold to mark missed (-${penaltyXp} XP)`}
        className="relative w-9 h-9 -m-1.5 rounded-full flex items-center justify-center touch-none select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
      >
        <span
          style={{
            boxShadow:
              holding || confirmed
                ? '0 0 18px -2px rgba(244, 63, 94, 0.78)'
                : undefined,
          }}
          className={`relative w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
            confirmed
              ? 'bg-rose-500 border-[1.5px] border-rose-300'
              : 'border-[1.5px] border-rose-500/75 bg-rose-950/20 hover:border-rose-400 hover:bg-rose-500/12'
          }`}
        >
          {/* Radial liquid fill expanding from center */}
          <span
            aria-hidden="true"
            style={{
              transform: `scale(${confirmed ? 1 : progress})`,
              opacity: confirmed ? 1 : 0.18 + progress * 0.82,
            }}
            className="absolute inset-0 rounded-full bg-rose-500 pointer-events-none"
          />

          {/* Subtle center X icon */}
          <X
            strokeWidth={confirmed ? 2.6 : 2}
            className={`relative z-10 w-3 h-3 transition-colors pointer-events-none ${
              confirmed || progress > 0.55
                ? 'text-white'
                : 'text-rose-400/80'
            }`}
          />
        </span>

        {/* Outer SVG clockwise charge ring mathematically centered on button */}
        <svg
          aria-hidden="true"
          viewBox="0 0 28 28"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[28px] h-[28px] -rotate-90 pointer-events-none"
        >
          <circle
            cx="14"
            cy="14"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(251, 113, 133, 0.98)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={confirmed ? 0 : dashOffset}
            style={{ opacity: progress > 0 || confirmed ? 1 : 0 }}
          />
        </svg>
      </motion.button>
    </div>
  );
};

export const QuestBoardSection: React.FC<QuestBoardSectionProps> = ({
  layoutIdPrefix,
  profile,
  goals,
  pendingMainQuests,
  pendingSideQuests,
  completedTasks,
  selectedDate,
  todayKey,
  addQuestOpen,
  onToggleAddQuest,
  quickQuestType,
  onChangeQuickQuestType,
  quickTaskTitle,
  onChangeQuickTaskTitle,
  quickTaskGoalId,
  onChangeQuickTaskGoalId,
  quickTaskDifficulty,
  onChangeQuickTaskDifficulty,
  quickTaskStat,
  onChangeQuickTaskStat,
  onSubmitQuickAdd,
  onCompleteTask,
  onTogglePinTask,
  onOpenSplitTask,
  onMarkTaskMissed,
  onRescheduleTomorrow,
  onDeleteTask,
  onOpenPlanner,
  getTaskQuestType,
  compactHeader = false,
  isPaired = false,
  partnerName = null,
  currentUid = null,
  partnerUid = null,
  quickQuestScope = 'personal',
  onChangeQuickQuestScope,
  sharedQuestsForDate = [],
  onCompleteSharedQuest,
  onDeleteSharedQuest,
  hideInlineAdd = false,
}) => {
  const [filterMode, setFilterMode] = useState<QuestFilterMode>('all');
  const [swipedTaskId, setSwipedTaskId] = useState<string | null>(null);
  const [completedListRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 });

  const regularMainQuests = pendingMainQuests.filter((t) => !t.habitId);
  const regularSideQuests = pendingSideQuests.filter((t) => !t.habitId);
  const pendingHabitQuests = [
    ...pendingMainQuests.filter((t) => Boolean(t.habitId)),
    ...pendingSideQuests.filter((t) => Boolean(t.habitId)),
  ];

  const pendingSharedQuests = sharedQuestsForDate.filter(
    (item) => !(currentUid && item.memberProgress?.[currentUid]?.completed)
  );
  const completedSharedQuests = sharedQuestsForDate.filter((item) =>
    Boolean(currentUid && item.memberProgress?.[currentUid]?.completed)
  );

  const totalPending =
    regularMainQuests.length +
    regularSideQuests.length +
    pendingHabitQuests.length +
    pendingSharedQuests.length;
  const showMain = filterMode === 'all' || filterMode === 'main';
  const showSide = filterMode === 'all' || filterMode === 'side';
  const showHabit = filterMode === 'all' || filterMode === 'habit';
  const isToday = selectedDate === todayKey;

  const renderQuestRow = (task: DailyTask, type: QuestType) => {
    const isHabit = Boolean(task.habitId);
    const parentGoal = type === 'main' ? goals.find((g) => g.id === task.goalId) : undefined;
    const preview = calculateTaskReward(
      task.difficulty,
      profile.currentStreak,
      Boolean(profile.penalty?.active)
    );
    const taskStat = getTaskPrimaryStat(task, goals);
    const statDef = ATTRIBUTE_DEFINITIONS[taskStat];
    const statXpPreview = getStatXpForDifficulty(task.difficulty);
    const isMain = type === 'main';
    const isOverdue = task.scheduledDate < todayKey;
    const durationText = task.timeSlotLabel || (task.estimatedMinutes ? `~${task.estimatedMinutes}m` : null);

    const isSwipedOpen = swipedTaskId === task.id;

    return (
      <div key={task.id} className="relative overflow-hidden">
        {/* Behind-row swipe reveal tray (mobile gesture affordance) */}
        <div
          aria-hidden={!isSwipedOpen}
          className="absolute inset-0 flex items-center justify-between pointer-events-none"
        >
          <span className="pl-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            <span>Complete</span>
          </span>
          <div className="flex items-stretch h-full pointer-events-auto">
            {onRescheduleTomorrow && (
              <button
                type="button"
                onClick={() => {
                  setSwipedTaskId(null);
                  onRescheduleTomorrow(task);
                }}
                className="px-3 bg-sky-500/20 text-sky-200 border-l border-slate-800/80 text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:bg-sky-500/30 transition-colors"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Tmrw</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSwipedTaskId(null);
                onOpenSplitTask(task);
              }}
              className="px-3 bg-violet-500/20 text-violet-200 border-l border-slate-800/80 text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:bg-violet-500/30 transition-colors"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSwipedTaskId(null);
                onMarkTaskMissed(task);
              }}
              className="px-3 bg-rose-500/25 text-rose-200 border-l border-slate-800/80 text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:bg-rose-500/35 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Miss</span>
            </button>
          </div>
        </div>

        <motion.div
          layout="position"
          drag="x"
          dragDirectionLock
          dragConstraints={{ left: onRescheduleTomorrow ? -168 : -114, right: 92 }}
          dragElastic={{ left: 0.12, right: 0.18 }}
          animate={{ x: isSwipedOpen ? (onRescheduleTomorrow ? -168 : -114) : 0 }}
          onDragEnd={(_e, info) => {
            if (info.offset.x > 76) {
              setSwipedTaskId(null);
              onCompleteTask(task);
            } else if (info.offset.x < -52) {
              setSwipedTaskId(task.id);
            } else if (isSwipedOpen && info.offset.x > 24) {
              setSwipedTaskId(null);
            } else {
              setSwipedTaskId(null);
            }
          }}
          initial={{ opacity: 0, y: 6 }}
          exit={{ opacity: 0, x: 16, transition: { duration: 0.14 } }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="group relative bg-[#070b14] px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 transition-colors hover:bg-[#0d1424]"
        >
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.12 }}
            onClick={() => onCompleteTask(task)}
            aria-label={`Complete ${task.title}`}
            className={`mt-0.5 sm:mt-0 w-6 h-6 min-w-[24px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isHabit
                ? 'border-emerald-400/70 text-emerald-300 hover:bg-emerald-500/15'
                : isMain
                  ? 'border-sky-400/70 text-sky-300 hover:bg-sky-500/15'
                  : 'border-violet-400/70 text-violet-300 hover:bg-violet-500/15'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current opacity-0 group-hover:opacity-70 transition-opacity" />
          </motion.button>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm font-medium text-[#e6edf3] truncate group-hover:text-white transition-colors">
                {task.title}
              </p>
              {isHabit && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-emerald-400/30 bg-emerald-500/10 text-[10px] font-medium text-emerald-200 shrink-0">
                  <Repeat className="w-2.5 h-2.5" />
                  Habit
                </span>
              )}
              {task.pinned && (
                <Pin
                  className="w-3 h-3 text-emerald-400 shrink-0"
                  aria-label="Pinned quest"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums text-slate-400">
              <span className={`font-mono font-bold ${RANK_TEXT_COLOR[task.difficulty]}`}>
                {task.difficulty}-Rank
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono text-sky-200/90">+{preview.xp} XP</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className={`font-mono ${statDef.tagClass.split(' ').find((c) => c.startsWith('text-')) || 'text-slate-300'}`}>
                {taskStat} +{statXpPreview}
              </span>
              {durationText && (
                <>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {durationText}
                  </span>
                </>
              )}
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className={isOverdue ? 'text-rose-400 font-semibold' : 'text-slate-400'}>
                {isOverdue ? 'Overdue' : 'Pending'}
              </span>
              {parentGoal && (
                <>
                  <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
                  <span className="hidden sm:inline truncate max-w-[160px] text-slate-400 font-sans">
                    {parentGoal.title}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Mobile right-side symmetrical red Hold-to-Miss circle */}
          <div className="sm:hidden mt-0.5 pl-1 shrink-0">
            <HoldToMissCircle
              taskTitle={task.title}
              penaltyXp={DIFFICULTY_TABLE[task.difficulty].penaltyXpLoss}
              onConfirm={() => onMarkTaskMissed(task)}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-0.5 pl-9 sm:pl-0 shrink-0">
          <IconActionButton
            kick="up"
            onClick={() => onTogglePinTask(task)}
            aria-label={task.pinned ? `Unpin ${task.title}` : `Pin ${task.title}`}
            title={task.pinned ? 'Unpin quest' : 'Pin quest so rebalance proposals skip it'}
            className={`min-w-[36px] min-h-[36px] rounded-lg ${
              task.pinned
                ? 'text-emerald-300 bg-emerald-500/12 hover:bg-emerald-500/20'
                : 'text-slate-400 hover:text-emerald-300 hover:bg-slate-800/65'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
          </IconActionButton>
          <IconActionButton
            kick="tilt"
            onClick={() => onOpenSplitTask(task)}
            aria-label={`Split or adjust time for ${task.title}`}
            title="Split or adjust time"
            className="min-w-[36px] min-h-[36px] sm:px-2 gap-1 rounded-lg text-[11px] text-sky-300/90 hover:text-sky-100 hover:bg-sky-500/15"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Split</span>
          </IconActionButton>
          <IconActionButton
            kick="tilt"
            onClick={() => onDeleteTask(task.id)}
            aria-label={`Delete ${task.title}`}
            title="Delete quest"
            className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/12"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </IconActionButton>

          {/* Desktop outermost right-side red Hold-to-Miss circle */}
          <div className="hidden sm:flex items-center pl-2 ml-1 border-l border-slate-800/70">
            <HoldToMissCircle
              taskTitle={task.title}
              penaltyXp={DIFFICULTY_TABLE[task.difficulty].penaltyXpLoss}
              onConfirm={() => onMarkTaskMissed(task)}
            />
          </div>
        </div>
        </motion.div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-100 whitespace-nowrap">
            {compactHeader ? (isToday ? "Today's Quests" : `Quests · ${selectedDate}`) : 'Active Quests'}
          </h2>
          <span className="text-xs tabular-nums text-slate-400">
            {totalPending} pending
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div
            role="tablist"
            aria-label="Filter quests"
            className="inline-flex items-center rounded-xl border border-slate-800/90 bg-[#070c18]/90 p-1 overflow-x-auto ios-scroll-strip max-w-full"
          >
            {(
              [
                { id: 'all', label: 'All', count: totalPending },
                { id: 'main', label: 'Main', count: regularMainQuests.length },
                { id: 'side', label: 'Side', count: regularSideQuests.length },
                { id: 'habit', label: 'Habits', count: pendingHabitQuests.length },
              ] as const
            ).map((opt) => {
              const active = filterMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterMode(opt.id)}
                  className={`relative min-h-[32px] px-2 sm:px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    active
                      ? opt.id === 'habit'
                        ? 'text-emerald-100'
                        : 'text-sky-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`${layoutIdPrefix}-quest-filter`}
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className={`absolute inset-0 rounded-lg border ${
                        opt.id === 'habit'
                          ? 'bg-emerald-500/20 border-emerald-400/40'
                          : 'bg-sky-500/18 border-sky-400/35'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                  <span className="relative z-10 font-mono text-[10px] tabular-nums opacity-80">
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          {!hideInlineAdd && (
            <TactileButton
              aria-expanded={addQuestOpen}
              onClick={onToggleAddQuest}
              className="min-h-[40px] px-3 rounded-xl border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/18 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
              <motion.span
                animate={{ rotate: addQuestOpen ? 180 : 0 }}
                transition={snappySpring}
                className="inline-flex"
              >
                {addQuestOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 opacity-80" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                )}
              </motion.span>
            </TactileButton>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {!hideInlineAdd && addQuestOpen && (
          <motion.form
            key="quick-add-form"
            onSubmit={onSubmitQuickAdd}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="surface-raised rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {isPaired && onChangeQuickQuestScope && (
                    <div className="inline-flex rounded-xl border border-slate-800 bg-[#060a14] p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => onChangeQuickQuestScope('personal')}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          quickQuestScope === 'personal'
                            ? 'bg-slate-800 text-slate-100'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Personal
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeQuickQuestScope('shared')}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          quickQuestScope === 'shared'
                            ? 'bg-violet-500/25 border border-violet-400/45 text-violet-100'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Shared</span>
                      </button>
                    </div>
                  )}

                  {quickQuestScope === 'personal' && (
                    <div className="inline-flex rounded-xl border border-slate-800 bg-[#060a14] p-1 gap-1">
                      <TactileButton
                        onClick={() => onChangeQuickQuestType('main')}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          quickQuestType === 'main'
                            ? 'system-btn-primary'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        Main Quest
                      </TactileButton>
                      <TactileButton
                        onClick={() => onChangeQuickQuestType('side')}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          quickQuestType === 'side'
                            ? 'bg-violet-500/90 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        Side Quest
                      </TactileButton>
                    </div>
                  )}
                </div>

                <span className="text-[11px] text-slate-400">
                  {quickQuestScope === 'shared'
                    ? `Both you & ${partnerName ?? 'Partner'} check off separately`
                    : quickQuestType === 'main'
                      ? 'Advances a linked Goal'
                      : 'Standalone daily task'}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  maxLength={160}
                  value={quickTaskTitle}
                  onChange={(e) => onChangeQuickTaskTitle(e.target.value)}
                  placeholder={
                    quickQuestScope === 'shared'
                      ? `Add a shared quest with ${partnerName ?? 'Partner'}...`
                      : quickQuestType === 'main'
                        ? 'Add a Main Quest step linked to a goal...'
                        : 'Add a quick Side Quest...'
                  }
                  className="flex-1 min-h-[42px] system-input px-3.5 py-2"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  className="btn-primary min-h-[42px] px-5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {quickQuestScope === 'shared'
                    ? 'Add Shared'
                    : quickQuestType === 'main'
                      ? 'Add Main'
                      : 'Add Side'}
                </motion.button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {quickQuestScope === 'personal' && quickQuestType === 'main' && goals.length > 0 && (
                  <select
                    aria-label="Parent goal"
                    value={quickTaskGoalId}
                    onChange={(e) => onChangeQuickTaskGoalId(e.target.value)}
                    className="system-select h-[38px] max-w-[220px] px-3 text-xs truncate"
                  >
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  aria-label="Quest difficulty"
                  value={quickTaskDifficulty}
                  onChange={(e) => onChangeQuickTaskDifficulty(e.target.value as TaskDifficulty)}
                  className="system-select min-h-[38px] px-3 text-xs font-mono text-sky-300"
                >
                  {(['E', 'D', 'C', 'B', 'A', 'S'] as TaskDifficulty[]).map((d) => (
                    <option key={d} value={d}>
                      {d}-Rank (+{DIFFICULTY_TABLE[d].baseXp} XP)
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Quest attribute"
                  value={quickTaskStat}
                  onChange={(e) => onChangeQuickTaskStat(e.target.value as 'AUTO' | AttributeKey)}
                  className="system-select min-h-[38px] px-3 text-xs text-violet-300"
                >
                  <option value="AUTO">Stat: Auto</option>
                  {ATTRIBUTE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {key} · {ATTRIBUTE_DEFINITIONS[key].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {totalPending === 0 ? (
        <div className="command-card rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-300">
            No pending quests scheduled for this date.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onOpenPlanner}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl system-btn-primary font-semibold text-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Break Down a Goal</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingSharedQuests.length > 0 && (filterMode === 'all' || filterMode === 'side') && (
            <div className="command-card rounded-2xl overflow-hidden border-violet-500/30">
              <div className="px-4 py-2.5 border-b border-slate-800/75 flex items-center justify-between gap-2 bg-[#0c0f22]">
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-violet-300" />
                  <h3 className="text-xs font-medium text-slate-100">
                    Partner &amp; shared quests
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-violet-300">
                    {pendingSharedQuests.length}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-slate-800/65">
                {pendingSharedQuests.map((item) => {
                  const preview = calculateTaskReward(
                    item.difficulty,
                    profile.currentStreak,
                    Boolean(profile.penalty?.active)
                  );
                  const statKey = item.primaryStat ?? 'VIT';
                  const statXpPreview = getStatXpForDifficulty(item.difficulty);
                  const partnerDone = Boolean(
                    partnerUid && item.memberProgress?.[partnerUid]?.completed
                  );
                  const isAssigned = item.kind === 'assigned_quest';

                  return (
                    <div
                      key={item.id}
                      className="group px-4 py-3 flex items-center justify-between gap-3 transition-colors hover:bg-slate-800/35"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          transition={{ duration: 0.12 }}
                          onClick={() => onCompleteSharedQuest?.(item)}
                          aria-label={`Complete ${item.title}`}
                          className="mt-0.5 sm:mt-0 w-6 h-6 min-w-[24px] rounded-full border-[1.5px] border-violet-400/80 text-violet-300 hover:bg-violet-500/20 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current opacity-0 group-hover:opacity-70 transition-opacity" />
                        </motion.button>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-sm font-medium text-[#e6edf3] truncate">
                            {item.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                            <span className="text-violet-300 font-semibold">
                              {isAssigned
                                ? `Assigned by ${partnerName ?? 'Partner'}`
                                : 'Shared'}
                            </span>
                            {!isAssigned && (
                              <>
                                <span className="text-slate-600" aria-hidden="true">·</span>
                                <span className={partnerDone ? 'text-emerald-400' : 'text-slate-400'}>
                                  {partnerName ?? 'Partner'} {partnerDone ? '✓' : 'pending'}
                                </span>
                              </>
                            )}
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className={`font-bold ${RANK_TEXT_COLOR[item.difficulty]}`}>
                              {item.difficulty}-Rank
                            </span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="text-sky-200/90">+{preview.xp} XP</span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="text-slate-300">
                              {statKey} +{statXpPreview}
                            </span>
                          </div>
                        </div>
                      </div>

                      {onDeleteSharedQuest && (
                        <IconActionButton
                          kick="tilt"
                          onClick={() => onDeleteSharedQuest(item.id)}
                          aria-label={`Delete ${item.title}`}
                          title="Remove shared quest"
                          className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/12 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </IconActionButton>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {showMain && (regularMainQuests.length > 0 || filterMode === 'main') && (
            <div className="command-card rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-800/75 flex items-center justify-between gap-2 bg-[#090f1d]">
                <div className="flex items-center gap-2">
                  <Target className="w-3.5 h-3.5 text-sky-400" />
                  <h3 className="text-xs font-medium text-slate-200">
                    Main quests
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {regularMainQuests.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenPlanner}
                  className="text-[11px] font-medium text-sky-300/90 hover:text-sky-200 transition-colors cursor-pointer"
                >
                  Break down goal
                </button>
              </div>
              {regularMainQuests.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-400">
                  No pending Main Quests for this date.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/65">
                  <AnimatePresence initial={false}>
                    {regularMainQuests.map((task) => renderQuestRow(task, 'main'))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {showSide && (regularSideQuests.length > 0 || filterMode === 'side') && (
            <div className="command-card rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-800/75 flex items-center justify-between gap-2 bg-[#090f1d]">
                <div className="flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 text-violet-400" />
                  <h3 className="text-xs font-medium text-slate-200">
                    Side quests
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {regularSideQuests.length}
                  </span>
                </div>
              </div>
              {regularSideQuests.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-400">
                  No pending Side Quests for this date.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/65">
                  <AnimatePresence initial={false}>
                    {regularSideQuests.map((task) => renderQuestRow(task, 'side'))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {showHabit && (pendingHabitQuests.length > 0 || filterMode === 'habit') && (
            <div className="command-card rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-800/75 flex items-center justify-between gap-2 bg-[#090f1d]">
                <div className="flex items-center gap-2">
                  <Repeat className="w-3.5 h-3.5 text-emerald-400" />
                  <h3 className="text-xs font-medium text-slate-200">
                    Daily habits
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {pendingHabitQuests.length}
                  </span>
                </div>
              </div>
              {pendingHabitQuests.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-400">
                  No recurring habit tasks due on this date.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/65">
                  <AnimatePresence initial={false}>
                    {pendingHabitQuests.map((task) =>
                      renderQuestRow(task, getTaskQuestType(task))
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {(completedTasks.length > 0 || completedSharedQuests.length > 0) && (
        <div className="space-y-2 pt-1">
          <h3 className="text-xs font-medium text-slate-400 px-1">
            Completed ({completedTasks.length + completedSharedQuests.length})
          </h3>
          <div ref={completedListRef} className="command-card rounded-2xl divide-y divide-slate-800/55 opacity-75">
            {completedSharedQuests.map((item) => {
              const partnerDone = Boolean(
                partnerUid && item.memberProgress?.[partnerUid]?.completed
              );
              const isAssigned = item.kind === 'assigned_quest';
              return (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-900/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Users className="w-4 h-4 text-violet-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm text-slate-300 line-through truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        <span className="text-violet-300">
                          {isAssigned
                            ? `Assigned by ${partnerName ?? 'Partner'}`
                            : `Shared · You ✓ · ${partnerName ?? 'Partner'} ${partnerDone ? '✓' : 'pending'}`}
                        </span>{' '}
                        · {item.difficulty}-Rank
                      </p>
                    </div>
                  </div>
                  {onDeleteSharedQuest && (
                    <IconActionButton
                      kick="tilt"
                      onClick={() => onDeleteSharedQuest(item.id)}
                      aria-label={`Remove completed ${item.title}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg text-slate-600 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </IconActionButton>
                  )}
                </div>
              );
            })}
            {completedTasks.map((task) => {
              const isHabit = Boolean(task.habitId);
              const qType = getTaskQuestType(task);
              return (
                <div
                  key={task.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-900/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isHabit ? (
                      <Repeat className="w-4 h-4 text-emerald-400/85 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-sky-400/85 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm text-slate-300 line-through truncate">
                        {task.title}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {isHabit ? 'Habit' : qType === 'main' ? 'Main' : 'Side'} · {task.difficulty}-Rank · +
                        {task.xpAwarded || DIFFICULTY_TABLE[task.difficulty].baseXp} XP
                      </p>
                    </div>
                  </div>
                  <IconActionButton
                    kick="tilt"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Remove completed ${task.title}`}
                    className="min-w-[34px] min-h-[34px] rounded-lg text-slate-600 hover:text-rose-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </IconActionButton>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
