import React, { useState } from 'react';
import { CheckCircle2, Plus, Trash2, Users } from 'lucide-react';
import { DIFFICULTY_TABLE, Goal, TaskDifficulty } from '../lib/systemEngine';
import { SharedPartnerItem } from '../lib/partnerStore';
import { cn } from '../lib/cn';
import { TactileButton } from './MotionPrimitives';

interface SharedGoalsSectionProps {
  partnerName: string;
  currentUid: string;
  partnerUid: string;
  sharedGoals: SharedPartnerItem[];
  onCreateSharedGoal: (draft: {
    title: string;
    category: Goal['category'];
    difficulty: TaskDifficulty;
    targetUnits: number;
    unitLabel: string;
  }) => Promise<void>;
  onLogSharedGoalProgress: (item: SharedPartnerItem, deltaUnits: number) => Promise<void>;
  onDeleteSharedGoal: (itemId: string) => Promise<void>;
}

const CATEGORIES: Goal['category'][] = [
  'Fitness',
  'Career',
  'Skill',
  'Mindset',
  'Finance',
  'Creative',
];

export const SharedGoalsSection: React.FC<SharedGoalsSectionProps> = ({
  partnerName,
  currentUid,
  partnerUid,
  sharedGoals,
  onCreateSharedGoal,
  onLogSharedGoalProgress,
  onDeleteSharedGoal,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Goal['category']>('Fitness');
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('C');
  const [targetUnits, setTargetUnits] = useState('10');
  const [unitLabel, setUnitLabel] = useState('sessions');
  const [busy, setBusy] = useState(false);
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    const parsedTarget = Math.max(1, Number(targetUnits) || 1);
    if (!clean) return;
    setBusy(true);
    try {
      await onCreateSharedGoal({
        title: clean,
        category,
        difficulty,
        targetUnits: parsedTarget,
        unitLabel: unitLabel.trim() || 'units',
      });
      setTitle('');
      setTargetUnits('10');
      setUnitLabel('sessions');
      setFormOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-violet-300" />
          <h2 className="font-display text-base font-semibold text-slate-100">
            Shared Goals with {partnerName}
          </h2>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {sharedGoals.length}
          </span>
        </div>
        <TactileButton
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="min-h-[38px] px-3 rounded-xl border border-violet-400/40 bg-violet-500/15 hover:bg-violet-500/25 text-violet-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{formOpen ? 'Close' : 'New Shared Goal'}</span>
        </TactileButton>
      </div>

      {formOpen && (
        <form
          onSubmit={handleCreate}
          className="command-card rounded-2xl border-violet-400/35 p-4 space-y-3"
        >
          <input
            type="text"
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`e.g. Run 50 km together this month`}
            className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#060a14] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Target</span>
              <input
                type="number"
                min={1}
                max={100000}
                step="any"
                value={targetUnits}
                onChange={(e) => setTargetUnits(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-[#060a14] px-2.5 text-xs font-mono text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Unit</span>
              <input
                type="text"
                maxLength={24}
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="sessions / km"
                className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-[#060a14] px-2.5 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Goal['category'])}
                className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-[#060a14] px-2 text-xs text-slate-100 capitalize"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Rank</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as TaskDifficulty)}
                className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-[#060a14] px-2 text-xs font-mono text-slate-100"
              >
                {(['E', 'D', 'C', 'B', 'A', 'S'] as TaskDifficulty[]).map((d) => (
                  <option key={d} value={d}>
                    {d}-Rank (+{DIFFICULTY_TABLE[d].baseXp} XP)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex justify-end">
            <TactileButton
              type="submit"
              disabled={busy || !title.trim()}
              className="min-h-[42px] px-4 rounded-xl system-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-45"
            >
              {busy ? 'Creating...' : 'Create Shared Goal'}
            </TactileButton>
          </div>
        </form>
      )}

      {sharedGoals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-[#070b15]/70 px-4 py-4 text-xs text-slate-400">
          No shared goals with {partnerName} yet. Create one above to track side-by-side progress.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {sharedGoals.map((goal) => {
            const target = Math.max(1, goal.targetUnits ?? 1);
            const label = goal.unitLabel || 'units';
            const myProg = goal.memberProgress?.[currentUid];
            const partnerProg = goal.memberProgress?.[partnerUid];
            const myUnits = myProg?.completedUnits ?? 0;
            const partnerUnits = partnerProg?.completedUnits ?? 0;
            const myPct = Math.min(100, Math.round((myUnits / target) * 100));
            const partnerPct = Math.min(100, Math.round((partnerUnits / target) * 100));
            const myDone = Boolean(myProg?.completed || myUnits >= target);
            const partnerDone = Boolean(partnerProg?.completed || partnerUnits >= target);
            const customVal = customInputs[goal.id] ?? '';

            return (
              <div
                key={goal.id}
                className="command-card rounded-2xl border-violet-500/25 p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100 truncate">{goal.title}</h3>
                    <p className="text-[11px] font-mono text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      <span className="text-violet-300">Shared</span>
                      <span>·</span>
                      <span className="capitalize">{goal.category ?? 'personal'}</span>
                      <span>·</span>
                      <span>{goal.difficulty}-Rank</span>
                      <span>·</span>
                      <span>
                        Target {target} {label}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteSharedGoal(goal.id)}
                    aria-label={`Delete shared goal ${goal.title}`}
                    className="min-w-[34px] min-h-[34px] rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Dual Side-by-Side Progress Bars */}
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-sky-300 font-semibold flex items-center gap-1">
                        You {myDone && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                      </span>
                      <span className="text-slate-300 tabular-nums">
                        {myUnits}/{target} {label} ({myPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          myDone ? 'bg-emerald-400' : 'bg-sky-400'
                        )}
                        style={{ width: `${myPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-violet-300 font-semibold flex items-center gap-1 truncate">
                        {partnerName}{' '}
                        {partnerDone && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">
                        {partnerUnits}/{target} {label} ({partnerPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          partnerDone ? 'bg-emerald-400' : 'bg-violet-400'
                        )}
                        style={{ width: `${partnerPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Independent Log Action */}
                <div className="flex items-center gap-2 pt-1 border-t border-slate-800/75">
                  <button
                    type="button"
                    onClick={() => void onLogSharedGoalProgress(goal, 1)}
                    className="min-h-[38px] px-3 rounded-lg border border-sky-400/35 bg-sky-500/12 hover:bg-sky-500/22 text-sky-200 text-xs font-mono font-semibold cursor-pointer shrink-0"
                  >
                    +1 {label}
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const num = Number(customVal);
                      if (!Number.isFinite(num) || num <= 0) return;
                      void onLogSharedGoalProgress(goal, num);
                      setCustomInputs((prev) => ({ ...prev, [goal.id]: '' }));
                    }}
                    className="flex-1 flex items-center gap-1.5 min-w-0"
                  >
                    <input
                      type="number"
                      min={0.1}
                      step="any"
                      value={customVal}
                      onChange={(e) =>
                        setCustomInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      placeholder="Add amount"
                      className="w-full min-h-[38px] rounded-lg border border-slate-800 bg-[#060a14] px-2.5 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="submit"
                      disabled={!customVal || Number(customVal) <= 0}
                      className="min-h-[38px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      Log
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
