import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Dumbbell,
  Flame,
  Loader2,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { PENALTY_DIMENSION_TASKS, PenaltyState } from '../lib/systemEngine';
import { LivePenaltyTaskPayload } from '../lib/partnerStore';
import { BriefingResultPayload, PenaltyTaskResultPayload } from '../lib/aiClient';
import { AnimatedModalShell, IconActionButton } from './MotionPrimitives';

type DimensionOptionTab = 'system' | 'fixed' | 'partner';

interface PenaltyModalProps {
  open: boolean;
  penalty: PenaltyState | null;
  currentXp: number;
  partnerTaskBank: string[];
  partnerName?: string | null;
  livePartnerTask?: LivePenaltyTaskPayload | null;
  isPartnerCuratedBank?: boolean;
  dimensionSecondsLeft: number;
  aiBusy: boolean;
  aiQuotaReached: boolean;
  onRequestPenaltyDirective: () => Promise<BriefingResultPayload>;
  onGenerateSystemTask: () => Promise<PenaltyTaskResultPayload>;
  onDrawPartnerTask: () => Promise<string | null>;
  onClose: () => void;
  onChooseDeductXp: () => Promise<void>;
  onChoosePenaltyDimension: () => Promise<void>;
  onCompleteDimensionTask: (taskTitle: string) => Promise<void>;
  onAbandonDimension: () => Promise<void>;
}

