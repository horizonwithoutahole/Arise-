import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Pin,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  DEFAULT_ROTA_SETTINGS,
  getShiftAccentStyles,
  RebalanceProposalSummary,
  resolveShiftDef,
  RotaSettings,
} from '../lib/shiftRotaEngine';
import { formatShortDateLabel } from '../lib/goalRescheduleUtils';
import { AnimatedModalShell, IconActionButton, TactileButton } from './MotionPrimitives';

interface RebalanceProposalModalProps {
  open: boolean;
  proposal: RebalanceProposalSummary | null;
  todayKey: string;
  rotaSettings?: RotaSettings;
  onClose: () => void;
  onApply: (proposal: RebalanceProposalSummary) => Promise<void>;
}

export const RebalanceProposalModal: React.FC<RebalanceProposalModalProps> = ({
  open,
  proposal,
  todayKey,
  rotaSettings,
  onClose,
  onApply,
}) => {
  const [applying, setApplying] = useState(false);

  const handleApply = async () => {
    if (!proposal) return;
    setApplying(true);
    try {
      await onApply(proposal);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <AnimatedModalShell
      open={open && Boolean(proposal)}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      zIndexClass="z-[60]"
      ariaLabel="Proposed Schedule Changes"
    >
      {proposal && (
        <div className="w-full max-h-[90dvh] overflow-y-auto overscroll-contain system-panel-active rounded-t-3xl md:rounded-2xl p-5 sm:p-6 pb-safe-sheet space-y-4">
          <div
            className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-1.5 mb-1"
            aria-hidden="true"
          />

          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-sky-400" />
                <span>Proposed Schedule Changes</span>
              </h2>
              <p className="text-xs text-slate-400">{proposal.triggerReason}</p>
            </div>
            <IconActionButton
              kick="spin"
              onClick={onClose}
              aria-label="Close rebalance proposal"
              className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/60"
            >
              <X className="w-5 h-5" />
            </IconActionButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-3.5 py-2.5 flex items-center gap-2 text-emerald-200">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono">
                <span className="inline-flex items-center gap-1">
                  <Pin className="w-3 h-3" /> {proposal.preservedPinnedCount} pinned kept
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {proposal.preservedCompletedCount} done kept
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 px-3.5 py-2.5 font-mono tabular-nums text-sky-200 flex items-center justify-between gap-2">
              <span>Req: {proposal.totalRequiredMinutes}m</span>
              <span>Avail: {proposal.totalAvailableMinutes}m</span>
            </div>
          </div>

          {proposal.moves.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300">
                Affected Unfinished Quests ({proposal.moves.length})
              </h3>
              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60 divide-y divide-slate-800/80">
                {proposal.moves.map((m) => {
                  const def = resolveShiftDef(rotaSettings ?? DEFAULT_ROTA_SETTINGS, m.shiftType);
                  const accent = getShiftAccentStyles(def.color);
                  return (
                    <div key={m.taskId} className="p-3 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-100">{m.title}</span>
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-mono"
                          style={accent.badgeStyle}
                        >
                          {def.shortLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-sky-300">
                        <span className="text-slate-400">{formatShortDateLabel(m.oldDate, todayKey)}</span>
                        <ArrowRight className="w-3 h-3 text-slate-500" />
                        <span>{formatShortDateLabel(m.newDate, todayKey)}</span>
                        {m.newTimeSlotLabel && (
                          <span className="text-purple-300">· {m.newTimeSlotLabel}</span>
                        )}
                        <span className="text-slate-400">· {m.estimatedMinutes}m</span>
                      </div>
                      <p className="text-[11px] text-slate-400">{m.reason}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {proposal.overflow.length > 0 && (
            <div className="rounded-xl border border-amber-400/45 bg-amber-950/25 p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-amber-200 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
                <span>
                  Overflow / Unscheduled ({proposal.overflow.length} quests · {proposal.overflowMinutes}m)
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                These quests stay untouched on their current dates because they do not fit before the deadline without violating shifts, sleep, or recovery.
              </p>
              <div className="max-h-32 overflow-y-auto divide-y divide-amber-500/20">
                {proposal.overflow.map((o) => (
                  <div key={o.taskId} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-amber-100 truncate">{o.title}</span>
                    <span className="font-mono text-amber-300 shrink-0">{o.estimatedMinutes}m</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {proposal.moves.length === 0 && proposal.overflow.length === 0 && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-xs text-emerald-200">
              All unfinished unpinned quests fit safely around your updated rota, sleep, and recovery windows.
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
            <TactileButton
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl text-sm text-slate-300 hover:text-slate-100 cursor-pointer"
            >
              Keep Current
            </TactileButton>
            {proposal.moves.length > 0 && (
              <TactileButton
                disabled={applying}
                onClick={() => void handleApply()}
                className="min-h-[42px] px-5 rounded-xl system-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {applying ? 'Applying...' : `Apply ${proposal.moves.length} Change${proposal.moves.length === 1 ? '' : 's'}`}
              </TactileButton>
            )}
          </div>
        </div>
      )}
    </AnimatedModalShell>
  );
};
