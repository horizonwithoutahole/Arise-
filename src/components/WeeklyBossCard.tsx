import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Coins, Skull, Sparkles, Swords } from 'lucide-react';
import { WeeklyBossState } from '../lib/weeklyBoss';
import { TactileButton } from './MotionPrimitives';

interface WeeklyBossCardProps {
  bossState: WeeklyBossState;
  onClaimReward: () => Promise<void>;
}

const ACCENT_STYLES: Record<
  WeeklyBossState['boss']['accent'],
  {
    border: string;
    iconBg: string;
    iconText: string;
    barGrad: string;
    barGlow: string;
    hpText: string;
  }
> = {
  crimson: {
    border: 'border-rose-500/30',
    iconBg: 'bg-rose-500/12 border-rose-500/30',
    iconText: 'text-rose-400',
    barGrad: 'linear-gradient(90deg, #9f1239 0%, #f43f5e 65%, #fb7185 100%)',
    barGlow: '0 0 12px -2px rgba(244, 63, 94, 0.55)',
    hpText: 'text-rose-300',
  },
  violet: {
    border: 'border-violet-500/30',
    iconBg: 'bg-violet-500/12 border-violet-500/30',
    iconText: 'text-violet-300',
    barGrad: 'linear-gradient(90deg, #5b21b6 0%, #8b5cf6 65%, #c084fc 100%)',
    barGlow: '0 0 12px -2px rgba(139, 92, 246, 0.55)',
    hpText: 'text-violet-300',
  },
  amber: {
    border: 'border-amber-500/30',
    iconBg: 'bg-amber-500/12 border-amber-500/30',
    iconText: 'text-amber-300',
    barGrad: 'linear-gradient(90deg, #b45309 0%, #f59e0b 65%, #fbbf24 100%)',
    barGlow: '0 0 12px -2px rgba(245, 158, 11, 0.5)',
    hpText: 'text-amber-300',
  },
  sky: {
    border: 'border-sky-500/30',
    iconBg: 'bg-sky-500/12 border-sky-500/30',
    iconText: 'text-sky-300',
    barGrad: 'linear-gradient(90deg, #0369a1 0%, #0ea5e9 65%, #38bdf8 100%)',
    barGlow: '0 0 12px -2px rgba(56, 189, 248, 0.5)',
    hpText: 'text-sky-300',
  },
};

const HP_TICKS = [25, 50, 75];