const TASK_ICONS = {
  pushups_50: Dumbbell,
  phone_off_read_20: BookOpen,
} as const;

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PenaltyModal: React.FC<PenaltyModalProps> = ({
  open,
  penalty,
  currentXp,
  partnerTaskBank,
  partnerName = null,
  livePartnerTask = null,
  isPartnerCuratedBank = false,
  dimensionSecondsLeft,
  aiBusy,
  aiQuotaReached,
  onRequestPenaltyDirective,
  onGenerateSystemTask,
  onDrawPartnerTask,
  onClose,
  onChooseDeductXp,
  onChoosePenaltyDimension,
  onCompleteDimensionTask,
  onAbandonDimension,
}) => {
  const [directive, setDirective] = useState<string | null>(null);
  const [directiveError, setDirectiveError] = useState<string | null>(null);
  const [loadingDirective, setLoadingDirective] = useState(false);

  const [selectedOption, setSelectedOption] = useState<DimensionOptionTab>('fixed');
  const [systemTaskError, setSystemTaskError] = useState<string | null>(null);
  const [loadingSystemTask, setLoadingSystemTask] = useState(false);
  const [customPartnerTask, setCustomPartnerTask] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (livePartnerTask) {
      setSelectedOption('partner');
    } else if (penalty?.dimensionSystemTask) {
      setSelectedOption('system');
    } else if (penalty?.dimensionPartnerTask) {
      setSelectedOption('partner');
    }
  }, [open, livePartnerTask, penalty?.dimensionSystemTask, penalty?.dimensionPartnerTask]);

  const isChoiceMode = penalty?.mode === 'choice';
  const isDimensionMode = penalty?.mode === 'dimension';
  const xpAtStake = penalty?.pendingPenaltyXp ?? penalty?.xpDeducted ?? 150;
  const actualDeduction = Math.min(currentXp, xpAtStake);
  const systemTask = penalty?.dimensionSystemTask ?? null;
  const drawnPartnerTask = penalty?.dimensionPartnerTask ?? null;
  const missedRanksLabel =
    penalty?.missedRanks && penalty.missedRanks.length > 0
      ? penalty.missedRanks.join(', ')
      : 'Mixed Ranks';
  const timerUrgent = dimensionSecondsLeft <= 300;

  const handleGetDirective = async () => {
    if (aiQuotaReached) {
      setDirectiveError('[SYSTEM] Daily AI quota reached.');
      return;
    }
    setDirectiveError(null);
    setLoadingDirective(true);
    try {
      const res = await onRequestPenaltyDirective();
      setDirective(res.message);
    } catch (err) {
      setDirectiveError(err instanceof Error ? err.message : '[SYSTEM] Unable to load directive.');
    } finally {
      setLoadingDirective(false);
    }
  };

  const handleGenerateSystemOption = async () => {
    if (aiQuotaReached) {
      setSystemTaskError('[SYSTEM] Daily AI quota reached.');
      return;
    }
    setSystemTaskError(null);
    setLoadingSystemTask(true);
    try {
      await onGenerateSystemTask();
    } catch (err) {
      setSystemTaskError(
        err instanceof Error ? err.message : '[SYSTEM] Unable to generate Penalty Dimension task.'
      );
    } finally {
      setLoadingSystemTask(false);
    }
  };

  const handleSelectPartnerTab = async () => {
    setSelectedOption('partner');
    if (partnerTaskBank.length > 0 && !drawnPartnerTask) {
      await onDrawPartnerTask();
    }
  };

  const handleCompleteWithGuard = async (taskTitle: string) => {
    if (submittingAction) return;
    setSubmittingAction(true);
    try {
      await onCompleteDimensionTask(taskTitle);
      setCustomPartnerTask('');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleAbandonWithGuard = async () => {
    if (submittingAction) return;
    setSubmittingAction(true);
    try {
      await onAbandonDimension();
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <AnimatedModalShell
      open={open && Boolean(penalty)}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      ariaLabel="System Penalty Judgment"
    >
      {penalty && (
      <div className="w-full max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl md:rounded-2xl border border-rose-500/50 bg-[#090B16] shadow-[0_0_40px_-10px_rgba(244,63,94,0.5)] p-5 sm:p-6 pb-safe-sheet space-y-5">
        <div className="md:hidden w-10 h-1 rounded-full bg-rose-400/30 mx-auto -mt-1.5 mb-1" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-rose-400">
                System Penalty Judgment
              </p>
              <h2 className="text-xl font-bold text-slate-100 mt-0.5">
                {isDimensionMode
                  ? 'Penalty Dimension: 30-Minute Survival Trial'
                  : '3 Missed Quests Threshold Reached'}
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {isDimensionMode
                  ? 'All 3 paths share one 30-minute timer. Complete any option to clear your penalty; failing or abandoning deducts the XP.'
                  : `You have missed ${penalty.missedTasksCount} pending quests. Choose how to resolve your penalty.`}
              </p>
            </div>
          </div>

          <IconActionButton
            kick="spin"
            onClick={onClose}
            aria-label="Close penalty modal"
            className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 shrink-0"
          >
            <X className="w-5 h-5" />
          </IconActionButton>
        </div>

        <div className="rounded-xl border border-rose-500/30 bg-slate-950/70 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-mono text-rose-300">System Directive</span>
            <button
              type="button"
              disabled={loadingDirective || aiBusy || aiQuotaReached}
              onClick={handleGetDirective}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg border border-rose-400/40 bg-rose-500/15 text-rose-200 text-xs font-semibold hover:bg-rose-500/25 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loadingDirective ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Read Judgment</span>
                </>
              )}
            </button>
          </div>
          {directive && <p className="text-xs font-mono text-slate-200 leading-relaxed">{directive}</p>}
          {directiveError && <p className="text-xs font-mono text-rose-300">{directiveError}</p>}
          {aiQuotaReached && !directiveError && (
            <p className="text-xs font-mono text-amber-200">[SYSTEM] Daily AI quota reached.</p>
          )}
        </div>

        {isChoiceMode && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={onChooseDeductXp}
              className="rounded-2xl border border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/55 hover:border-rose-400/70 p-5 text-left space-y-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-semibold text-rose-300">
                  OPTION 1
                </span>
                <span className="font-mono text-sm font-bold text-rose-400 tabular-nums">
                  -{actualDeduction} XP
                </span>
              </div>
              <h3 className="text-base font-semibold text-slate-100 group-hover:text-rose-200 transition-colors">
                Deduct from XP
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Immediately pay the penalty from your accumulated XP ({actualDeduction} XP deducted) and clear the warning immediately.
              </p>
            </button>

            <button
              type="button"
              onClick={onChoosePenaltyDimension}
              className="rounded-2xl border border-purple-500/45 bg-purple-950/30 hover:bg-purple-950/55 hover:border-purple-400/75 p-5 text-left space-y-3 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-semibold text-purple-300">
                  OPTION 2
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sky-300">
                  <Flame className="w-3.5 h-3.5 text-purple-400" />
                  30m Trial · 0 XP Lost
                </span>
              </div>
              <h3 className="text-base font-semibold text-slate-100 group-hover:text-purple-200 transition-colors">
                Enter Penalty Dimension
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Start a 30-minute survival timer and clear a System Task, Fixed Task, or Partner Task to keep your XP.
              </p>
            </button>
          </div>
        )}

        {isDimensionMode && (
          <div className="space-y-4">
            {/* Shared 30-Minute Countdown & Abandon Bar */}
            <div
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                timerUrgent
                  ? 'border-rose-500/60 bg-rose-950/40'
                  : 'border-amber-500/40 bg-amber-950/25'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    timerUrgent
                      ? 'border-rose-400/50 bg-rose-500/15 text-rose-300'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                  }`}
                >
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
                    Shared Penalty Timer
                  </p>
                  <p
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      timerUrgent ? 'text-rose-300' : 'text-amber-200'
                    }`}
                  >
                    {formatCountdown(dimensionSecondsLeft)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-mono text-rose-300 tabular-nums">
                  Fail / Abandon: -{actualDeduction} XP
                </span>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => void handleAbandonWithGuard()}
                  className="min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-xl border border-rose-500/50 bg-rose-950/60 text-rose-200 text-xs font-semibold hover:bg-rose-600 hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                >
                  Abandon (-{actualDeduction} XP)
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/25 bg-slate-950/60 px-4 py-2.5 flex items-center gap-2 text-xs text-amber-200/90">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Quest XP gains are halved (50%) until you finish 1 option before the 30-minute timer expires.
              </span>
            </div>

            {/* 3 Option Selector Tabs */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setSelectedOption('system')}
                className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                  selectedOption === 'system'
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-200 shadow-[0_0_16px_-6px_rgba(56,189,248,0.5)]'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="truncate">1. System</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedOption('fixed')}
                className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                  selectedOption === 'fixed'
                    ? 'border-purple-400/70 bg-purple-500/20 text-purple-200 shadow-[0_0_16px_-6px_rgba(168,85,247,0.5)]'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="truncate">2. Fixed</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSelectPartnerTab()}
                className={`relative min-h-[44px] px-2 sm:px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                  selectedOption === 'partner'
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_-6px_rgba(52,211,153,0.45)]'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="truncate">3. Partner</span>
                {livePartnerTask && (
                  <span
                    className="w-2 h-2 rounded-full bg-rose-400 animate-pulse shrink-0"
                    aria-label="Live partner task waiting"
                  />
                )}
              </button>
            </div>

            {/* Option 1: AI System Task */}
            {selectedOption === 'system' && (
              <div className="rounded-2xl border border-sky-500/35 bg-slate-950/75 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                      System-Assigned Survival Task
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Physical or focus-based task scaled to missed ranks ({missedRanksLabel}), max 30 minutes.
                    </p>
                  </div>
                  {!systemTask && (
                    <button
                      type="button"
                      disabled={loadingSystemTask || aiBusy || aiQuotaReached}
                      onClick={() => void handleGenerateSystemOption()}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl system-btn-primary text-xs font-semibold disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {loadingSystemTask ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Assigning...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Generate System Task</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {systemTaskError && (
                  <p className="text-xs font-mono text-rose-300">{systemTaskError}</p>
                )}

                {systemTask ? (
                  <div className="rounded-xl border border-sky-400/30 bg-sky-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-sky-300">
                        {systemTask.minutes} Minutes · Physical / Focus Trial
                      </span>
                      <p className="text-sm sm:text-base font-semibold text-slate-100">
                        {systemTask.task}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={submittingAction}
                      onClick={() => void handleCompleteWithGuard(systemTask.task)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl system-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Complete Task</span>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-400">
                    Tap &quot;Generate System Task&quot; to receive a safe physical or focus challenge calibrated to your missed quest ranks.
                  </div>
                )}
              </div>
            )}

            {/* Option 2: Fixed Tasks */}
            {selectedOption === 'fixed' && (
              <div className="space-y-3">
                {PENALTY_DIMENSION_TASKS.map((task) => {
                  const Icon = TASK_ICONS[task.id];
                  return (
                    <div
                      key={task.id}
                      className="rounded-2xl border border-purple-500/30 bg-slate-950/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5 text-purple-300" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                            {task.title}
                          </h3>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {task.detail}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={submittingAction}
                        onClick={() => void handleCompleteWithGuard(task.title)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl system-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Complete Task</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Option 3: Partner Task (No AI call) */}
            {selectedOption === 'partner' && (
              <div className="rounded-2xl border border-emerald-500/35 bg-slate-950/75 p-5 space-y-4">
                {livePartnerTask && (
                  <div className="rounded-xl border border-rose-400/45 bg-rose-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-rose-300">
                        Live Task from {partnerName ?? 'Partner'}
                      </span>
                      <p className="text-sm sm:text-base font-semibold text-slate-50 break-words">
                        {livePartnerTask.task}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submittingAction}
                      onClick={() => void handleCompleteWithGuard(livePartnerTask.task)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Partner Verified</span>
                    </button>
                  </div>
                )}

                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                    Partner-Assigned Task (No AI)
                  </h3>
                  <p className="text-xs text-slate-400">
                    {partnerTaskBank.length > 0
                      ? isPartnerCuratedBank && partnerName
                        ? `Drawn from the Penalty Task Bank curated by ${partnerName} (${partnerTaskBank.length} saved).`
                        : `Drawn randomly from your Profile Partner Task Bank (${partnerTaskBank.length} saved).`
                      : partnerName
                        ? `${partnerName} hasn't added tasks to your Partner Penalty Bank yet. Enter the task they assigned below.`
                        : 'Your Partner Task Bank is empty. Enter the task assigned by your partner below.'}
                  </p>
                </div>

                {partnerTaskBank.length > 0 ? (
                  drawnPartnerTask ? (
                    <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                          Drawn From Bank
                        </span>
                        <p className="text-sm sm:text-base font-semibold text-slate-100 break-words">
                          {drawnPartnerTask}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={submittingAction}
                        onClick={() => void handleCompleteWithGuard(drawnPartnerTask)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Partner Verified</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onDrawPartnerTask()}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-emerald-200 text-xs font-semibold hover:bg-emerald-500/25 cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      <span>Draw Random Partner Task</span>
                    </button>
                  )
                ) : (
                  <div className="space-y-3">
                    <div className="relative">
                      <input
                        type="text"
                        maxLength={100}
                        value={customPartnerTask}
                        onChange={(e) => setCustomPartnerTask(e.target.value)}
                        placeholder="Type the task your partner assigned..."
                        className="w-full min-h-[44px] rounded-xl border border-emerald-500/30 bg-slate-900/80 px-3.5 py-2 pr-14 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 tabular-nums">
                        {customPartnerTask.length}/100
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        You can pre-save tasks in Profile → Partner Task Bank.
                      </span>
                      <button
                        type="button"
                        disabled={!customPartnerTask.trim() || submittingAction}
                        onClick={() => void handleCompleteWithGuard(customPartnerTask.trim())}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Partner Verified</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </AnimatedModalShell>
  );
};
