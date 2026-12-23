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
import { SpotlightCard, TactileButton } from './MotionPrimitives';
import { snappySpring } from '../lib/motionPresets';

interface HunterCommandBannerProps {
  profile: CloudHunterProfile;
  aiInFlight: boolean;
  aiQuotaReached: boolean;
  onRequestBriefing: () => void;
  onOpenNewGoal: () => void;
  onOpenShare: () => void;
}

const RANK_ACCENTS: Record<HunterRank, { ring: string; text: string; glow: string }> = {
  E: { ring: '#64748b', text: 'text-slate-200', glow: 'rgba(148,163,184,0.35)' },
  D: { ring: '#38bdf8', text: 'text-sky-200', glow: 'rgba(56,189,248,0.45)' },
  C: { ring: '#2dd4bf', text: 'text-teal-200', glow: 'rgba(45,212,191,0.45)' },
  B: { ring: '#818cf8', text: 'text-indigo-200', glow: 'rgba(129,140,248,0.5)' },
  A: { ring: '#a855f7', text: 'text-purple-200', glow: 'rgba(168,85,247,0.55)' },
  S: { ring: '#f59e0b', text: 'text-amber-200', glow: 'rgba(245,158,11,0.55)' },
  SS: { ring: '#38bdf8', text: 'text-cyan-100', glow: 'rgba(56,189,248,0.75)' },
};

const XP_SEGMENTS = 12;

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
    <SpotlightCard
      aria-label="Hunter Rank Banner"
      spotlightColor="rgba(56, 189, 248, 0.14)"
      className="relative w-full rounded-2xl overflow-hidden border border-sky-400/25 bg-[#060a14] shadow-[0_24px_60px_-28px_rgba(2,6,23,0.95)]"
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 90% at 86% 45%, rgba(56,189,248,0.22) 0%, rgba(168,85,247,0.12) 45%, #060a14 82%)',
        }}
        aria-hidden="true"
      />
      {!imgFailed && (
        <img
          src={bannerArtwork}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[82%_45%] opacity-85"
        />
      )}

      <div
        className="absolute inset-0 bg-gradient-to-r from-[#060a14]/96 via-[#060a14]/82 to-[#060a14]/22"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#060a14]/92 via-transparent to-[#060a14]/40"
        aria-hidden="true"
      />

      <div className="relative z-10 p-5 sm:p-7 lg:p-8 flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <motion.div
              initial={{ scale: 0.94, opacity: 0.85 }}
              animate={{ scale: 1, opacity: 1 }}
              whileHover={{ scale: 1.06, rotate: 2 }}
              transition={snappySpring}
              className="relative w-16 h-16 sm:w-[76px] sm:h-[76px] shrink-0 flex items-center justify-center"
              style={{ filter: `drop-shadow(0 0 18px ${accent.glow})` }}
            >
              <svg viewBox="0 0 80 80" className="absolute inset-0 w-full h-full" aria-hidden="true">
                <polygon
                  points="40,4 72,22 72,58 40,76 8,58 8,22"
                  fill="rgba(7,12,24,0.9)"
                  stroke={accent.ring}
                  strokeWidth="2.2"
                />
                <polygon
                  points="40,12 65,26 65,54 40,68 15,54 15,26"
                  fill="none"
                  stroke="rgba(56,189,248,0.28)"
                  strokeWidth="1"
                />
              </svg>
              <div className="relative text-center">
                <span className={`block font-display text-2xl sm:text-3xl font-extrabold leading-none ${accent.text}`}>
                  {rankTier.rank}
                </span>
                <span className="block text-[9px] font-mono tracking-[0.18em] text-slate-400 uppercase mt-0.5">
                  Rank
                </span>
              </div>
            </motion.div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-300">
                <span className="text-sky-300 font-medium tracking-wide">
                  {profile.equippedTitle || 'Awakened Hunter'}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-400">
                  {rankInfo.nextRank
                    ? `${rankInfo.levelsRemainingForNextRank} lv to ${rankInfo.nextRank.rank}-Rank`
                    : 'Apex Rank'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-50 truncate">
                {profile.displayName}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-300 pt-0.5">
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="text-slate-400 uppercase text-[10px] tracking-widest">Level</span>
                  <span className="text-base sm:text-lg font-bold text-sky-300">{lvl.level}</span>
                </span>
                <span className="text-slate-700" aria-hidden="true">|</span>
                <span className="inline-flex items-center gap-1.5 text-amber-200/95">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  {profile.currentStreak}d streak
                </span>
                <span className="inline-flex items-center gap-1.5 text-violet-200/95">
                  <Coins className="w-3.5 h-3.5 text-violet-300" />
                  {profile.rewardPoints} pts
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <TactileButton
              lift
              onClick={onRequestBriefing}
              disabled={aiInFlight || aiQuotaReached}
              className="min-h-[40px] px-3.5 rounded-xl border border-sky-400/35 bg-[#0a1326]/85 hover:bg-sky-500/15 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{aiInFlight ? 'Thinking...' : 'Briefing'}</span>
            </TactileButton>
            <TactileButton
              lift
              onClick={onOpenShare}
              aria-label="Share hunter card"
              className="min-h-[40px] min-w-[40px] px-3 rounded-xl border border-slate-700/80 bg-[#0a1326]/85 hover:border-violet-400/50 text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </TactileButton>
            <TactileButton
              lift
              onClick={onOpenNewGoal}
              className="hidden sm:inline-flex min-h-[40px] px-3.5 rounded-xl system-btn-primary text-xs font-semibold items-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Goal</span>
            </TactileButton>
          </div>
        </div>

        <div className="max-w-2xl space-y-2 pt-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-mono tabular-nums">
            <span className="text-slate-300">
              <strong className="text-sky-200">{lvl.xpIntoLevel.toLocaleString()}</strong>
              <span className="text-slate-500"> / {lvl.xpForThisLevel.toLocaleString()} XP</span>
              <span className="text-slate-500"> · Total {profile.totalXp.toLocaleString()} XP</span>
            </span>
            <span className="text-sky-300 font-semibold">
              {rankInfo.nextRank
                ? `${rankInfo.rankProgressPercent}% to ${rankInfo.nextRank.rank}-Rank`
                : '100% Max Rank'}
            </span>
          </div>

          <div
            className="grid grid-cols-12 gap-1.5"
            role="progressbar"
            aria-label="Level XP progress"
            aria-valuenow={levelPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {Array.from({ length: XP_SEGMENTS }).map((_, idx) => {
              const segStart = (idx / XP_SEGMENTS) * 100;
              const segSize = 100 / XP_SEGMENTS;
              const fillRatio = Math.min(1, Math.max(0, (levelPercent - segStart) / segSize));
              return (
                <div
                  key={idx}
                  className="h-2.5 rounded-[3px] bg-slate-900/85 border border-slate-700/55 overflow-hidden relative"
                >
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: fillRatio }}
                    transition={{
                      type: 'spring',
                      stiffness: 180,
                      damping: 26,
                      delay: idx * 0.015,
                    }}
                    style={{
                      transformOrigin: '0% 50%',
                      background:
                        idx >= 8
                          ? 'linear-gradient(90deg, #6366f1 0%, #a855f7 100%)'
                          : 'linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)',
                    }}
                    className={`h-full w-full ${
                      fillRatio > 0.2 ? 'shadow-[0_0_10px_rgba(56,189,248,0.6)]' : ''
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
};
