import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Pin,
  Plus,
  Repeat,
  Target,
} from 'lucide-react';
import {
  calculateTaskReward,
  DailyTask,
  DIFFICULTY_TABLE,
  getTaskPrimaryStat,
  Goal,
  QuestType,
  TaskDifficulty,
} from '../lib/systemEngine';
import { CloudHunterProfile } from '../lib/cloudStore';
import { snappySpring } from '../lib/motionPresets';
import { HoldToMissCircle } from './QuestBoardSection';

interface HunterTopQuestsCardProps {
  profile: CloudHunterProfile;
  goals: Goal[];
  pendingTasks: DailyTask[];
  completedCount: number;
  getTaskQuestType: (task: DailyTask) => QuestType;
  onCompleteTask: (task: DailyTask) => void;
  onMarkTaskMissed?: (task: DailyTask) => void;
  onOpenQuestsTab: () => void;
}

const RANK_WEIGHT: Record<TaskDifficulty, number> = {
  S: 6,
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  E: 1,
};

const RANK_TEXT_COLOR: Record<TaskDifficulty, string> = {
  E: 'text-slate-300',
  D: 'text-sky-300',
  C: 'text-teal-300',
  B: 'text-indigo-300',
  A: 'text-purple-300',
  S: 'text-amber-300',
};

const MAX_TOP_QUESTS = 4;

export const HunterTopQuestsCard: React.FC<HunterTopQuestsCardProps> = ({
  profile,
  goals,
  pendingTasks,
  completedCount,
  getTaskQuestType,
  onCompleteTask,
  onMarkTaskMissed,
  onOpenQuestsTab,
}) => {
  const topQuests = useMemo(() => {
    return [...pendingTasks]
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        const aMain = getTaskQuestType(a) === 'main' ? 1 : 0;
        const bMain = getTaskQuestType(b) === 'main' ? 1 : 0;
        if (aMain !== bMain) return bMain - aMain;
        if (RANK_WEIGHT[a.difficulty] !== RANK_WEIGHT[b.difficulty]) {
          return RANK_WEIGHT[b.difficulty] - RANK_WEIGHT[a.difficulty];
        }
        return a.title.localeCompare(b.title);
      })
      .slice(0, MAX_TOP_QUESTS);
  }, [pendingTasks, getTaskQuestType]);

  const hiddenCount = Math.max(0, pendingTasks.length - topQuests.length);
  const isPenaltyActive = Boolean(profile.penalty?.active);

  return (
    <section
      aria-label="Today's Top Quests"
      className="border-t border-slate-800/75 pt-5 space-y-3.5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-semibold text-slate-100">
              Today&apos;s Focus
            </h2>
            <span className="text-xs tabular-nums text-slate-400">
              {pendingTasks.length} pending
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenQuestsTab}
          className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200 transition-colors min-h-[36px] px-1 cursor-pointer shrink-0"
        >
          <span>All Quests</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Focused List */}
      {topQuests.length === 0 ? (
        <div className="border-t border-slate-800/75 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-emerald-500/12 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-100">
                {completedCount > 0 ? 'All quests cleared for today' : 'No quests scheduled today'}
              </p>
              <p className="text-xs text-slate-400">
                {completedCount > 0
                  ? `${completedCount} completed today. Add another or plan tomorrow.`
                  : 'Add a quick quest or plan a goal on the Quests board.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenQuestsTab}
            className="btn-secondary inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-lg text-xs cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-sky-300" />
            <span>Open Quests</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-800/75 border-t border-slate-800/75">
          {topQuests.map((task) => {
            const qType = getTaskQuestType(task);
            const isHabit = Boolean(task.habitId);
            const primaryStat = getTaskPrimaryStat(task, goals);
            const parentGoal = qType === 'main' ? goals.find((g) => g.id === task.goalId) : undefined;
            const { xp } = calculateTaskReward(
              task.difficulty,
              profile.currentStreak,
              isPenaltyActive
            );

            return (
              <div
                key={task.id}
                className="py-2.5 sm:py-3 flex items-center gap-3 group"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  transition={snappySpring}
                  onClick={() => onCompleteTask(task)}
                  aria-label={`Complete ${task.title}`}
                  className="w-11 h-11 -ml-1.5 flex items-center justify-center rounded-full shrink-0 cursor-pointer group/check"
                >
                  <span
                    className={`w-6 h-6 rounded-full border-2 transition-colors flex items-center justify-center ${
                      isHabit
                        ? 'border-emerald-400/75 group-hover/check:bg-emerald-500/20'
                        : qType === 'main'
                          ? 'border-sky-400/80 group-hover/check:bg-sky-500/20'
                          : 'border-violet-400/75 group-hover/check:bg-violet-500/20'
                    }`}
                  />
                </motion.button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {task.pinned && (
                      <Pin className="w-3 h-3 text-amber-300 shrink-0" aria-label="Pinned" />
                    )}
                    <p className="text-sm font-medium text-slate-100 truncate">
                      {task.title}
                    </p>
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                    <span className={RANK_TEXT_COLOR[task.difficulty]}>{task.difficulty}-Rank</span>
                    <span>·</span>
                    <span className="text-slate-300">+{xp} XP</span>
                    <span>·</span>
                    <span className="text-sky-300/90">{primaryStat}</span>
                    {parentGoal ? (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-sans text-slate-400 truncate max-w-[140px]">
                          <Target className="w-3 h-3 text-sky-400/80 shrink-0" />
                          <span className="truncate">{parentGoal.title}</span>
                        </span>
                      </>
                    ) : isHabit ? (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-sans text-emerald-300/85">
                          <Repeat className="w-3 h-3 shrink-0" />
                          <span>Habit</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-sans text-slate-400">
                          <Compass className="w-3 h-3 shrink-0" />
                          <span>Side</span>
                        </span>
                      </>
                    )}
                  </p>
                </div>

                {onMarkTaskMissed && (
                  <div className="shrink-0 pl-1">
                    <HoldToMissCircle
                      taskTitle={task.title}
                      penaltyXp={DIFFICULTY_TABLE[task.difficulty].penaltyXpLoss}
                      onConfirm={() => onMarkTaskMissed(task)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Overflow footer */}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={onOpenQuestsTab}
          className="w-full pt-2.5 border-t border-slate-800/75 flex items-center justify-between text-xs text-slate-400 hover:text-sky-300 transition-colors cursor-pointer"
        >
          <span>
            +{hiddenCount} more pending quest{hiddenCount === 1 ? '' : 's'} today
          </span>
          <span className="font-medium text-sky-300 inline-flex items-center gap-1">
            <span>Open board</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}
    </section>
  );
};
