import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarDays,
  Check,
  Loader2,
  Plus,
  Repeat,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import {
  requestSmartCapture,
  SmartCaptureGoalDraft,
  SmartCaptureHabitDraft,
  SmartCapturePartnerTaskDraft,
  SmartCapturePayload,
  SmartCaptureQuestDraft,
  SmartCaptureShiftDraft,
} from '../lib/aiClient';
import { cn } from '../lib/cn';
import { snappySpring } from '../lib/motionPresets';

export type QuickAddMode = 'quest' | 'habit' | 'goal';

interface QuickCaptureBarProps {
  todayKey: string;
  activeGoalTitles: string[];
  hasPartner: boolean;
  partnerName?: string;
  uid?: string | null;
  onQuickAddQuest: (title: string) => Promise<void>;
  onQuickAddHabit: (title: string) => Promise<void>;
  onQuickAddGoal: (title: string) => Promise<void>;
  onApplySmartCapture: (plan: SmartCapturePayload) => Promise<void>;
  onQuotaUpdated?: (snap: { quotaUsed: number; quotaRemaining: number; dailyLimit: number }) => void;
}

const MODE_META: Record<QuickAddMode, { label: string; placeholder: string }> = {
  quest: {
    label: 'Quest',
    placeholder: 'Add a quest, or type naturally (e.g. "24h call Fri, cardio every morning, UWorld 40q Thu")',
  },
  habit: {
    label: 'Habit',
    placeholder: 'Add a daily habit (e.g. "20 min reading before bed")',
  },
  goal: {
    label: 'Goal',
    placeholder: 'Add a fast 30-day goal (e.g. "Finish Step 2 Cardiology" or "Run 5k")',
  },
};

