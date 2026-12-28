import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Feather,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  AIQuotaSnapshot,
  CoachInsightItem,
  CoPilotProposedAction,
  requestCoPilot,
} from '../lib/aiClient';
import { useVoiceDictation } from '../lib/useVoiceDictation';

interface CoPilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: CoPilotProposedAction[];
  selectedIndices?: number[];
  appliedCount?: number | null;
  followUps?: string[];
}

export interface CoPilotLiveContext {
  activeTab: string;
  todayKey: string;
  todayShiftLabel: string;
  todayFreeMinutes: number;
  tasks: Array<{
    id: string;
    title: string;
    scheduledDate: string;
    difficulty: string;
    minutes?: number;
    completed: boolean;
    isHabit: boolean;
    goalTitle?: string;
    timeSlotLabel?: string;
  }>;
  habits: Array<{
    id: string;
    title: string;
    difficulty: string;
    scheduleLabel: string;
    shiftPolicy: string;
    timeOfDay?: string;
    paused: boolean;
    completed7d: number;
  }>;
  goals: Array<{
    id: string;
    title: string;
    category: string;
    progressPct: number;
    paused: boolean;
  }>;
  upcomingDays: Array<{
    dateKey: string;
    dayLabel: string;
    shiftLabel: string;
    freeMinutes: number;
    existingTaskCount: number;
  }>;
  hasPartner: boolean;
  partnerName?: string;
}

interface AICoPilotDrawerProps {
  open: boolean;
  onClose: () => void;
  context: CoPilotLiveContext;
  uid?: string | null;
  initialMode?: 'chat' | 'coach';
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onExecuteActions: (actions: CoPilotProposedAction[]) => Promise<number>;
  onTriggerDailyPlan: () => void;
  onTriggerAutoSchedule: () => void;
  onTriggerLightenDay: () => void;
  coachInsights: CoachInsightItem[];
  coachLoading: boolean;
  onRefreshCoachInsights: () => Promise<void>;
  onApplyCoachInsight: (insight: CoachInsightItem) => Promise<void>;
  appliedInsightIds: string[];
  onQuotaUpdated?: (quota: AIQuotaSnapshot) => void;
}

const ACTION_TYPE_LABELS: Record<CoPilotProposedAction['type'], string> = {
  create_task: 'New Quest',
  move_task: 'Move Quest',
  shrink_task: 'Lighten Quest',
  split_task: 'Split Quest',
  delete_task: 'Remove Quest',
  create_habit: 'New Habit',
  update_habit: 'Adjust Habit',
  paint_shift: 'Update Shift',
  create_goal: 'New Goal',
  create_partner_task: 'Shared Quest',
};

