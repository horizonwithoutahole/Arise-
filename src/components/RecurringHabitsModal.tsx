import React, { useMemo, useState } from 'react';
import {
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_KEYS,
  AttributeKey,
  DIFFICULTY_TABLE,
  Goal,
  QuestType,
  TaskDifficulty,
} from '../lib/systemEngine';
import {
  DAY_OF_WEEK_LABELS,
  formatHabitScheduleLabel,
  HABIT_SCHEDULE_LABELS,
  HABIT_SHIFT_POLICY_LABELS,
  HabitScheduleMode,
  HabitShiftPolicy,
  RecurringHabit,
  sanitizeHabitId,
  shouldHabitRunOnDate,
} from '../lib/habits';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { ShiftRotaState } from '../lib/shiftRotaEngine';
import { AnimatedModalShell, IconActionButton, TactileButton } from './MotionPrimitives';

interface RecurringHabitsModalProps {
  open: boolean;
  onClose: () => void;
  habits: RecurringHabit[];
  goals: Goal[];
  rota: ShiftRotaState;
  selectedDate: string;
  embedded?: boolean;
  onSaveHabit: (habit: RecurringHabit) => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
}

const DIFFICULTIES: TaskDifficulty[] = ['E', 'D', 'C', 'B', 'A'];

