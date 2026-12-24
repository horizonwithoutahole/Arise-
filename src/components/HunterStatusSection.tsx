import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronRight,
  Coins,
  Flame,
  Footprints,
  Loader2,
  LogIn,
  MoonStar,
  Share2,
  Shield,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_KEYS,
  AttributeKey,
  DailyTask,
  getAvatarOption,
  getHunterDisplayId,
  getLevelProgress,
  getPassiveSkills,
  getRankAdvancementInfo,
  getStreakMultiplier,
  getTotalAttributeLevel,
  Goal,
  HunterProfile,
  normalizeAttributes,
  STAT_XP_PER_LEVEL,
} from '../lib/systemEngine';
import { canRunMonthlyEvaluation } from '../lib/evaluations';
import { PWAInstallButton } from './PWAInstallButton';
import { getAttributeIcon, StatGainBreakdownModal } from './StatGainBreakdownModal';
import {
  EquipmentSubTab,
  ShadowArmySubTab,
  SkillsTitlesSubTab,
} from './StatusWindowSubTabs';

export type StatusWindowSubTab = 'status' | 'skills' | 'equipment' | 'shadows';

interface FullHunterCardProps {
  profile: HunterProfile;
  tasks: DailyTask[];
  goals: Goal[];
  todayCompletedCount: number;
  todayTotalCount: number;
  isCloudMode: boolean;
  authReady: boolean;
  aiInFlight: boolean;
  aiQuotaReached: boolean;
  pulsedStat?: AttributeKey | null;
  onOpenProfile: () => void;
  onRequestBriefing: () => void;
  onOpenEodCheckIn: () => void;
  onRunMonthlyEvaluation: () => void;
  onSignIn: () => void;
  onOpenShare: () => void;
  onEquipTitle: (title: string) => void;
  onOpenPenaltyModal?: () => void;
}

function getClassTierSuffix(level: number): string {
  if (level >= 31) return 'Sovereign';
  if (level >= 26) return 'Monarch';
  if (level >= 16) return 'Vanguard';
  if (level >= 6) return 'Raider';
  return 'Novice';
}

const SUB_TABS: Array<{ id: StatusWindowSubTab; label: string }> = [
  { id: 'status', label: 'Status' },
  { id: 'skills', label: 'Skills & Titles' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'shadows', label: 'Shadow Army' },
];

