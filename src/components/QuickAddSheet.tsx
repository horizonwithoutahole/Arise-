import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarDays,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Repeat,
  Target,
  X,
} from 'lucide-react';
import { AIQuotaSnapshot, SmartCapturePayload } from '../lib/aiClient';
import { addDaysToDateKey } from '../lib/goalRescheduleUtils';
import { useVoiceDictation } from '../lib/useVoiceDictation';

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
  onQuickAddHabit?: (title: string) => Promise<void>;
  onQuickAddGoal?: (title: string) => Promise<void>;
  onApplySmartCapture?: (plan: SmartCapturePayload) => Promise<void>;
  onQuotaUpdated?: (quota: AIQuotaSnapshot) => void;
  onOpenGoalPlanner?: () => void;
  onOpenHabitsTab?: () => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  onClose,
  todayKey,
  selectedDate,
  uid,
  onQuickAddQuest,
  onOpenGoalPlanner,
  onOpenHabitsTab,
}) => {
  const [input, setInput] = useState('');
  const [targetDate, setTargetDate] = useState(selectedDate || todayKey);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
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

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onQuickAddQuest(trimmed, targetDate || todayKey);
      setInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add quest.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Add Quest"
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
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="relative z-10 w-full md:max-w-md rounded-t-3xl md:rounded-2xl border-t md:border border-slate-800 bg-[#080d19] shadow-[0_-16px_48px_rgba(0,0,0,0.7)] overflow-hidden"
          >
            {/* Mobile grab bar */}
            <div className="pt-2.5 pb-1 md:hidden flex justify-center">
              <span className="w-10 h-1.5 rounded-full bg-slate-700" aria-hidden="true" />
            </div>

            {/* Header */}
            <div className="px-5 pt-3 pb-3 flex items-center justify-between gap-2 border-b border-slate-800/80">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Quick Add Quest
                </h2>
                <p className="text-xs text-slate-400">
                  Add a single daily quest by typing or voice.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Quick Add"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={(e) => void handleSubmit(e)} className="px-5 py-4 space-y-4">
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={160}
                  placeholder="e.g. Review 40 UWorld questions"
                  className="system-input flex-1 min-h-[46px] px-3.5"
                />
                {voice.isSupported && (
                  <button
                    type="button"
                    onClick={() => void voice.toggle()}
                    disabled={voice.isTranscribing}
                    aria-label={voice.isListening ? 'Stop dictation' : 'Voice dictation'}
                    title={voice.isListening ? 'Stop recording' : 'Dictate quest'}
                    className={`min-w-[46px] min-h-[46px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      voice.isListening
                        ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                        : 'border-slate-700 bg-[#050912] text-slate-300 hover:border-sky-400/60 hover:text-sky-200'
                    }`}
                  >
                    {voice.isTranscribing ? (
                      <Loader2 className="w-4 h-4 animate-spin text-sky-300" />
                    ) : voice.isListening ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>

              {(voice.error || error) && (
                <p className="text-xs text-rose-300">{voice.error || error}</p>
              )}

              {/* Date selector chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTargetDate(todayKey);
                    setShowDatePicker(false);
                  }}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    targetDate === todayKey && !showDatePicker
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
                  className={`min-h-[34px] px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    targetDate === tomorrowKey && !showDatePicker
                      ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                      : 'border-slate-800 bg-[#050912] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Tomorrow
                </button>
                <button
                  type="button"
                  onClick={() => setShowDatePicker((v) => !v)}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    showDatePicker || (targetDate !== todayKey && targetDate !== tomorrowKey)
                      ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                      : 'border-slate-800 bg-[#050912] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>
                    {targetDate !== todayKey && targetDate !== tomorrowKey
                      ? targetDate
                      : 'Pick date'}
                  </span>
                </button>
                {showDatePicker && (
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value || todayKey)}
                    className="system-input min-h-[34px] px-2.5 text-xs tabular-nums"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={!trimmed || submitting}
                className="btn-primary w-full min-h-[44px] px-5 text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>{submitting ? 'Adding...' : 'Add Quest'}</span>
              </button>

              {/* Direct links to real Goal Planner & Adaptive Habit Builder */}
              {(onOpenGoalPlanner || onOpenHabitsTab) && (
                <div className="pt-3 border-t border-slate-800/75 flex items-center justify-between gap-2 text-xs">
                  {onOpenGoalPlanner && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenGoalPlanner();
                      }}
                      className="inline-flex items-center gap-1.5 text-slate-300 hover:text-sky-200 transition-colors cursor-pointer py-1"
                    >
                      <Target className="w-3.5 h-3.5 text-sky-400" />
                      <span>Plan a Goal</span>
                      <ArrowRight className="w-3 h-3 opacity-60" />
                    </button>
                  )}
                  {onOpenHabitsTab && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenHabitsTab();
                      }}
                      className="inline-flex items-center gap-1.5 text-slate-300 hover:text-emerald-200 transition-colors cursor-pointer py-1"
                    >
                      <Repeat className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Build a Habit</span>
                      <ArrowRight className="w-3 h-3 opacity-60" />
                    </button>
                  )}
                </div>
              )}
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
