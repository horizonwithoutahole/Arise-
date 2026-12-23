import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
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
  XCircle,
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
  onDeleteTask: (taskId: string) => void;
  onOpenPlanner: () => void;
  getTaskQuestType: (task: DailyTask) => QuestType;
  compactHeader?: boolean;
}

const RANK_TEXT_COLOR: Record<TaskDifficulty, string> = {
  E: 'text-slate-300',
  D: 'text-sky-300',
  C: 'text-teal-300',
  B: 'text-indigo-300',
  A: 'text-purple-300',
  S: 'text-amber-300',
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
  onDeleteTask,
  onOpenPlanner,
  getTaskQuestType,
  compactHeader = false,
}) => {
  const [filterMode, setFilterMode] = useState<QuestFilterMode>('all');
  const [completedListRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 });

  const regularMainQuests = pendingMainQuests.filter((t) => !t.habitId);
  const regularSideQuests = pendingSideQuests.filter((t) => !t.habitId);
  const pendingHabitQuests = [
    ...pendingMainQuests.filter((t) => Boolean(t.habitId)),
    ...pendingSideQuests.filter((t) => Boolean(t.habitId)),
  ];

  const totalPending =
    regularMainQuests.length + regularSideQuests.length + pendingHabitQuests.length;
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

    return (
      <motion.div
        key={task.id}
        layout="position"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: 16, transition: { duration: 0.14 } }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="group relative px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors hover:bg-sky-500/[0.06]"
      >
        <span
          aria-hidden="true"
          className={`absolute left-0 top-2 bottom-2 w-[2px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${
            isHabit
              ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
              : isMain
                ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]'
                : 'bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.85)]'
          }`}
        />

        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <motion.button
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.88 }}
            onClick={() => onCompleteTask(task)}
            aria-label={`Complete ${task.title}`}
            className={`mt-0.5 sm:mt-0 w-7 h-7 min-w-[28px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
              isHabit
                ? 'border-emerald-400/75 bg-emerald-500/10 text-emerald-300 hover:border-emerald-300 hover:bg-emerald-400/20 hover:shadow-[0_0_14px_rgba(52,211,153,0.65)]'
                : isMain
                  ? 'border-sky-400/70 bg-sky-500/8 text-sky-300 hover:border-sky-300 hover:bg-sky-400/20 hover:shadow-[0_0_14px_rgba(56,189,248,0.65)]'
                  : 'border-violet-400/70 bg-violet-500/8 text-violet-300 hover:border-violet-300 hover:bg-violet-400/20 hover:shadow-[0_0_14px_rgba(167,139,250,0.65)]'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current opacity-0 group-hover:opacity-65 transition-opacity" />
          </motion.button>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm font-medium text-[#e6edf3] truncate group-hover:text-white transition-colors">
                {task.title}
              </p>
              {isHabit && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-emerald-400/35 bg-emerald-500/12 text-[10px] font-mono font-medium text-emerald-200 shrink-0">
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

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-400">
              <span className={`font-bold ${RANK_TEXT_COLOR[task.difficulty]}`}>
                {task.difficulty}-Rank
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-sky-200/90">+{preview.xp} XP</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className={statDef.tagClass.split(' ').find((c) => c.startsWith('text-')) || 'text-slate-300'}>
                {taskStat} +{statXpPreview}
              </span>
              {durationText && (
                <>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <Clock className="w-3 h-3 text-slate-500" />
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
        </div>

        <div className="flex items-center justify-end gap-0.5 pl-10 sm:pl-0 shrink-0">
          <IconActionButton
            kick="up"
            onClick={() => onTogglePinTask(task)}
            aria-label={task.pinned ? `Unpin ${task.title}` : `Pin ${task.title}`}
            title={task.pinned ? 'Unpin quest' : 'Pin quest so rebalance proposals skip it'}
            className={`min-w-[36px] min-h-[36px] rounded-lg ${
              task.pinned
                ? 'text-emerald-300 bg-emerald-500/12 hover:bg-emerald-500/20'
                : 'text-slate-500 hover:text-emerald-300 hover:bg-slate-800/65'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
          </IconActionButton>
          <IconActionButton
            kick="tilt"
            onClick={() => onOpenSplitTask(task)}
            aria-label={`Split or adjust time for ${task.title}`}
            title="Split or adjust time"
            className="min-w-[36px] min-h-[36px] sm:px-2 gap-1 rounded-lg text-[11px] text-sky-300/85 hover:text-sky-100 hover:bg-sky-500/15"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Split</span>
          </IconActionButton>
          <IconActionButton
            kick="tilt"
            onClick={() => onMarkTaskMissed(task)}
            aria-label={`Mark ${task.title} missed`}
            title={`Mark missed (-${DIFFICULTY_TABLE[task.difficulty].penaltyXpLoss} XP)`}
            className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-amber-300 hover:bg-amber-500/12"
          >
            <XCircle className="w-3.5 h-3.5" />
          </IconActionButton>
          <IconActionButton
            kick="tilt"
            onClick={() => onDeleteTask(task.id)}
            aria-label={`Delete ${task.title}`}
            title="Delete quest"
            className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/12"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </IconActionButton>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-100 whitespace-nowrap">
            {compactHeader ? (isToday ? "Today's Quests" : `Quests · ${selectedDate}`) : 'Active Quests'}
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-400">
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
        </div>
      </div>

      <AnimatePresence initial={false}>
        {addQuestOpen && (
          <motion.form
            key="quick-add-form"
            onSubmit={onSubmitQuickAdd}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="command-card rounded-2xl p-4 space-y-3 border-sky-400/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      quickQuestType === 'side'
                        ? 'bg-violet-500 text-slate-950 shadow-[0_0_16px_-4px_rgba(168,85,247,0.7)]'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Side Quest
                  </TactileButton>
                </div>
                <span className="text-[11px] text-slate-400">
                  {quickQuestType === 'main'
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
                    quickQuestType === 'main'
                      ? 'Add a Main Quest step linked to a goal...'
                      : 'Add a quick Side Quest...'
                  }
                  className="flex-1 min-h-[42px] rounded-xl border border-slate-700/80 bg-[#060a14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  className="min-h-[42px] px-4 rounded-xl system-btn-primary font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {quickQuestType === 'main' ? 'Add Main' : 'Add Side'}
                </motion.button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {quickQuestType === 'main' && goals.length > 0 && (
                  <select
                    aria-label="Parent goal"
                    value={quickTaskGoalId}
                    onChange={(e) => onChangeQuickTaskGoalId(e.target.value)}
                    className="min-h-[38px] max-w-[200px] rounded-xl border border-slate-800 bg-[#060a14] px-3 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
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
                  className="min-h-[38px] rounded-xl border border-slate-800 bg-[#060a14] px-3 text-xs font-mono text-sky-300 focus:outline-none focus:border-sky-400"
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
                  className="min-h-[38px] rounded-xl border border-slate-800 bg-[#060a14] px-3 text-xs font-mono text-violet-300 focus:outline-none focus:border-sky-400"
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
          {showMain && (regularMainQuests.length > 0 || filterMode === 'main') && (
            <div className="command-card rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-[#080f1f]/75">
                <div className="flex items-center gap-2">
                  <Target className="w-3.5 h-3.5 text-sky-400" />
                  <h3 className="text-xs font-semibold tracking-wide text-slate-200 uppercase">
                    Main Quests
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-sky-300">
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
              <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-[#080f1f]/75">
                <div className="flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 text-violet-400" />
                  <h3 className="text-xs font-semibold tracking-wide text-slate-200 uppercase">
                    Side Quests
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-violet-300">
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
            <div className="command-card rounded-2xl overflow-hidden border-emerald-500/20">
              <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-[#07151b]/75">
                <div className="flex items-center gap-2">
                  <Repeat className="w-3.5 h-3.5 text-emerald-400" />
                  <h3 className="text-xs font-semibold tracking-wide text-emerald-100 uppercase">
                    Daily Habits
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-emerald-300">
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

      {completedTasks.length > 0 && (
        <div className="space-y-2 pt-1">
          <h3 className="text-xs font-medium text-slate-400 px-1">
            Completed ({completedTasks.length})
          </h3>
          <div ref={completedListRef} className="command-card rounded-2xl divide-y divide-slate-800/55 opacity-75">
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
