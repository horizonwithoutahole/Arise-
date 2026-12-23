import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Check, Plus, X } from 'lucide-react';
import { Goal } from '../lib/systemEngine';
import {
  applyUnitDelta,
  clampUnitValue,
  computeGoalUnitProgress,
  roundUnitValue,
} from '../lib/habits';
import { IconActionButton, TactileButton } from './MotionPrimitives';
import { snappySpring } from '../lib/motionPresets';

interface GoalUnitProgressSectionProps {
  goal: Goal;
  onUpdateUnits: (
    goalId: string,
    patch: { unitLabel?: string; targetUnits: number; completedUnits: number }
  ) => Promise<void>;
}

export const GoalUnitProgressSection: React.FC<GoalUnitProgressSectionProps> = ({
  goal,
  onUpdateUnits,
}) => {
  const info = computeGoalUnitProgress(goal);
  const [editorOpen, setEditorOpen] = useState(false);
  const [mode, setMode] = useState<'add' | 'set' | 'setup'>(info.hasUnits ? 'add' : 'setup');
  const [amountInput, setAmountInput] = useState('');
  const [unitLabelInput, setUnitLabelInput] = useState(info.unitLabel || 'questions');
  const [targetInput, setTargetInput] = useState(info.hasUnits ? String(info.targetUnits) : '100');
  const [isSaving, setIsSaving] = useState(false);

  const openEditor = (nextMode: 'add' | 'set' | 'setup') => {
    setMode(nextMode);
    setAmountInput(nextMode === 'set' ? String(info.completedUnits) : '');
    setUnitLabelInput(info.hasUnits ? info.unitLabel : 'questions');
    setTargetInput(info.hasUnits ? String(info.targetUnits) : '100');
    setEditorOpen(true);
  };

  const handleQuickDelta = async (delta: number) => {
    if (!info.hasUnits || isSaving) return;
    setIsSaving(true);
    try {
      const nextDone = applyUnitDelta(info.completedUnits, delta, info.targetUnits);
      await onUpdateUnits(goal.id, {
        unitLabel: info.unitLabel,
        targetUnits: info.targetUnits,
        completedUnits: nextDone,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (mode === 'setup') {
        const cleanLabel = unitLabelInput.trim().slice(0, 32) || 'units';
        const parsedTarget = Number(targetInput);
        if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) return;
        const safeTarget = Math.min(100000, Math.max(1, roundUnitValue(parsedTarget)));
        const safeDone = clampUnitValue(info.completedUnits, safeTarget);
        await onUpdateUnits(goal.id, {
          unitLabel: cleanLabel,
          targetUnits: safeTarget,
          completedUnits: safeDone,
        });
      } else {
        const parsedAmount = Number(amountInput);
        if (!Number.isFinite(parsedAmount) || parsedAmount < 0) return;
        const nextDone =
          mode === 'add'
            ? applyUnitDelta(info.completedUnits, parsedAmount, info.targetUnits)
            : clampUnitValue(parsedAmount, info.targetUnits);
        await onUpdateUnits(goal.id, {
          unitLabel: info.unitLabel,
          targetUnits: info.targetUnits,
          completedUnits: nextDone,
        });
      }
      setEditorOpen(false);
      setAmountInput('');
    } finally {
      setIsSaving(false);
    }
  };

  if (!info.hasUnits && !editorOpen) {
    return (
      <div className="pt-1">
        <TactileButton
          onClick={() => openEditor('setup')}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg border border-dashed border-slate-700 hover:border-sky-400/50 text-[11px] font-mono text-slate-400 hover:text-sky-200 transition-colors cursor-pointer"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Track real units (questions, pages...)</span>
        </TactileButton>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/55 p-3 space-y-2.5">
      {info.hasUnits && (
        <>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
              <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Real Progress</span>
            </span>
            <motion.span
              key={`${info.completedUnits}-${info.targetUnits}`}
              initial={{ scale: 0.92, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={snappySpring}
              className="font-mono tabular-nums text-emerald-300 font-semibold"
            >
              {info.completedUnits}/{info.targetUnits} {info.unitLabel} · {info.percent}%
            </motion.span>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-800">
            <motion.div
              className="h-full bg-gradient-to-r from-emerald-500 to-sky-400"
              initial={false}
              animate={{ width: `${info.percent}%` }}
              transition={{ type: 'spring', stiffness: 180, damping: 26 }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {info.quickDeltas.map((d) => (
                <TactileButton
                  key={d}
                  disabled={isSaving || info.completedUnits >= info.targetUnits}
                  onClick={() => void handleQuickDelta(d)}
                  className="min-h-[30px] px-2 rounded-md border border-emerald-500/35 bg-emerald-950/35 hover:bg-emerald-900/50 text-[11px] font-mono tabular-nums text-emerald-200 disabled:opacity-40 cursor-pointer"
                >
                  +{d}
                </TactileButton>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <TactileButton
                onClick={() => openEditor('add')}
                className="min-h-[30px] px-2 rounded-md border border-slate-700 bg-slate-900/70 hover:border-sky-400/50 text-[11px] font-mono text-sky-200 cursor-pointer"
              >
                Log
              </TactileButton>
              <TactileButton
                onClick={() => openEditor('setup')}
                className="min-h-[30px] px-2 rounded-md text-[11px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Edit
              </TactileButton>
            </div>
          </div>
          {info.remainingUnits > 0 && (
            <p className="text-[11px] font-mono tabular-nums text-slate-500">
              {info.remainingUnits} {info.unitLabel} remaining
            </p>
          )}
        </>
      )}

      <AnimatePresence initial={false}>
        {editorOpen && (
          <motion.form
            key="unit-editor"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={handleSubmit}
            className="overflow-hidden"
          >
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {info.hasUnits && (
                    <>
                      <TactileButton
                        onClick={() => setMode('add')}
                        className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                          mode === 'add'
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        + Add
                      </TactileButton>
                      <TactileButton
                        onClick={() => {
                          setMode('set');
                          setAmountInput(String(info.completedUnits));
                        }}
                        className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                          mode === 'set'
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Set Total
                      </TactileButton>
                    </>
                  )}
                  <TactileButton
                    onClick={() => setMode('setup')}
                    className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                      mode === 'setup'
                        ? 'bg-purple-500/20 text-purple-200 border border-purple-400/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Unit Target
                  </TactileButton>
                </div>
                <IconActionButton
                  kick="spin"
                  onClick={() => setEditorOpen(false)}
                  aria-label="Close unit editor"
                  className="p-1 rounded text-slate-400 hover:text-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </IconActionButton>
              </div>

              {mode === 'setup' ? (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={32}
                    value={unitLabelInput}
                    onChange={(e) => setUnitLabelInput(e.target.value)}
                    placeholder="questions / pages"
                    aria-label="Unit name"
                    className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100"
                  />
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    step="any"
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    placeholder="Total target"
                    aria-label="Target units"
                    className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono text-slate-100"
                  />
                </div>
              ) : (
                <input
                  type="number"
                  min={0}
                  max={info.targetUnits}
                  step="any"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder={
                    mode === 'add'
                      ? `How many ${info.unitLabel} done?`
                      : `Exact ${info.unitLabel} total`
                  }
                  aria-label="Units completed"
                  className="w-full min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono text-slate-100"
                />
              )}

              <TactileButton
                type="submit"
                disabled={isSaving}
                className="w-full min-h-[34px] rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {mode === 'setup' ? <Plus className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                <span>
                  {isSaving
                    ? 'Saving...'
                    : mode === 'setup'
                      ? 'Save Unit Tracker'
                      : mode === 'add'
                        ? 'Add Logged Units'
                        : 'Set Total Units'}
                </span>
              </TactileButton>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};