export const FullHunterCard: React.FC<FullHunterCardProps> = ({
  profile,
  tasks,
  goals,
  todayCompletedCount,
  todayTotalCount,
  isCloudMode,
  authReady,
  aiInFlight,
  aiQuotaReached,
  pulsedStat,
  onOpenProfile,
  onRequestBriefing,
  onOpenEodCheckIn,
  onRunMonthlyEvaluation,
  onSignIn,
  onOpenShare,
  onEquipTitle,
  onOpenPenaltyModal,
}) => {
  const [subTab, setSubTab] = useState<StatusWindowSubTab>('status');
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  const rankAdvancement = getRankAdvancementInfo(profile.totalXp);
  const rankTier = rankAdvancement.currentRank;
  const levelInfo = getLevelProgress(profile.totalXp);
  const streakMultiplier = getStreakMultiplier(profile.currentStreak);
  const currentAvatar = getAvatarOption(profile.avatarId);
  const monthlyGuard = canRunMonthlyEvaluation(profile);

  const attrs = normalizeAttributes(profile.attributes);
  const totalAttrLevel = getTotalAttributeLevel(attrs);
  const hunterId = getHunterDisplayId(
    (profile as { uid?: string }).uid,
    profile.hunterId
  );

  const featuredSkills = getPassiveSkills(profile, tasks, goals).filter((s) => s.featured);
  const classTier = getClassTierSuffix(levelInfo.level);

  const missedCount =
    profile.penalty?.mode === 'warning' ||
    profile.penalty?.mode === 'choice' ||
    profile.penalty?.mode === 'dimension'
      ? profile.penalty.missedTasksCount
      : 0;
  const isPenaltySevere =
    profile.penalty?.mode === 'choice' || profile.penalty?.mode === 'dimension';

  return (
    <div className="space-y-4">
      {/* Top Status Window Header */}
      <div className="flex items-start justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-50 leading-tight">
            Status window
          </h2>
          <p className="text-xs font-mono text-slate-400 mt-1 truncate">
            Arise System <span className="mx-1 text-slate-600">·</span> Hunter ID{' '}
            <span className="text-slate-300 tabular-nums">{hunterId}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBreakdownOpen(true)}
          aria-label={`View attribute breakdown. Total level ${totalAttrLevel}`}
          className="status-pill-gradient min-h-[40px] px-3.5 py-2 rounded-lg inline-flex items-center gap-2 text-xs font-mono font-medium text-slate-100 hover:border-sky-400/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          <span className="tabular-nums">Total Lv {totalAttrLevel}</span>
        </button>
      </div>

      {/* 4-Tab Horizontal Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Status Window Sections"
        className="flex items-center gap-1 sm:gap-2 overflow-x-auto ios-scroll-strip border-b border-slate-800/90 -mx-1 px-1"
      >
        {SUB_TABS.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'text-slate-100 font-semibold border-[#38bdf8] shadow-[0_6px_14px_-8px_rgba(56,189,248,0.8)]'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: STATUS (Default View Matching Mockup) */}
      {subTab === 'status' && (
        <div className="space-y-4">
          {/* Hero Identity Card */}
          <section className="status-hero-frame rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-4 sm:gap-5">
              {/* Hexagonal Avatar Frame (iOS Safari Safe) */}
              <button
                type="button"
                onClick={onOpenProfile}
                title="Edit Profile & Avatar"
                className="relative w-24 h-28 sm:w-28 sm:h-32 shrink-0 flex items-center justify-center group cursor-pointer active:scale-[0.98] transition-transform"
              >
                {/* Outer Geometric Wireframe Accent */}
                <svg
                  viewBox="0 0 100 114"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity"
                >
                  <polygon
                    points="50,2 96,29 96,85 50,112 4,85 4,29"
                    fill="none"
                    stroke="url(#hexGlowStroke)"
                    strokeWidth="1.5"
                    strokeOpacity="0.65"
                  />
                  <line x1="12" y1="22" x2="12" y2="92" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.35" />
                  <line x1="88" y1="22" x2="88" y2="92" stroke="#a855f7" strokeWidth="1" strokeOpacity="0.35" />
                  <defs>
                    <linearGradient id="hexGlowStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="50%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#a855f7" />
                    </linearGradient>
                  </defs>
                </svg>

                {/* Glowing Gradient Hex Border */}
                <div
                  className="hex-avatar-clip w-[86px] h-[98px] sm:w-[98px] sm:h-[112px] p-[3px] flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(145deg, #38bdf8 0%, #818cf8 48%, #a855f7 100%)',
                  }}
                >
                  <div className="hex-avatar-clip w-full h-full bg-[#0b0e17] p-[2px]">
                    <img
                      src={currentAvatar.imagePath}
                      alt={currentAvatar.label}
                      referrerPolicy="no-referrer"
                      className="hex-avatar-clip w-full h-full object-cover"
                    />
                  </div>
                </div>
              </button>

              {/* Right Identity Details */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 leading-tight truncate">
                  {profile.displayName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 truncate">
                  Title:{' '}
                  <span className="text-purple-300 font-medium">{profile.equippedTitle}</span>
                </p>
                <p className="text-xs sm:text-sm text-slate-400 truncate">
                  Class:{' '}
                  <span className="text-slate-200 font-medium">
                    {currentAvatar.label} ({classTier})
                  </span>
                </p>

                {/* Overall Hunter XP Bar */}
                <div className="pt-1.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <span className="text-slate-200 font-medium">
                      Level {levelInfo.level}
                      <span className="mx-1.5 text-slate-500">•</span>
                      <span className="text-slate-300">
                        {levelInfo.xpIntoLevel.toLocaleString()} /{' '}
                        {levelInfo.xpForThisLevel.toLocaleString()} XP
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-900/95 border border-slate-700/70 overflow-hidden">
                    <div
                      className="h-full rounded-full system-gradient-bar transition-all duration-300"
                      style={{ width: `${levelInfo.progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Rank Badge */}
                <div className="pt-1 flex items-center gap-1.5 text-xs sm:text-sm text-slate-300">
                  <Shield className="w-4 h-4 text-purple-400 shrink-0" />
                  <span className="truncate">
                    Rank:{' '}
                    <strong className="font-mono font-bold text-slate-100">
                      {rankTier.rank}-Rank
                    </strong>{' '}
                    <span className="text-slate-400">({rankTier.title})</span>
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Auto-Leveling Attributes Grid (NO unallocated points, NO +/- buttons) */}
          <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/85 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-slate-100">
                Attributes
              </h2>
              <span className="text-[11px] sm:text-xs text-slate-400">
                Auto-leveled by completed quests
              </span>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
              {ATTRIBUTE_KEYS.map((key) => {
                const def = ATTRIBUTE_DEFINITIONS[key];
                const state = attrs[key];
                const pct = Math.min(100, Math.round((state.xp / STAT_XP_PER_LEVEL) * 100));
                const isPulsing = pulsedStat === key;

                return (
                  <div
                    key={key}
                    className={`rounded-xl border ${def.borderClass} ${def.activeGlowClass} bg-[#0e1423]/92 p-3 sm:p-3.5 space-y-2.5 transition-all ${
                      isPulsing ? 'stat-level-pulse ring-1 ring-sky-400/60' : ''
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${def.softBgClass}`}
                      >
                        {getAttributeIcon(key, 'w-[18px] h-[18px]')}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.06em] text-slate-100 truncate">
                            {def.label} ({def.shortLabel})
                          </h3>
                        </div>
                        <div className="flex items-baseline justify-between gap-1 mt-0.5 font-mono tabular-nums">
                          <span className="text-xs sm:text-sm font-semibold text-slate-200">
                            Lv {state.level}
                          </span>
                          <span className="text-[11px] text-slate-400 whitespace-nowrap">
                            {state.xp} / {STAT_XP_PER_LEVEL} XP
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-900/95 overflow-hidden border border-slate-800/80">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          background: def.barStyle,
                        }}
                      />
                    </div>

                    <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                      {def.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-400">
              <span>
                Total Attribute Level:{' '}
                <strong className="text-slate-100">{totalAttrLevel}</strong>
              </span>
              <span>
                Daily Streak Bonus:{' '}
                <strong className="text-sky-300">{streakMultiplier}× Multiplier</strong>
              </span>
              <span className="hidden sm:inline">
                Today:{' '}
                <strong className="text-slate-200">
                  {todayCompletedCount}/{todayTotalCount}
                </strong>
                {' · '}
                Pts:{' '}
                <strong className="text-purple-300">{profile.rewardPoints}</strong>
              </span>
            </div>
          </section>

          {/* Active Skills / Buffs Strip */}
          <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/85 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-slate-100">
                Active Skills / Buffs
              </h2>
              <button
                type="button"
                onClick={() => setSubTab('skills')}
                className="text-[11px] font-medium text-sky-300 hover:text-sky-200 transition-colors cursor-pointer"
              >
                View all
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {featuredSkills.map((skill) => {
                const iconColor =
                  skill.accent === 'emerald'
                    ? 'text-emerald-400'
                    : 'text-sky-400';
                const bonusColor =
                  skill.accent === 'emerald'
                    ? 'text-emerald-300'
                    : 'text-sky-300';
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => setSubTab('skills')}
                    className={`text-left rounded-xl border border-[#2a3655] bg-[#0e1422]/90 px-3.5 py-3 space-y-1 hover:border-sky-400/50 transition-colors cursor-pointer ${
                      skill.unlocked ? '' : 'opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100 truncate">
                        {skill.id === 'sprint' ? (
                          <Footprints className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                        ) : (
                          <Shield className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                        )}
                        <span className="truncate">{skill.name}</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-300 tabular-nums shrink-0">
                        {skill.unlocked ? `Lv ${skill.level}` : 'Locked'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{skill.subtitle}</p>
                    <p className={`text-[11px] font-mono font-semibold ${bonusColor}`}>
                      {skill.bonusLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Action Row (Placed below Active Skills per confirmed choice) */}
          <div className="flex items-center gap-2 overflow-x-auto ios-scroll-strip pb-0.5">
            <button
              type="button"
              disabled={aiInFlight || aiQuotaReached}
              onClick={onRequestBriefing}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-400/35 bg-[#131a29]/90 text-sky-200 text-xs font-semibold hover:bg-sky-500/15 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {aiInFlight ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              )}
              <span>Directive</span>
            </button>

            <button
              type="button"
              onClick={onOpenEodCheckIn}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border border-purple-400/40 bg-[#131a29]/90 text-purple-200 text-xs font-semibold hover:bg-purple-500/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MoonStar className="w-3.5 h-3.5 text-purple-300" />
              <span>End-of-Day</span>
            </button>

            <button
              type="button"
              disabled={!monthlyGuard.allowed || aiInFlight || aiQuotaReached}
              title={monthlyGuard.reason || 'Generate Monthly Status Window'}
              onClick={onRunMonthlyEvaluation}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-400/30 bg-[#131a29]/90 text-sky-200 text-xs font-semibold hover:bg-sky-500/15 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-sky-300" />
              <span>{monthlyGuard.allowed ? 'Monthly' : 'Monthly Done'}</span>
            </button>

            {!isCloudMode && authReady && (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 text-sky-300 text-xs font-semibold hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sync Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border border-[#2a3655] bg-[#131a29]/90 text-slate-200 text-xs font-medium hover:border-purple-400/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Share Card</span>
            </button>

            <PWAInstallButton compact />
          </div>

          {/* Compact Penalty Status Bar */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
              isPenaltySevere
                ? 'border-rose-500/50 bg-rose-950/40 text-rose-200'
                : 'border-amber-500/40 bg-amber-950/25 text-amber-200'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              {isPenaltySevere ? (
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-mono font-bold uppercase tracking-[0.06em] truncate tabular-nums">
                  Penalty Status: {missedCount} / 3 Missed Quests
                </p>
                <p
                  className={`text-[11px] leading-snug ${
                    isPenaltySevere ? 'text-rose-200/80' : 'text-amber-200/75'
                  }`}
                >
                  {isPenaltySevere
                    ? 'Action required: Clear Penalty Dimension or accept XP deduction.'
                    : '(Warning: 3 misses triggers Penalty Dimension Raid)'}
                </p>
              </div>
            </div>

            {isPenaltySevere && onOpenPenaltyModal && (
              <button
                type="button"
                onClick={onOpenPenaltyModal}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Resolve
              </button>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SKILLS & TITLES */}
      {subTab === 'skills' && (
        <SkillsTitlesSubTab
          profile={profile}
          tasks={tasks}
          goals={goals}
          onEquipTitle={onEquipTitle}
        />
      )}

      {/* SUB-TAB 3: EQUIPMENT */}
      {subTab === 'equipment' && <EquipmentSubTab profile={profile} goals={goals} />}

      {/* SUB-TAB 4: SHADOW ARMY */}
      {subTab === 'shadows' && (
        <ShadowArmySubTab profile={profile} goals={goals} tasks={tasks} />
      )}

      <StatGainBreakdownModal
        open={breakdownOpen}
        profile={profile}
        onClose={() => setBreakdownOpen(false)}
      />
    </div>
  );
};

interface CompressedHunterCardProps {
  profile: HunterProfile;
  todayCompletedCount: number;
  todayTotalCount: number;
  onOpenHunterSection: () => void;
}

export const CompressedHunterCard: React.FC<CompressedHunterCardProps> = ({
  profile,
  todayCompletedCount,
  todayTotalCount,
  onOpenHunterSection,
}) => {
  const rankAdvancement = getRankAdvancementInfo(profile.totalXp);
  const rankTier = rankAdvancement.currentRank;
  const levelInfo = getLevelProgress(profile.totalXp);
  const currentAvatar = getAvatarOption(profile.avatarId);
  const totalAttrLv = getTotalAttributeLevel(profile.attributes);

  return (
    <div className="system-panel rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-3">
      {/* Identity + Compact XP Bar */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenHunterSection}
          title="Open Status Window"
          className="hex-avatar-clip w-11 h-12 p-[2px] shrink-0 hover:brightness-110 transition-all cursor-pointer"
          style={{
            background: 'linear-gradient(145deg, #38bdf8 0%, #a855f7 100%)',
          }}
        >
          <img
            src={currentAvatar.imagePath}
            alt={currentAvatar.label}
            referrerPolicy="no-referrer"
            className="hex-avatar-clip w-full h-full object-cover"
          />
        </button>

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm min-w-0">
            <span className="font-semibold text-slate-100 truncate">
              {profile.displayName}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-xs font-bold text-purple-300 whitespace-nowrap shrink-0">
              {rankTier.rank}-Rank
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-xs text-sky-300 tabular-nums whitespace-nowrap shrink-0">
              Lv {levelInfo.level}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-24 sm:w-32 h-1.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800 shrink-0">
              <div
                className="h-full system-gradient-bar transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {levelInfo.progressPercent}% · Total Lv {totalAttrLv}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Stats + Quick Jump to Status Window */}
      <div className="flex items-center gap-3 sm:gap-4 ml-auto">
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
          <span className="inline-flex items-center gap-1 whitespace-nowrap" title="Daily Streak">
            <Flame className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            {profile.currentStreak}d
          </span>
          <span
            className="inline-flex items-center gap-1 text-purple-300 whitespace-nowrap"
            title="Reward Points"
          >
            <Coins className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            {profile.rewardPoints}
          </span>
          <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
            Today {todayCompletedCount}/{todayTotalCount}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenHunterSection}
          className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-[#2a3655] bg-[#0e1422]/85 text-xs font-medium text-sky-300 hover:border-sky-400/50 hover:text-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Status</span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    </div>
  );
};

interface CompactAttributesSummaryProps {
  profile: HunterProfile;
  pulsedStat?: AttributeKey | null;
  onOpenFullBreakdown: () => void;
}

export const CompactAttributesSummary: React.FC<CompactAttributesSummaryProps> = ({
  profile,
  pulsedStat,
  onOpenFullBreakdown,
}) => {
  const attrs = normalizeAttributes(profile.attributes);
  const totalAttrLevel = getTotalAttributeLevel(attrs);
  const streakMultiplier = getStreakMultiplier(profile.currentStreak);

  return (
    <section
      aria-label="Hunter attributes summary"
      className="command-card rounded-2xl p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/75">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Attributes
          </h2>
          <p className="text-xs text-slate-400">
            Auto-leveled from completed quests ·{' '}
            <span className="font-mono tabular-nums text-slate-300">
              Total Lv {totalAttrLevel}
            </span>{' '}
            ·{' '}
            <span className="font-mono tabular-nums text-sky-300">
              {streakMultiplier}× streak bonus
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFullBreakdown}
          className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg border border-slate-700/80 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
        >
          <span>Full breakdown</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-4">
        {ATTRIBUTE_KEYS.map((key) => {
          const def = ATTRIBUTE_DEFINITIONS[key];
          const state = attrs[key];
          const pct = Math.min(100, Math.round((state.xp / STAT_XP_PER_LEVEL) * 100));
          const isPulsing = pulsedStat === key;

          return (
            <div
              key={key}
              className={`space-y-2 ${isPulsing ? 'stat-level-pulse rounded-lg' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 min-w-0">
                  {getAttributeIcon(key, 'w-3.5 h-3.5 shrink-0 text-slate-400')}
                  <span className="truncate">{def.label}</span>
                </span>
                <span className="font-mono text-xs tabular-nums font-semibold text-slate-100 shrink-0">
                  Lv {state.level}
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, background: def.barStyle }}
                />
              </div>

              <p className="font-mono text-[11px] tabular-nums text-slate-400">
                {state.xp} / {STAT_XP_PER_LEVEL} XP
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

