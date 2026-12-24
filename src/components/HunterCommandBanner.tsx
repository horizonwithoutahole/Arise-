import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Coins, Flame, Plus, Share2, Sparkles } from 'lucide-react';
import bannerArtwork from '../assets/images/hunter_command_banner_1797971251429.jpg';
import {
  getLevelProgress,
  getRankAdvancementInfo,
  getRankFromXp,
  HunterRank,
} from '../lib/systemEngine';
import { CloudHunterProfile } from '../lib/cloudStore';
import { TactileButton } from './MotionPrimitives';

interface HunterCommandBannerProps {
  profile: CloudHunterProfile;
  aiInFlight: boolean;
  aiQuotaReached: boolean;
  onRequestBriefing: () => void;
  onOpenNewGoal: () => void;
  onOpenShare: () => void;
}

const RANK_ACCENTS: Record<HunterRank, { ring: string; text: string }> = {
  E: { ring: '#64748b', text: 'text-slate-200' },
  D: { ring: '#38bdf8', text: 'text-sky-200' },
  C: { ring: '#2dd4bf', text: 'text-teal-200' },
  B: { ring: '#818cf8', text: 'text-indigo-200' },
  A: { ring: '#a855f7', text: 'text-purple-200' },
  S: { ring: '#f59e0b', text: 'text-amber-200' },
  SS: { ring: '#38bdf8', text: 'text-cyan-100' },
};

const TICK_POSITIONS = Array.from({ length: 11 }, (_, idx) => ((idx + 1) / 12) * 100);

export const HunterCommandBanner: React.FC<HunterCommandBannerProps> = ({
  profile,
  aiInFlight,
  aiQuotaReached,
  onRequestBriefing,
  onOpenNewGoal,
  onOpenShare,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const lvl = getLevelProgress(profile.totalXp);
  const rankTier = getRankFromXp(profile.totalXp);
  const rankInfo = getRankAdvancementInfo(profile.totalXp);
  const accent = RANK_ACCENTS[rankTier.rank];
  const levelPercent = Math.min(
    100,
    Math.max(0, Math.round((lvl.xpIntoLevel / Math.max(1, lvl.xpForThisLevel)) * 100))
  );

  return (
    <section
      aria-label="Hunter Rank Banner"
      className="relative w-full rounded-2xl overflow-hidden border border-slate-800/80 bg-[#070b14]"
    >
      {/* Blended atmospheric illustration seamlessly masked into the canvas */}
      {!imgFailed && (
        <img
          src={bannerArtwork}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[84%_42%] opacity-70"
        />
      )}

      <div
        className="absolute inset-0 bg-gradient-to-r from-[#070b14] via-[#070b14]/88 to-[#070b14]/25"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#070b14] via-transparent to-[#070b14]/45"
        aria-hidden="true"
      />

      <div className="relative z-10 p-4 sm:p-7 flex flex-col gap-4 sm:gap-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
            {/* Prominent Hexagonal Rank Emblem */}
            <div className="relative w-14 h-14 sm:w-[72px] sm:h-[72px] shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 80 80" className="absolute inset-0 w-full h-full" aria-hidden="true">
                <polygon
                  points="40,4 72,22 72,58 40,76 8,58 8,22"
                  fill="rgba(7,11,20,0.88)"
                  stroke={accent.ring}
                  strokeWidth="2"
                />
                <polygon
                  points="40,12 65,26 65,54 40,68 15,54 15,26"
                  fill="none"
                  stroke="rgba(148,163,184,0.2)"
                  strokeWidth="1"
                />
              </svg>
              <div className="relative text-center">
                <span className={`block font-display text-xl sm:text-3xl font-semibold leading-none ${accent.text}`}>
                  {rankTier.rank}
                </span>
                <span className="block text-[9px] sm:text-[10px] font-mono text-slate-400 mt-0.5">
                  Rank
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-400">
                <span className="text-sky-300 font-medium">
                  {profile.equippedTitle || 'Awakened Hunter'}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {rankInfo.nextRank
                    ? `${rankInfo.levelsRemainingForNextRank} lv to ${rankInfo.nextRank.rank}-Rank`
                    : 'Apex rank'}
                </span>
              </div>

              <h1 className="font-display text-xl sm:text-3xl font-semibold tracking-tight text-slate-50 truncate">
                {profile.displayName}
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-300 pt-0.5">
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="text-slate-400">Lv</span>
                  <span className="text-sm sm:text-lg font-semibold text-slate-50">{lvl.level}</span>
                </span>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-slate-200">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  {profile.currentStreak}d
                </span>
                <span className="inline-flex items-center gap-1 text-slate-200">
                  <Coins className="w-3.5 h-3.5 text-violet-300" />
                  {profile.rewardPoints} pts
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <TactileButton
              onClick={onRequestBriefing}
              disabled={aiInFlight || aiQuotaReached}
              className="min-h-[36px] sm:min-h-[38px] px-3 sm:px-3.5 rounded-lg border border-slate-700/80 bg-[#0b1120]/85 hover:bg-slate-800/85 text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>{aiInFlight ? 'Thinking…' : 'Briefing'}</span>
            </TactileButton>
            <TactileButton
              onClick={onOpenShare}
              aria-label="Share hunter card"
              className="min-h-[36px] sm:min-h-[38px] px-3 rounded-lg border border-slate-700/80 bg-[#0b1120]/85 hover:bg-slate-800/85 text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-300" />
              <span>Share</span>
            </TactileButton>
            <TactileButton
              onClick={onOpenNewGoal}
              className="hidden sm:inline-flex min-h-[38px] px-3.5 rounded-lg system-btn-primary text-xs font-semibold items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Goal</span>
            </TactileButton>
          </div>
        </div>

        {/* Single uninterrupted luminous XP energy meter with fine vertical tick markings */}
        <div className="max-w-2xl space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
            <span className="text-slate-300">
              <strong className="text-slate-50 font-semibold">{lvl.xpIntoLevel.toLocaleString()}</strong>
              <span className="text-slate-400"> / {lvl.xpForThisLevel.toLocaleString()} XP</span>
              <span className="text-slate-500"> · {profile.totalXp.toLocaleString()} total</span>
            </span>
            <span className="text-sky-300 font-medium">
              {rankInfo.nextRank
                ? `${rankInfo.rankProgressPercent}% to ${rankInfo.nextRank.rank}-Rank`
                : 'Max rank'}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Level XP progress"
            aria-valuenow={levelPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="relative h-3 w-full rounded-[4px] bg-slate-900/90 border border-slate-700/65 overflow-hidden"
          >
            {/* Uninterrupted continuous fill */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: levelPercent / 100 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              style={{
                transformOrigin: '0% 50%',
                background:
                  'linear-gradient(90deg, #0369a1 0%, #38bdf8 62%, #8b5cf6 100%)',
                boxShadow:
                  levelPercent > 0 ? '0 0 14px -2px rgba(56, 189, 248, 0.5)' : undefined,
              }}
              className="h-full w-full"
            />
            {/* Fine internal vertical segment ticks overlaid seamlessly without gaps */}
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              {TICK_POSITIONS.map((pct) => (
                <span
                  key={pct}
                  style={{ left: `${pct}%` }}
                  className="absolute top-0 bottom-0 w-px bg-[#070b14]/55"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
