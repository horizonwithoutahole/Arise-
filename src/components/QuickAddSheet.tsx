import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarDays,
  Check,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Repeat,
  Sparkles,
  Target,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AIQuotaSnapshot,
  requestSmartCapture,
  SmartCapturePayload,
} from '../lib/aiClient';
import { addDaysToDateKey } from '../lib/goalRescheduleUtils';
import { useVoiceDictation } from '../lib/useVoiceDictation';

type QuickAddMode = 'quest' | 'habit' | 'goal';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  todayKey: string;
  selectedDate: string;
  activeGoalTitles: string[];
  hasPartner: boolean;
  partnerName?: string | null;
  uid?: string | null;
  onQuickAddQuest: (title: string, dateKey: string) => Promise<void>;
  onQuickAddHabit: (title: string) => Promise<void>;
  onQuickAddGoal: (title: string) => Promise<void>;
  onApplySmartCapture: (plan: SmartCapturePayload) => Promise<void>;
  onQuotaUpdated?: (quota: AIQuotaSnapshot) => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  onClose,
  todayKey,
  selectedDate,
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
  const [input, setInput] = useState('');
  const [targetDate, setTargetDate] = useState(selectedDate || todayKey);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [applyingPlan, setApplyingPlan] = useState(false);
  const [plan, setPlan] = useState<SmartCapturePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const voice = useVoiceDictation({
    uid,
    onTranscript: (text) => {
      setInput(text);
      setError(null);
    },
  });

  useEffect(() => {
    if (!open) {
      voice.stop();
      return;
    }
    setTargetDate(selectedDate || todayKey);
    setShowDatePicker(false);
    setError(null);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedDate, todayKey]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const trimmed = input.trim();

  const totalDraftCount = plan
    ? plan.quests.length +
      plan.habits.length +
      plan.shifts.length +
      plan.goals.length +
      plan.partnerTasks.length
    : 0;

  const handleInstantAdd = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!trimmed || submitting || parsing) return;
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'quest') {
        await onQuickAddQuest(trimmed, targetDate || todayKey);
      } else if (mode === 'habit') {
        await onQuickAddHabit(trimmed);
      } else {
        await onQuickAddGoal(trimmed);
      }
      setInput('');
      setPlan(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add item right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSmartParse = async () => {
    if (!trimmed || parsing || submitting) return;
    setParsing(true);
    setError(null);
    setPlan(null);
    try {
      const res = await requestSmartCapture({
        text: trimmed,
        todayKey,
        goals: activeGoalTitles,
        hasPartner,
        partnerName: partnerName ?? undefined,
        uid,
      });
      onQuotaUpdated?.({
        quotaUsed: res.quotaUsed,
        quotaRemaining: res.quotaRemaining,
        dailyLimit: res.dailyLimit,
      });
      const count =
        res.data.quests.length +
        res.data.habits.length +
        res.data.shifts.length +
        res.data.goals.length +
        res.data.partnerTasks.length;
      if (count === 0) {
        setError('Could not detect any quests, habits, or shifts. Try phrasing it as a task.');
      } else {
        setPlan(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse with AI right now.');
    } finally {
      setParsing(false);
    }
  };

  const handleApplyPlan = async () => {
    if (!plan || totalDraftCount === 0 || applyingPlan) return;
    setApplyingPlan(true);
    setError(null);
    try {
      await onApplySmartCapture(plan);
      setPlan(null);
      setInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save parsed items.');
    } finally {
      setApplyingPlan(false);
    }
  };

  const placeholder =
    mode === 'quest'
      ? 'e.g. Review ECG notes 30m, or speak a full plan...'
      : mode === 'habit'
        ? 'e.g. 20 pushups every morning'
        : 'e.g. Pass USMLE Step 2 CK in 90 days';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Quick add"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#02050c]/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="relative z-10 w-full md:max-w-lg rounded-t-3xl md:rounded-2xl border-t md:border border-slate-800 bg-[#080d19] shadow-[0_-16px_48px_rgba(0,0,0,0.7)] max-h-[86dvh] flex flex-col overflow-hidden"
          >
            {/* Mobile drag handle */}
            <div className="pt-2.5 pb-1 md:hidden flex justify-center">
              <span className="w-10 h-1.5 rounded-full bg-slate-700" aria-hidden="true" />
            </div>

            {/* Header */}
            <div className="px-4 pt-2 pb-3 md:pt-4 flex items-center justify-between gap-3 border-b border-slate-800/80">
              <div
                role="tablist"
                aria-label="Item type"
                className="inline-flex items-center rounded-xl border border-slate-800 bg-[#050912] p-1 gap-1"
              >
                {(
                  [
                    { id: 'quest', label: 'Quest', icon: Plus },
                    { id: 'habit', label: 'Habit', icon: Repeat },
                    { id: 'goal', label: 'Goal', icon: Target },
                  ] as const
                ).map((item) => {
                  const active = mode === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setMode(item.id);
                        setPlan(null);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-sky-500/20 text-sky-100 border border-sky-400/40'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick add"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-3 overflow-y-auto">
              <form onSubmit={handleInstantAdd} className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      if (error) setError(null);
                    }}
                    maxLength={280}
                    placeholder={placeholder}
                    className="flex-1 min-h-[48px] rounded-xl border border-slate-700/90 bg-[#050912] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/80"
                  />

                  {voice.isSupported && (
                    <button
                      type="button"
                      onClick={voice.toggle}
                      disabled={voice.isTranscribing}
                      aria-label={voice.isListening ? 'Stop voice dictation' : 'Dictate with voice'}
                      title={voice.isListening ? 'Stop listening' : 'Speak to capture'}
                      className={`min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        voice.isListening
                          ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                          : voice.isTranscribing
                            ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                            : 'border-slate-700 bg-[#050912] text-slate-300 hover:border-sky-400/60 hover:text-sky-200'
                      }`}
                    >
                      {voice.isTranscribing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : voice.isListening ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                {voice.isListening && (
                  <p className="text-xs text-rose-300 flex items-center gap-2 px-1">
                    <span>Listening... tap the mic again when finished.</span>
                  </p>
                )}
                {voice.isTranscribing && (
                  <p className="text-xs text-sky-300 flex items-center gap-2 px-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Transcribing voice note...</span>
                  </p>
                )}

                {/* Date selector row for Quests */}
                {mode === 'quest' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetDate(todayKey);
                        setShowDatePicker(false);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        targetDate === todayKey
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                          : 'border-slate-800 bg-[#050912] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetDate(tomorrowKey);
                        setShowDatePicker(false);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        targetDate === tomorrowKey
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                          : 'border-slate-800 bg-[#050912] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDatePicker((prev) => !prev)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        targetDate !== todayKey && targetDate !== tomorrowKey
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                          : 'border-slate-800 bg-[#050912] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span className="tabular-nums">
                        {targetDate !== todayKey && targetDate !== tomorrowKey
                          ? targetDate
                          : 'Pick date'}
                      </span>
                    </button>
                    {showDatePicker && (
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => {
                          if (e.target.value) setTargetDate(e.target.value);
                        }}
                        className="min-h-[36px] rounded-lg border border-slate-700 bg-[#050912] px-2.5 text-xs text-slate-200 tabular-nums"
                      />
                    )}
                  </div>
                )}

                {/* Primary & AI Parse CTAs */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleSmartParse()}
                    disabled={!trimmed || parsing || submitting}
                    className="min-h-[46px] px-3.5 rounded-xl border border-violet-400/35 bg-violet-500/12 hover:bg-violet-500/20 disabled:opacity-45 text-violet-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {parsing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-violet-300" />
                    )}
                    <span>{parsing ? 'Parsing...' : 'AI Parse'}</span>
                  </button>

                  <button
                    type="submit"
                    disabled={!trimmed || submitting || parsing}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-45 text-slate-950 text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>
                      {mode === 'quest'
                        ? 'Add Quest'
                        : mode === 'habit'
                          ? 'Add Habit'
                          : 'Plan Goal'}
                    </span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Tip: Use <span className="text-violet-300 font-medium">AI Parse</span> for complex sentences like “24h call Friday, gym tomorrow morning, and read 20 pages daily”.
                </p>
              </form>

              {(error || voice.error) && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {error || voice.error}
                </div>
              )}

              {/* Smart Parse preview tray */}
              {plan && totalDraftCount > 0 && (
                <div className="rounded-xl border border-violet-500/30 bg-[#0b1122] p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-violet-200">
                        AI Preview ({totalDraftCount} {totalDraftCount === 1 ? 'item' : 'items'})
                      </p>
                      {plan.summary && (
                        <p className="text-[11px] text-slate-400 mt-0.5">{plan.summary}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPlan(null)}
                      className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {plan.quests.map((q, idx) => (
                      <div
                        key={`q-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#060a14] border border-slate-800/80 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-100 font-medium truncate">{q.title}</p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            Quest · {q.dateKey} · {q.difficulty}-Rank · ~{q.minutes}m
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((prev) =>
                              prev
                                ? { ...prev, quests: prev.quests.filter((_, i) => i !== idx) }
                                : null
                            )
                          }
                          aria-label="Remove quest"
                          className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {plan.habits.map((h, idx) => (
                      <div
                        key={`h-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#060a14] border border-emerald-500/25 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-100 font-medium truncate">{h.title}</p>
                          <p className="text-[11px] text-emerald-300/90">
                            Habit · {h.cadence} · {h.difficulty}-Rank
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((prev) =>
                              prev
                                ? { ...prev, habits: prev.habits.filter((_, i) => i !== idx) }
                                : null
                            )
                          }
                          aria-label="Remove habit"
                          className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {plan.shifts.map((s, idx) => (
                      <div
                        key={`s-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#060a14] border border-amber-500/25 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-100 font-medium truncate">
                            {s.label || s.shiftType}
                          </p>
                          <p className="text-[11px] text-amber-300/90 tabular-nums">
                            Shift · {s.dateKey}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((prev) =>
                              prev
                                ? { ...prev, shifts: prev.shifts.filter((_, i) => i !== idx) }
                                : null
                            )
                          }
                          aria-label="Remove shift"
                          className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {plan.goals.map((g, idx) => (
                      <div
                        key={`g-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#060a14] border border-sky-500/25 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-slate-100 font-medium truncate">{g.title}</p>
                          <p className="text-[11px] text-sky-300/90 tabular-nums">
                            Goal · {g.targetDays}d · {g.dailyMinutes}m/day
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((prev) =>
                              prev
                                ? { ...prev, goals: prev.goals.filter((_, i) => i !== idx) }
                                : null
                            )
                          }
                          aria-label="Remove goal"
                          className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {plan.partnerTasks.map((p, idx) => (
                      <div
                        key={`p-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#060a14] border border-violet-500/25 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-slate-100 font-medium truncate">{p.title}</p>
                            <p className="text-[11px] text-violet-300/90 tabular-nums">
                              Shared · {p.dateKey} · ~{p.minutes}m
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    partnerTasks: prev.partnerTasks.filter((_, i) => i !== idx),
                                  }
                                : null
                            )
                          }
                          aria-label="Remove shared task"
                          className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleApplyPlan()}
                    disabled={applyingPlan}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {applyingPlan ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>{applyingPlan ? 'Applying...' : `Apply ${totalDraftCount} Items`}</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
