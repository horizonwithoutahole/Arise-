import React from 'react';
import { motion } from 'motion/react';
import {
  Brain,
  Eye,
  HeartPulse,
  Sparkles,
  Swords,
  TrendingUp,
  Wind,
  X,
} from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_KEYS,
  AttributeKey,
  getTotalAttributeLevel,
  HunterProfile,
  normalizeAttributes,
  sanitizeRecentStatGains,
  STAT_XP_BY_DIFFICULTY,
  STAT_XP_PER_LEVEL,
} from '../lib/systemEngine';
import { AnimatedModalShell, IconActionButton } from './MotionPrimitives';

export function getAttributeIcon(key: AttributeKey, className = 'w-4 h-4') {
  switch (key) {
    case 'STR':
      return <Swords className={className} />;
    case 'AGI':
      return <Wind className={className} />;
    case 'VIT':
      return <HeartPulse className={className} />;
    case 'INT':
      return <Brain className={className} />;
    case 'PER':
      return <Eye className={className} />;
  }
}

interface StatGainBreakdownModalProps {
  open: boolean;
  profile: HunterProfile;
  onClose: () => void;
}

export const StatGainBreakdownModal: React.FC<StatGainBreakdownModalProps> = ({
  open,
  profile,
  onClose,
}) => {
  const attrs = normalizeAttributes(profile.attributes);
  const totalAttrLv = getTotalAttributeLevel(attrs);
  const recentGains = sanitizeRecentStatGains(profile.recentStatGains);

  return (
    <AnimatedModalShell
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-lg"
      ariaLabel="Attribute Breakdown"
    >
      <div className="w-full max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-sky-400/35 bg-[#0e1424] shadow-[0_0_50px_-14px_rgba(56,189,248,0.45)] pb-safe-sheet">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800/90 bg-[#0e1424]/95 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="stat-breakdown-title"
                className="font-display text-base font-bold text-slate-100 uppercase tracking-wide"
              >
                Attribute Breakdown
              </h2>
              <p className="text-xs font-mono text-sky-300 tabular-nums">
                TOTAL LEVEL: {totalAttrLv} · Flat {STAT_XP_PER_LEVEL} XP / Level
              </p>
            </div>
          </div>
          <IconActionButton
            kick="spin"
            onClick={onClose}
            aria-label="Close breakdown"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 shrink-0"
          >
            <X className="w-5 h-5" />
          </IconActionButton>
        </div>

        <div className="p-5 space-y-5">
          {/* 5 Attribute Summary Bars */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Auto-Leveled Stats
            </p>
            <div className="space-y-2">
              {ATTRIBUTE_KEYS.map((key) => {
                const def = ATTRIBUTE_DEFINITIONS[key];
                const state = attrs[key];
                const pct = Math.min(100, Math.round((state.xp / STAT_XP_PER_LEVEL) * 100));
                return (
                  <div
                    key={key}
                    className={`rounded-xl border ${def.borderClass} bg-[#131a29]/90 px-3.5 py-2.5 space-y-1.5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={def.textClass}>{getAttributeIcon(key, 'w-4 h-4')}</span>
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-100">
                          {def.label} ({def.shortLabel})
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 font-mono text-xs tabular-nums shrink-0">
                        <span className="text-slate-100 font-bold">Lv {state.level}</span>
                        <span className="text-slate-400">
                          {state.xp}/{STAT_XP_PER_LEVEL}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-900/90 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full"
                        style={{ background: def.barStyle }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rank Scaling Legend */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Stat XP by Quest Rank
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 font-mono text-xs tabular-nums">
              {(['E', 'D', 'C', 'B', 'A', 'S'] as const).map((rank) => (
                <div
                  key={rank}
                  className="rounded-lg border border-slate-800/90 bg-[#131a29]/80 px-2 py-1.5 text-center"
                >
                  <span className="text-sky-300 font-bold">{rank}</span>
                  <span className="text-slate-500 mx-1">:</span>
                  <span className="text-slate-200">+{STAT_XP_BY_DIFFICULTY[rank]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Stat XP Gains */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                <span>Recent Stat Gains</span>
              </p>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                Last {recentGains.length}
              </span>
            </div>

            {recentGains.length === 0 ? (
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 px-4 py-5 text-center text-xs text-slate-400">
                Complete quests to record automatic attribute XP gains here.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800/90 bg-[#131a29]/70 divide-y divide-slate-800/75">
                {recentGains.map((gain) => {
                  const def = ATTRIBUTE_DEFINITIONS[gain.stat];
                  return (
                    <div
                      key={gain.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-200 truncate">
                          {gain.taskTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {gain.timestamp.slice(0, 10)}
                          {gain.leveledUp && (
                            <span className="ml-2 text-sky-300 font-semibold">
                              ↑ Leveled to Lv {gain.newLevel}
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border font-mono text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 ${def.tagClass}`}
                      >
                        +{gain.xp} {gain.stat}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AnimatedModalShell>
  );
};