export const AICoPilotDrawer: React.FC<AICoPilotDrawerProps> = ({
  open,
  onClose,
  context,
  uid,
  initialMode = 'chat',
  initialPrompt,
  onConsumeInitialPrompt,
  onExecuteActions,
  onTriggerDailyPlan,
  onTriggerAutoSchedule,
  onTriggerLightenDay,
  coachInsights,
  coachLoading,
  onRefreshCoachInsights,
  onApplyCoachInsight,
  appliedInsightIds,
  onQuotaUpdated,
}) => {
  const [drawerTab, setDrawerTab] = useState<'chat' | 'coach'>(initialMode);
  const [messages, setMessages] = useState<CoPilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [applyingMsgId, setApplyingMsgId] = useState<string | null>(null);
  const [applyingInsightId, setApplyingInsightId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
    setDrawerTab(initialMode);
    if (initialMode === 'coach' && coachInsights.length === 0 && !coachLoading) {
      void onRefreshCoachInsights();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode]);

  useEffect(() => {
    if (!open || !initialPrompt) return;
    setDrawerTab('chat');
    const promptToRun = initialPrompt;
    onConsumeInitialPrompt?.();
    void handleSendMessage(promptToRun);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, drawerTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    setError(null);
    setInput('');
    const userMsg: CoPilotMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg].slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await requestCoPilot({
        message: text,
        history: nextHistory.slice(0, -1),
        activeTab: context.activeTab,
        todayKey: context.todayKey,
        todayShiftLabel: context.todayShiftLabel,
        todayFreeMinutes: context.todayFreeMinutes,
        tasks: context.tasks,
        habits: context.habits,
        goals: context.goals,
        upcomingDays: context.upcomingDays,
        hasPartner: context.hasPartner,
        partnerName: context.partnerName,
        uid,
      });

      onQuotaUpdated?.({
        quotaUsed: res.quotaUsed,
        quotaRemaining: res.quotaRemaining,
        dailyLimit: res.dailyLimit,
      });

      const assistantMsg: CoPilotMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.data.reply,
        actions: res.data.actions,
        selectedIndices: res.data.actions.map((_, idx) => idx),
        appliedCount: null,
        followUps: res.data.followUpSuggestions,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Co-Pilot could not reply right now.');
    } finally {
      setSending(false);
    }
  };

  const toggleActionIndex = (msgId: string, idx: number) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || m.appliedCount !== null) return m;
        const current = m.selectedIndices ?? [];
        const next = current.includes(idx)
          ? current.filter((i) => i !== idx)
          : [...current, idx].sort((a, b) => a - b);
        return { ...m, selectedIndices: next };
      })
    );
  };

  const handleApplyMessageActions = async (msg: CoPilotMessage) => {
    if (!msg.actions || msg.actions.length === 0 || applyingMsgId) return;
    const selected = (msg.selectedIndices ?? [])
      .map((i) => msg.actions?.[i])
      .filter((a): a is CoPilotProposedAction => Boolean(a));
    if (selected.length === 0) return;

    setApplyingMsgId(msg.id);
    setError(null);
    try {
      const applied = await onExecuteActions(selected);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, appliedCount: applied } : m))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply selected actions.');
    } finally {
      setApplyingMsgId(null);
    }
  };

  const handleApplyCoachFix = async (insight: CoachInsightItem) => {
    if (applyingInsightId) return;
    setApplyingInsightId(insight.id);
    setError(null);
    try {
      await onApplyCoachInsight(insight);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply coaching fix.');
    } finally {
      setApplyingInsightId(null);
    }
  };

  const pendingTodayCount = context.tasks.filter(
    (t) => !t.completed && t.scheduledDate <= context.todayKey
  ).length;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="AI Co-Pilot"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#02050c]/75 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 32 }}
            transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            className="relative z-10 w-full h-[85dvh] md:h-full md:w-[440px] rounded-t-3xl md:rounded-none border-t md:border-t-0 md:border-l border-slate-800 bg-[#070c17] shadow-[-16px_0_48px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden"
          >
            {/* Mobile drag handle */}
            <div className="pt-2.5 pb-1 md:hidden flex justify-center shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-slate-700" aria-hidden="true" />
            </div>

            {/* Header */}
            <div className="px-4 pt-2 pb-3 md:pt-4 border-b border-slate-800/85 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-sky-300" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-100 leading-tight truncate">
                    AI Co-Pilot
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate tabular-nums">
                    {context.todayShiftLabel} · {Math.round(context.todayFreeMinutes / 60 * 10) / 10}h free · {pendingTodayCount} pending
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="inline-flex rounded-xl border border-slate-800 bg-[#050912] p-0.5">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('chat')}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      drawerTab === 'chat'
                        ? 'bg-sky-500/20 text-sky-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerTab('coach');
                      if (coachInsights.length === 0 && !coachLoading) {
                        void onRefreshCoachInsights();
                      }
                    }}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      drawerTab === 'coach'
                        ? 'bg-violet-500/20 text-violet-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>Coach</span>
                    {coachInsights.length > 0 && (
                      <span className="font-mono text-[10px] tabular-nums text-violet-300">
                        {coachInsights.length}
                      </span>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close AI Co-Pilot"
                  className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {drawerTab === 'chat' ? (
              <>
                {/* Scrollable chat feed */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                  {messages.length === 0 ? (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-slate-800/90 bg-[#0b1222] p-4 space-y-2">
                        <p className="text-sm font-medium text-slate-100">
                          Ready to organize your day and schedule.
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Ask me to add quests, move tasks off call days, adjust tough habits, paint shifts, or split heavy study blocks. I always preview edits before applying them.
                        </p>
                      </div>

                      {/* Quick 1-tap workflows */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onTriggerDailyPlan();
                          }}
                          className="min-h-[48px] rounded-xl border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/18 px-3 py-2.5 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                            <CalendarClock className="w-3.5 h-3.5" />
                            <span>Plan Today</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Time-block around shift
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onTriggerLightenDay();
                          }}
                          className="min-h-[48px] rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/18 px-3 py-2.5 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                            <Feather className="w-3.5 h-3.5" />
                            <span>Lighten Day</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Tired or post-call triage
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onTriggerAutoSchedule();
                          }}
                          className="min-h-[48px] rounded-xl border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/18 px-3 py-2.5 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Auto-Schedule</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Optimize next 14 days
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDrawerTab('coach');
                            void onRefreshCoachInsights();
                          }}
                          className="min-h-[48px] rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/18 px-3 py-2.5 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Habit Coach</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            14-day pattern fixes
                          </p>
                        </button>
                      </div>

                      {/* Conversational starter prompts */}
                      <div className="space-y-2">
                        <p className="text-[11px] font-medium text-slate-400 px-0.5">
                          Or ask directly
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {[
                            'Move my heaviest task today to my next free day',
                            'I am exhausted today, keep only essentials',
                            'Check my overdue quests and reschedule them cleanly',
                            'Add a 20m walk habit on weekdays',
                          ].map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => void handleSendMessage(prompt)}
                              className="rounded-xl border border-slate-800 bg-[#0b1120] hover:border-sky-400/40 hover:text-slate-100 px-3 py-2 text-xs text-slate-300 text-left transition-colors cursor-pointer"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col gap-2 ${
                          msg.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                            msg.role === 'user'
                              ? 'bg-sky-500/20 border border-sky-400/35 text-sky-50'
                              : 'bg-[#0c1324] border border-slate-800 text-slate-100'
                          }`}
                        >
                          {msg.text}
                        </div>

                        {/* Interactive Proposed Actions Card */}
                        {msg.role === 'assistant' && msg.actions && msg.actions.length > 0 && (
                          <div className="w-full rounded-2xl border border-sky-500/30 bg-[#091020] p-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-sky-200">
                                Proposed changes ({msg.actions.length})
                              </span>
                              {msg.appliedCount !== null && msg.appliedCount !== undefined && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Applied {msg.appliedCount}
                                </span>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              {msg.actions.map((act, idx) => {
                                const checked = (msg.selectedIndices ?? []).includes(idx);
                                const locked = msg.appliedCount !== null && msg.appliedCount !== undefined;
                                return (
                                  <label
                                    key={`${msg.id}-act-${idx}`}
                                    className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                      locked
                                        ? 'border-slate-800/60 bg-[#060a14]/60 opacity-75'
                                        : checked
                                          ? 'border-sky-400/35 bg-sky-500/8 cursor-pointer'
                                          : 'border-slate-800 bg-[#060a14] opacity-60 cursor-pointer'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={locked}
                                      onChange={() => toggleActionIndex(msg.id, idx)}
                                      className="mt-0.5 h-4 w-4 rounded accent-sky-400 shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-medium text-slate-100">
                                          {act.label}
                                        </span>
                                        <span className="text-[10px] font-mono text-sky-300/90 shrink-0">
                                          {ACTION_TYPE_LABELS[act.type]}
                                        </span>
                                      </div>
                                      {(act.reason || act.dateKey) && (
                                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                                          {[act.dateKey, act.timeSlotLabel, act.reason]
                                            .filter(Boolean)
                                            .join(' · ')}
                                        </p>
                                      )}
                                    </div>
                                  </label>
                                );
                              })}
                            </div>

                            {msg.appliedCount === null || msg.appliedCount === undefined ? (
                              <button
                                type="button"
                                onClick={() => void handleApplyMessageActions(msg)}
                                disabled={
                                  applyingMsgId === msg.id ||
                                  (msg.selectedIndices?.length ?? 0) === 0
                                }
                                className="w-full min-h-[42px] rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-45 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                {applyingMsgId === msg.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Check className="w-4 h-4" />
                                )}
                                <span>
                                  {applyingMsgId === msg.id
                                    ? 'Applying...'
                                    : `Apply ${msg.selectedIndices?.length ?? 0} Selected`}
                                </span>
                              </button>
                            ) : null}
                          </div>
                        )}

                        {/* Follow-up suggestions */}
                        {msg.role === 'assistant' &&
                          msg.followUps &&
                          msg.followUps.length > 0 &&
                          msg.id === messages[messages.length - 1]?.id && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {msg.followUps.map((sug) => (
                                <button
                                  key={sug}
                                  type="button"
                                  onClick={() => void handleSendMessage(sug)}
                                  className="rounded-lg border border-slate-800 bg-[#0b1222] hover:border-sky-400/40 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-sky-100 transition-colors cursor-pointer"
                                >
                                  {sug}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    ))
                  )}

                  {sending && (
                    <div className="flex items-center gap-2 text-xs text-sky-300 px-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Thinking with your schedule &amp; goals...</span>
                    </div>
                  )}

                  {(error || voice.error) && (
                    <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                      {error || voice.error}
                    </div>
                  )}
                </div>

                {/* Bottom composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendMessage();
                  }}
                  className="p-3 border-t border-slate-800/85 bg-[#060a14] shrink-0 space-y-2"
                >
                  {voice.isListening && (
                    <p className="text-[11px] text-rose-300 px-1">
                      Listening... tap the mic to finish.
                    </p>
                  )}
                  {voice.isTranscribing && (
                    <p className="text-[11px] text-sky-300 px-1 inline-flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Transcribing voice...
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    {voice.isSupported && (
                      <button
                        type="button"
                        onClick={voice.toggle}
                        disabled={voice.isTranscribing || sending}
                        aria-label={voice.isListening ? 'Stop voice input' : 'Speak to Co-Pilot'}
                        className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          voice.isListening
                            ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                            : 'border-slate-700 bg-[#0a1020] text-slate-300 hover:border-sky-400/60 hover:text-sky-200'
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

                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      maxLength={500}
                      placeholder="Ask Co-Pilot to plan, move, or add anything..."
                      className="flex-1 min-h-[44px] rounded-xl border border-slate-700/90 bg-[#0a1020] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/80"
                    />

                    <button
                      type="submit"
                      disabled={!input.trim() || sending}
                      aria-label="Send message"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-slate-950 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </>
            ) : (
              /* Proactive Coach tab */
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Proactive Habit &amp; Load Coach
                    </h3>
                    <p className="text-xs text-slate-400">
                      Analyzes your last 14 days, missed habits, and upcoming shifts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRefreshCoachInsights()}
                    disabled={coachLoading}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-700 bg-[#0b1222] hover:border-violet-400/50 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${coachLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                {coachLoading ? (
                  <div className="space-y-3">
                    {[1, 2].map((n) => (
                      <div
                        key={n}
                        className="rounded-2xl border border-slate-800 bg-[#0b1222] p-4 space-y-2 animate-pulse"
                      >
                        <div className="h-4 w-1/2 rounded bg-slate-800" />
                        <div className="h-3 w-full rounded bg-slate-800/80" />
                        <div className="h-3 w-3/4 rounded bg-slate-800/80" />
                      </div>
                    ))}
                  </div>
                ) : coachInsights.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#0b1222] p-6 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-200">
                      Everything looks balanced right now.
                    </p>
                    <p className="text-xs text-slate-400">
                      No urgent habit friction or overdue bottlenecks detected. Tap Refresh anytime for a fresh check.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {coachInsights.map((insight) => {
                      const applied = appliedInsightIds.includes(insight.id);
                      const applying = applyingInsightId === insight.id;
                      return (
                        <div
                          key={insight.id}
                          className="rounded-2xl border border-slate-800 bg-[#0b1222] p-4 space-y-2.5"
                        >
                          <h4 className="text-sm font-semibold text-slate-100">
                            {insight.title}
                          </h4>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {insight.observation}
                          </p>
                          <p className="text-xs text-violet-200/95 leading-relaxed">
                            {insight.recommendation}
                          </p>

                          {insight.fixAction && (
                            <div className="pt-1">
                              {applied ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                                  <CheckCircle2 className="w-4 h-4" />
                                  Fix applied
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleApplyCoachFix(insight)}
                                  disabled={Boolean(applyingInsightId)}
                                  className="min-h-[40px] px-3.5 rounded-xl bg-violet-400 hover:bg-violet-300 disabled:opacity-50 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  {applying ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  )}
                                  <span>{insight.fixAction.label || 'Apply Fix'}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