export const WeeklyBossCard: React.FC<WeeklyBossCardProps> = ({
  bossState,
  onClaimReward,
}) => {
  const [claiming, setClaiming] = useState(false);
  const accent = ACCENT_STYLES[bossState.boss.accent];

  const handleClaim = async () => {
    if (claiming || !bossState.defeated || bossState.claimed) return;
    setClaiming(true);
    try {
      await onClaimReward();
    } finally {
      setClaiming(false);
    }
  };

  return (
    <section
      aria-label="Weekly Raid Boss"
      className={`border-t pt-5 space-y-4 ${
        bossState.defeated ? 'border-emerald-500/45' : 'border-slate-800/75'
      }`}
    >
      {/* Top Row: Boss Identity + Remaining Days */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              bossState.defeated
                ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-300'
                : `${accent.iconBg} ${accent.iconText}`
            }`}
          >
            {bossState.defeated ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <Skull className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold text-slate-100 truncate">
                {bossState.boss.name}
              </h2>
              <span className="text-[11px] font-medium text-slate-400 shrink-0">
                Weekly Raid
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              {bossState.boss.epithet}
            </p>
          </div>
        </div>

        <span className="text-xs tabular-nums text-slate-400 shrink-0 pt-0.5">
          {bossState.defeated
            ? bossState.claimed
              ? 'Cleared'
              : 'Defeated'
            : `${bossState.daysLeftInWeek}d left`}
        </span>
      </div>

      {/* Boss HP Bar */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
          <span className={bossState.defeated ? 'text-emerald-300 font-semibold' : `${accent.hpText} font-semibold`}>
            {bossState.defeated
              ? '0 HP · Boss Slain'
              : `${bossState.currentHp.toLocaleString()} / ${bossState.maxHp.toLocaleString()} HP`}
          </span>
          <span className="text-slate-400">
            {bossState.damagePct}% dealt
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Weekly boss remaining HP"
          aria-valuenow={bossState.hpRemainingPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="relative h-3 w-full rounded-[5px] bg-slate-900/95 border border-slate-800 overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: bossState.hpRemainingPct / 100 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            style={{
              transformOrigin: '0% 50%',
              background: accent.barGrad,
              boxShadow: bossState.hpRemainingPct > 0 ? accent.barGlow : undefined,
            }}
            className="h-full w-full"
          />
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {HP_TICKS.map((pos) => (
              <span
                key={pos}
                style={{ left: `${pos}%` }}
                className="absolute top-0 bottom-0 w-px bg-[#070b14]/65"
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono">
              {bossState.damageDealt.toLocaleString()} DMG
            </span>
            <span>
              · {bossState.hitsCount} {bossState.hitsCount === 1 ? 'quest' : 'quests'}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>
              +{bossState.rewardXp} XP · +{bossState.rewardPoints} pts
            </span>
          </span>
        </div>
      </div>

      {/* Defeated Loot Claim Action */}
      {bossState.defeated && !bossState.claimed && (
        <TactileButton
          lift
          disabled={claiming}
          onClick={() => void handleClaim()}
          className="btn-primary w-full min-h-[42px] text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {claiming
              ? 'Claiming Raid Chest...'
              : `Claim Raid Chest (+${bossState.rewardXp} XP · +${bossState.rewardPoints} pts)`}
          </span>
        </TactileButton>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* Shared Duo Raid Boss (shown alongside Solo Boss when paired with a partner) */
/* -------------------------------------------------------------------------- */
interface DuoBossCardProps {
  partnerName: string;
  selfName: string;
  selfDamage: number;
  partnerStreak: number;
  selfStreak: number;
  sharedCompletedCount: number;
  sharedTotalCount: number;
  claimed?: boolean;
  rewardXp?: number;
  rewardPoints?: number;
  onClaimReward?: () => Promise<void>;
  onOpenPartnerHub: () => void;
}

export const DuoBossCard: React.FC<DuoBossCardProps> = ({
  partnerName,
  selfName,
  selfDamage,
  partnerStreak,
  selfStreak,
  sharedCompletedCount,
  sharedTotalCount,
  claimed = false,
  rewardXp = 180,
  rewardPoints = 60,
  onClaimReward,
  onOpenPartnerHub,
}) => {
  const [claiming, setClaiming] = useState(false);
  const maxHp = 600;
  const partnerBonusDmg = Math.min(280, partnerStreak * 25 + sharedCompletedCount * 35);
  const totalDmg = selfDamage + partnerBonusDmg;
  const remainingHp = Math.max(0, maxHp - totalDmg);
  const remainingPct = Math.round((remainingHp / maxHp) * 100);
  const dealtPct = Math.min(100, Math.round((totalDmg / maxHp) * 100));
  const defeated = remainingHp === 0;

  const handleClaim = async () => {
    if (claiming || !defeated || claimed || !onClaimReward) return;
    setClaiming(true);
    try {
      await onClaimReward();
    } finally {
      setClaiming(false);
    }
  };

  return (
    <section
      aria-label="Shared Duo Raid Boss"
      className={`border-t pt-5 space-y-3.5 ${
        defeated ? 'border-emerald-500/45' : 'border-violet-500/35'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl border border-violet-400/35 bg-violet-500/12 text-violet-300 flex items-center justify-center shrink-0">
            <Skull className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold text-slate-100 truncate">
                Monarch&apos;s Vanguard
              </h2>
              <span className="text-[11px] font-medium text-violet-300 shrink-0">
                Duo Raid
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              Co-op boss with {partnerName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPartnerHub}
          className="text-xs font-medium text-violet-300 hover:text-violet-200 transition-colors cursor-pointer shrink-0"
        >
          Partner hub
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
          <span className={defeated ? 'text-emerald-300 font-semibold' : 'text-violet-300 font-semibold'}>
            {defeated ? '0 HP · Duo Victory' : `${remainingHp} / ${maxHp} HP`}
          </span>
          <span className="text-slate-400">{dealtPct}% dealt</span>
        </div>

        <div
          role="progressbar"
          aria-label="Duo boss remaining HP"
          aria-valuenow={remainingPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="relative h-2.5 w-full rounded-[4px] bg-slate-900/95 border border-slate-800 overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ scaleX: remainingPct / 100 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            style={{
              transformOrigin: '0% 50%',
              background: 'linear-gradient(90deg, #5b21b6 0%, #a78bfa 60%, #e879f9 100%)',
            }}
            className="h-full w-full"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-slate-400">
          <span>
            {selfName} <span className="font-mono text-slate-200">{selfStreak}d</span> ·{' '}
            {partnerName} <span className="font-mono text-violet-200">{partnerStreak}d</span>
          </span>
          <span className="font-mono text-slate-300">
            {sharedCompletedCount}/{sharedTotalCount} shared cleared
          </span>
        </div>
      </div>

      {defeated && !claimed && onClaimReward && (
        <TactileButton
          lift
          disabled={claiming}
          onClick={() => void handleClaim()}
          className="btn-primary w-full min-h-[42px] text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {claiming
              ? 'Claiming Duo Chest...'
              : `Claim Duo Raid Chest (+${rewardXp} XP · +${rewardPoints} pts)`}
          </span>
        </TactileButton>
      )}
    </section>
  );
};