export const QuickCaptureBar: React.FC<QuickCaptureBarProps> = ({
  todayKey,
  activeGoalTitles,
  hasPartner,
  partnerName,
  uid,
  onQuickAddQuest,
  onQuickAddHabit,
  onQuickAddGoal,
  onApplySmartCapture,
  onQuotaUpdated,
}) => {
  const [mode, setMode] = useState<QuickAddMode>('quest');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<SmartCapturePayload | null>(null);

  const handleInstantAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || submitting || parsing) return;
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'quest') await onQuickAddQuest(clean);
      else if (mode === 'habit') await onQuickAddHabit(clean);
      else await onQuickAddGoal(clean);
      setText('');
      setDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSmartParse = async () => {
    const clean = text.trim();
    if (!clean || parsing || submitting) return;
    setError(null);
    setParsing(true);
    try {
      const res = await requestSmartCapture({
        text: clean,
        todayKey,
        goals: activeGoalTitles,
        hasPartner,
        partnerName,
        uid,
      });
      onQuotaUpdated?.({
        quotaUsed: res.quotaUsed,
        quotaRemaining: res.quotaRemaining,
        dailyLimit: res.dailyLimit,
      });
      setDraft(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '[SYSTEM] Could not parse command.');
    } finally {
      setParsing(false);
    }
  };

  const totalDraftCount = draft
    ? draft.quests.length +
      draft.habits.length +
      draft.shifts.length +
      draft.goals.length +
      draft.partnerTasks.length
    : 0;

  const removeQuest = (idx: number) =>
    setDraft((prev) =>
      prev ? { ...prev, quests: prev.quests.filter((_, i) => i !== idx) } : null
    );
  const removeHabit = (idx: number) =>
    setDraft((prev) =>
      prev ? { ...prev, habits: prev.habits.filter((_, i) => i !== idx) } : null
    );
  const removeShift = (idx: number) =>
    setDraft((prev) =>
      prev ? { ...prev, shifts: prev.shifts.filter((_, i) => i !== idx) } : null
    );
  const removeGoal = (idx: number) =>
    setDraft((prev) =>
      prev ? { ...prev, goals: prev.goals.filter((_, i) => i !== idx) } : null
    );
  const removePartnerTask = (idx: number) =>
    setDraft((prev) =>
      prev ? { ...prev, partnerTasks: prev.partnerTasks.filter((_, i) => i !== idx) } : null
    );

  const handleApplyDraft = async () => {
    if (!draft || totalDraftCount === 0 || applying) return;
    setApplying(true);
    setError(null);
    try {
      await onApplySmartCapture(draft);
      setDraft(null);
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply parsed items.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <section
      aria-label="Universal Quick Add"
      className="rounded-2xl border border-slate-800/90 bg-[#080e1c]/90 p-3 sm:p-3.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Quick add item type"
          className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950/70 p-0.5"
        >
          {(['quest', 'habit', 'goal'] as QuickAddMode[]).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(m)}
                className={cn(
                  'px-3 py-1.5 min-h-[32px] rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                )}
              >
                {MODE_META[m].label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-slate-500 hidden sm:inline">
          Press Enter for instant add, or Smart Parse for dates, shifts &amp; multi-item notes
        </span>
      </div>

      <form onSubmit={handleInstantAdd} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError(null);
          }}
          placeholder={MODE_META[mode].placeholder}
          maxLength={400}
          className="flex-1 min-h-[44px] rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
        />
        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            transition={snappySpring}
            disabled={!text.trim() || submitting || parsing}
            className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl system-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>Add {MODE_META[mode].label}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={snappySpring}
            onClick={handleSmartParse}
            disabled={!text.trim() || parsing || submitting}
            title="Parse natural language into quests, habits, shifts, goals, or shared partner tasks"
            className="min-h-[44px] px-3.5 rounded-xl border border-sky-400/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/20 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {parsing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{parsing ? 'Parsing...' : 'Smart Parse'}</span>
          </motion.button>
        </div>
      </form>

      {error && (
        <p className="text-xs text-rose-300 px-1">{error}</p>
      )}

      {/* Parsed Preview & One-Tap Apply Tray */}
      <AnimatePresence>
        {draft && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-xl border border-sky-400/30 bg-[#070f20] p-3 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-sky-200 truncate">{draft.summary}</p>
                <p className="text-[11px] text-slate-400">
                  Review parsed items and apply in one tap.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Dismiss smart capture draft"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-slate-800/75 text-xs">
              {draft.quests.map((q: SmartCaptureQuestDraft, idx: number) => (
                <div key={`q-${idx}`} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-slate-100 font-medium truncate">{q.title}</p>
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                      Quest · {q.dateKey === todayKey ? 'Today' : q.dateKey} · {q.difficulty}-Rank · {q.minutes}m
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQuest(idx)}
                    aria-label={`Remove ${q.title}`}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {draft.habits.map((h: SmartCaptureHabitDraft, idx: number) => (
                <div key={`h-${idx}`} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <Repeat className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-100 font-medium truncate">{h.title}</p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        Habit · {h.cadence} · {h.difficulty}-Rank
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeHabit(idx)}
                    aria-label={`Remove ${h.title}`}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {draft.shifts.map((s: SmartCaptureShiftDraft, idx: number) => (
                <div key={`s-${idx}`} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <CalendarDays className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-100 font-medium truncate">{s.label}</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        Shift Rota · {s.dateKey}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeShift(idx)}
                    aria-label={`Remove shift on ${s.dateKey}`}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {draft.goals.map((g: SmartCaptureGoalDraft, idx: number) => (
                <div key={`g-${idx}`} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <Target className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-100 font-medium truncate">{g.title}</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        Goal · {g.targetDays}d · {g.dailyMinutes}m/day · {g.category}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeGoal(idx)}
                    aria-label={`Remove ${g.title}`}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {draft.partnerTasks.map((p: SmartCapturePartnerTaskDraft, idx: number) => (
                <div key={`p-${idx}`} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-slate-100 font-medium truncate">{p.title}</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        Shared Quest · {p.dateKey === todayKey ? 'Today' : p.dateKey} · {p.minutes}m
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removePartnerTask(idx)}
                    aria-label={`Remove ${p.title}`}
                    className="w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-rose-300 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="min-h-[38px] px-3 rounded-lg text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyDraft}
                disabled={totalDraftCount === 0 || applying}
                className="min-h-[38px] px-4 rounded-lg system-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Apply {totalDraftCount} {totalDraftCount === 1 ? 'Item' : 'Items'}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