export const RecurringHabitsModal: React.FC<RecurringHabitsModalProps> = ({
  open,
  onClose,
  habits,
  goals,
  rota,
  selectedDate,
  embedded = false,
  onSaveHabit,
  onDeleteHabit,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [title, setTitle] = useState('');
  const [questType, setQuestType] = useState<QuestType>('side');
  const [goalId, setGoalId] = useState<string>('side_quest');
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('E');
  const [primaryStat, setPrimaryStat] = useState<'AUTO' | AttributeKey>('AUTO');
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>('15');
  const [scheduleMode, setScheduleMode] = useState<HabitScheduleMode>('daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [shiftPolicy, setShiftPolicy] = useState<HabitShiftPolicy>('light_on_post_call');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [habitsListRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 });
  const activeGoals = useMemo(() => goals.filter((g) => !g.paused), [goals]);

  if (!open && embedded) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setQuestType('side');
    setGoalId('side_quest');
    setDifficulty('E');
    setPrimaryStat('AUTO');
    setEstimatedMinutes('15');
    setScheduleMode('daily');
    setCustomDays([1, 2, 3, 4, 5]);
    setShiftPolicy('light_on_post_call');
    setShowAdvanced(false);
    setErrorMsg(null);
  };

  const openNewForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (habit: RecurringHabit) => {
    setEditingId(habit.id);
    setTitle(habit.title);
    setQuestType(habit.questType);
    setGoalId(habit.questType === 'main' ? habit.goalId : 'side_quest');
    setDifficulty(habit.difficulty);
    setPrimaryStat(habit.primaryStat ?? 'AUTO');
    setEstimatedMinutes(habit.estimatedMinutes ? String(habit.estimatedMinutes) : '');
    setScheduleMode(habit.scheduleMode);
    setCustomDays(habit.customDays.length > 0 ? [...habit.customDays] : [1, 2, 3, 4, 5]);
    setShiftPolicy(habit.shiftPolicy);
    setShowAdvanced(Boolean(habit.primaryStat || habit.estimatedMinutes));
    setErrorMsg(null);
    setShowForm(true);
  };

  const toggleCustomDay = (day: number) => {
    setCustomDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim().slice(0, 120);
    if (!cleanTitle) {
      setErrorMsg('Enter a habit name.');
      return;
    }
    if (scheduleMode === 'custom' && customDays.length === 0) {
      setErrorMsg('Pick at least one day of the week.');
      return;
    }
    const resolvedGoalId =
      questType === 'main' && activeGoals.some((g) => g.id === goalId)
        ? goalId
        : 'side_quest';
    const resolvedQuestType: QuestType = resolvedGoalId === 'side_quest' ? 'side' : 'main';
    const minsNum = Number(estimatedMinutes);
    const cleanMinutes =
      estimatedMinutes.trim() && Number.isFinite(minsNum) && minsNum > 0
        ? Math.min(720, Math.max(1, Math.round(minsNum)))
        : undefined;

    const existing = editingId ? habits.find((h) => h.id === editingId) : undefined;
    const habit: RecurringHabit = {
      id: existing ? existing.id : sanitizeHabitId(`h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      title: cleanTitle,
      questType: resolvedQuestType,
      goalId: resolvedGoalId,
      difficulty,
      ...(primaryStat !== 'AUTO' ? { primaryStat } : {}),
      ...(cleanMinutes ? { estimatedMinutes: cleanMinutes } : {}),
      scheduleMode,
      customDays: scheduleMode === 'custom' ? customDays : [],
      shiftPolicy,
      paused: existing ? existing.paused : false,
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };

    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onSaveHabit(habit);
      resetForm();
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save habit.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePaused = async (habit: RecurringHabit) => {
    await onSaveHabit({ ...habit, paused: !habit.paused });
  };

  const activeCount = habits.filter((h) => !h.paused).length;

  const panelContent = (
    <div
      className={
        embedded
          ? 'w-full command-card rounded-2xl p-4 sm:p-6 space-y-5'
          : 'w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain system-panel-active rounded-t-3xl md:rounded-2xl p-4 sm:p-6 pb-safe-sheet space-y-5'
      }
    >
      {!embedded && (
        <div
          className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-1 mb-1"
          aria-hidden="true"
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-100 flex items-center gap-2">
            <Repeat className="w-5 h-5 text-emerald-400" />
            <span>Recurring Quests &amp; Habits</span>
          </h2>
          <p className="text-xs text-slate-400">
            Auto-added on due days with one-tap completion, XP, and shift-aware rules.{' '}
            <span className="font-mono text-emerald-300">{activeCount} active</span>
          </p>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recurring habits"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

        {/* Create / Edit Form */}
        {showForm ? (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-emerald-500/35 bg-slate-950/75 p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                {editingId ? 'Edit Recurring Habit' : 'New Recurring Habit'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400" htmlFor="habit-title-input">
                Quest title
              </label>
              <input
                id="habit-title-input"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 30 Anki cards, Drink 2L water, 15m mobility"
                className="w-full min-h-[44px] rounded-xl border border-slate-800 bg-slate-900/90 px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Type</span>
                <select
                  value={questType}
                  onChange={(e) => {
                    const nextType = e.target.value === 'main' ? 'main' : 'side';
                    setQuestType(nextType);
                    if (nextType === 'side') {
                      setGoalId('side_quest');
                    } else if (activeGoals.length > 0 && goalId === 'side_quest') {
                      setGoalId(activeGoals[0].id);
                    }
                  }}
                  className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100"
                >
                  <option value="side">Side Quest</option>
                  <option value="main" disabled={activeGoals.length === 0}>
                    Main Goal
                  </option>
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Rank</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as TaskDifficulty)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
                >
                  {DIFFICULTIES.map((rk) => (
                    <option key={rk} value={rk}>
                      {rk}-Rank (+{DIFFICULTY_TABLE[rk].baseXp} XP)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              >
                {showAdvanced ? 'Hide optional stat & duration' : 'More options (stat, duration)'}
              </button>
              {showAdvanced && (
                <div className="grid grid-cols-2 gap-2.5 pt-2.5">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-400">Stat</span>
                    <select
                      value={primaryStat}
                      onChange={(e) => setPrimaryStat(e.target.value as 'AUTO' | AttributeKey)}
                      className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
                    >
                      <option value="AUTO">Auto</option>
                      {ATTRIBUTE_KEYS.map((k) => (
                        <option key={k} value={k}>
                          {k} ({ATTRIBUTE_DEFINITIONS[k].label})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="text-slate-400">Est. min</span>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      value={estimatedMinutes}
                      onChange={(e) => setEstimatedMinutes(e.target.value)}
                      placeholder="15"
                      className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
                    />
                  </label>
                </div>
              )}
            </div>

            {questType === 'main' && activeGoals.length > 0 && (
              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">Link to Goal</span>
                <select
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-100"
                >
                  {activeGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Schedule */}
            <div className="space-y-2">
              <span className="block text-xs text-slate-400">Repeat Schedule</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['daily', 'weekdays', 'custom'] as HabitScheduleMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScheduleMode(mode)}
                    className={`min-h-[38px] rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer ${
                      scheduleMode === mode
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {mode === 'daily' ? 'Daily' : mode === 'weekdays' ? 'Weekdays' : 'Custom'}
                  </button>
                ))}
              </div>
              {scheduleMode === 'custom' && (
                <div className="grid grid-cols-7 gap-1 pt-1">
                  {DAY_OF_WEEK_LABELS.map(({ day, short, label }) => {
                    const active = customDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-label={label}
                        aria-pressed={active}
                        onClick={() => toggleCustomDay(day)}
                        className={`min-h-[38px] rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                            : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        {short}
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-[11px] text-slate-500">{HABIT_SCHEDULE_LABELS[scheduleMode]}</p>
            </div>

            {/* Shift-Aware Rule */}
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
                <span>Shift Calendar rule</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {(['light_on_post_call', 'skip_call_24h', 'always'] as HabitShiftPolicy[]).map(
                  (policy) => (
                    <button
                      key={policy}
                      type="button"
                      onClick={() => setShiftPolicy(policy)}
                      className={`min-h-[40px] rounded-lg border px-2.5 py-1.5 text-[11px] text-left leading-tight transition-colors cursor-pointer ${
                        shiftPolicy === policy
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {HABIT_SHIFT_POLICY_LABELS[policy]}
                    </button>
                  )
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="w-full min-h-[44px] rounded-xl system-btn-primary text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Recurring Habit'}
            </button>
          </form>
        ) : (
          <TactileButton
            lift
            onClick={openNewForm}
            className="w-full min-h-[44px] rounded-xl border border-dashed border-emerald-400/50 bg-emerald-950/20 hover:bg-emerald-950/35 text-emerald-200 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Recurring Habit</span>
          </TactileButton>
        )}

        {/* Habits List */}
        {habits.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/45 p-6 text-center space-y-1.5">
            <Repeat className="w-7 h-7 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">No recurring habits yet</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Add daily staples like Anki reviews, reading 20m, or hydration so they show up on your Quest list automatically.
            </p>
          </div>
        ) : (
          <div ref={habitsListRef} className="divide-y divide-slate-800/75 border-t border-b border-slate-800/75">
            {habits.map((habit) => {
              const dueDecision = shouldHabitRunOnDate(habit, selectedDate, rota, goals);
              const linkedGoal =
                habit.questType === 'main' ? goals.find((g) => g.id === habit.goalId) : undefined;
              return (
                <div
                  key={habit.id}
                  className={`py-3.5 px-1 flex items-start justify-between gap-3 transition-colors ${
                    habit.paused ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-100 truncate">
                        {habit.title}
                      </span>
                      {habit.paused && (
                        <span className="text-[11px] font-mono text-slate-500">
                          Paused
                        </span>
                      )}
                      {!habit.paused && dueDecision.run && (
                        <span className="text-[11px] font-mono text-emerald-300">
                          Due {selectedDate.slice(5)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono tabular-nums text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sky-300">{formatHabitScheduleLabel(habit)}</span>
                      <span>·</span>
                      <span>{habit.difficulty}-Rank</span>
                      {habit.estimatedMinutes && (
                        <>
                          <span>·</span>
                          <span>{habit.estimatedMinutes}m</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="font-sans">{linkedGoal ? linkedGoal.title : 'Side Quest'}</span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {HABIT_SHIFT_POLICY_LABELS[habit.shiftPolicy]}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <IconActionButton
                      kick="up"
                      onClick={() => void handleTogglePaused(habit)}
                      aria-label={habit.paused ? `Resume ${habit.title}` : `Pause ${habit.title}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-slate-800/60"
                    >
                      {habit.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    </IconActionButton>
                    <IconActionButton
                      kick="tilt"
                      onClick={() => openEditForm(habit)}
                      aria-label={`Edit ${habit.title}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800/60"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </IconActionButton>
                    <IconActionButton
                      kick="tilt"
                      onClick={() => void onDeleteHabit(habit.id)}
                      aria-label={`Delete ${habit.title}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </IconActionButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
  );

  if (embedded) return panelContent;

  return (
    <AnimatedModalShell
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      zIndexClass="z-[55]"
      ariaLabel="Recurring Habits"
    >
      {panelContent}
    </AnimatedModalShell>
  );
};
