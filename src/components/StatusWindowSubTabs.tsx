import React from 'react';
import {
  Award,
  Check,
  Crown,
  Footprints,
  Gem,
  Ghost,
  Lock,
  Shield,
  Sparkles,
  Swords,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS,
  BADGE_CATALOG,
  DailyTask,
  deriveShadowArmy,
  EquipmentSlotItem,
  getEquipmentCatalog,
  getLevelProgress,
  getPassiveSkills,
  getRankFromXp,
  getTotalAttributeLevel,
  Goal,
  HunterProfile,
  PassiveSkillInfo,
  ShadowSoldier,
  TITLE_CATALOG,
} from '../lib/systemEngine';
import { getAttributeIcon } from './StatGainBreakdownModal';

function getRarityClass(rarity: string): string {
  switch (rarity) {
    case 'Monarch':
    case 'National':
      return 'border-purple-400/50 bg-purple-500/15 text-purple-200';
    case 'Legendary':
      return 'border-amber-400/50 bg-amber-500/15 text-amber-200';
    case 'Epic':
      return 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200';
    case 'Rare':
      return 'border-sky-400/45 bg-sky-500/15 text-sky-200';
    default:
      return 'border-slate-700 bg-slate-800/60 text-slate-300';
  }
}

function getSkillIcon(id: PassiveSkillInfo['id'], className = 'w-4 h-4') {
  switch (id) {
    case 'iron_will':
      return <Shield className={className} />;
    case 'sprint':
      return <Footprints className={className} />;
    case 'endurance':
      return <Shield className={className} />;
    case 'scholars_focus':
      return <Sparkles className={className} />;
    case 'keen_eye':
      return <Zap className={className} />;
  }
}

function getEquipmentIcon(slot: EquipmentSlotItem['slot'], className = 'w-5 h-5') {
  switch (slot) {
    case 'Weapon':
      return <Swords className={className} />;
    case 'Helm':
      return <Crown className={className} />;
    case 'Armor':
      return <Shield className={className} />;
    case 'Cloak':
      return <Ghost className={className} />;
    case 'Accessory':
      return <Gem className={className} />;
  }
}

function getGradeBadgeClass(grade: ShadowSoldier['grade']): string {
  switch (grade) {
    case 'Marshal':
      return 'border-purple-400/55 bg-purple-500/20 text-purple-200';
    case 'Commander':
      return 'border-rose-400/50 bg-rose-500/15 text-rose-200';
    case 'Elite Knight':
      return 'border-sky-400/45 bg-sky-500/15 text-sky-200';
    case 'Knight':
      return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200';
    default:
      return 'border-slate-700 bg-slate-800/60 text-slate-300';
  }
}

interface SkillsTitlesSubTabProps {
  profile: HunterProfile;
  tasks: DailyTask[];
  goals: Goal[];
  onEquipTitle: (title: string) => void;
}

export const SkillsTitlesSubTab: React.FC<SkillsTitlesSubTabProps> = ({
  profile,
  tasks,
  goals,
  onEquipTitle,
}) => {
  const skills = getPassiveSkills(profile, tasks, goals);
  const level = getLevelProgress(profile.totalXp).level;
  const rank = getRankFromXp(profile.totalXp).rank;
  const unlockedTitlesCount = TITLE_CATALOG.filter((t) =>
    t.isUnlocked(profile, level, rank)
  ).length;
  const unlockedBadgesCount = BADGE_CATALOG.filter((b) =>
    profile.unlockedBadgeIds.includes(b.id)
  ).length;

  return (
    <div className="space-y-5">
      {/* Passive Skills */}
      <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/85 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-200">
            Passive Skills &amp; Buffs
          </h2>
          <span className="text-[11px] font-mono text-sky-300 tabular-nums">
            {skills.filter((s) => s.unlocked).length} / {skills.length} Active
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {skills.map((skill) => {
            const accentText =
              skill.accent === 'emerald'
                ? 'text-emerald-400'
                : skill.accent === 'purple'
                  ? 'text-purple-400'
                  : skill.accent === 'amber'
                    ? 'text-amber-400'
                    : 'text-sky-400';
            const accentBorder = skill.unlocked
              ? skill.accent === 'emerald'
                ? 'border-emerald-500/35'
                : skill.accent === 'purple'
                  ? 'border-purple-500/35'
                  : skill.accent === 'amber'
                    ? 'border-amber-500/35'
                    : 'border-sky-500/35'
              : 'border-slate-800/90';

            return (
              <div
                key={skill.id}
                className={`rounded-xl border ${accentBorder} bg-[#0e1422]/85 p-3.5 flex items-start gap-3 ${
                  skill.unlocked ? '' : 'opacity-65'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg border border-slate-700/80 bg-slate-900/90 flex items-center justify-center shrink-0 ${
                    skill.unlocked ? accentText : 'text-slate-500'
                  }`}
                >
                  {skill.unlocked ? getSkillIcon(skill.id, 'w-4 h-4') : <Lock className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-100 truncate">
                      {skill.name}
                    </p>
                    <span className="font-mono text-xs font-bold text-slate-300 tabular-nums shrink-0">
                      {skill.unlocked ? `Lv ${skill.level}` : 'Locked'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">{skill.subtitle}</p>
                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-mono tabular-nums">
                    <span className={skill.unlocked ? accentText : 'text-slate-500'}>
                      {skill.bonusLabel}
                    </span>
                    <span className="text-slate-500">{skill.progressLabel}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Collectible Titles */}
      <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/85 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-200 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-purple-400" />
            <span>Hunter Titles</span>
          </h2>
          <span className="text-[11px] font-mono text-purple-300 tabular-nums">
            {unlockedTitlesCount} / {TITLE_CATALOG.length} Unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TITLE_CATALOG.map((item) => {
            const unlocked = item.isUnlocked(profile, level, rank);
            const equipped = profile.equippedTitle === item.title;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                  equipped
                    ? 'border-sky-400/55 bg-sky-500/10'
                    : unlocked
                      ? 'border-[#2a3655] bg-[#0e1422]/85'
                      : 'border-slate-800/80 bg-[#0b0f1b]/70 opacity-65'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100 truncate">
                      {item.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase tracking-wider shrink-0 ${getRarityClass(
                        item.rarity
                      )}`}
                    >
                      {item.rarity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">{item.conditionText}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {item.getProgressLabel(profile, level)}
                  </span>
                  {equipped ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                      <Check className="w-3.5 h-3.5" />
                      Equipped
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipTitle(item.title)}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-purple-400/45 bg-purple-500/15 text-purple-200 text-xs font-semibold hover:bg-purple-500/25 transition-colors cursor-pointer"
                    >
                      Equip
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Lock className="w-3 h-3" />
                      Locked
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges Archive */}
      <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/85 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-200 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-amber-400" />
            <span>Badges Archive</span>
          </h2>
          <span className="text-[11px] font-mono text-amber-300 tabular-nums">
            {unlockedBadgesCount} / {BADGE_CATALOG.length} Earned
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {BADGE_CATALOG.map((badge) => {
            const earned = profile.unlockedBadgeIds.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-xl border p-3.5 flex items-start gap-3 ${
                  earned
                    ? 'border-purple-400/40 bg-[#0e1422]/90'
                    : 'border-slate-800/80 bg-[#0b0f1b]/65 opacity-60'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                    earned
                      ? 'border-amber-400/45 bg-amber-500/15 text-amber-300'
                      : 'border-slate-800 bg-slate-900 text-slate-600'
                  }`}
                >
                  {earned ? <Award className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-slate-100 truncate">{badge.name}</p>
                  <p className="text-[11px] text-slate-400 leading-snug">{badge.description}</p>
                  <p className="text-[10px] font-mono text-slate-500 pt-0.5">
                    {badge.requirementLabel} · {badge.rarity}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

interface EquipmentSubTabProps {
  profile: HunterProfile;
  goals: Goal[];
}

export const EquipmentSubTab: React.FC<EquipmentSubTabProps> = ({ profile, goals }) => {
  const totalAttrLv = getTotalAttributeLevel(profile.attributes);
  const equipment = getEquipmentCatalog(profile, goals, totalAttrLv);
  const unlockedCount = equipment.filter((e) => e.unlocked).length;

  return (
    <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/85 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-200">
            Hunter Equipment Loadout
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Gear upgrades automatically from your real ranks, streaks, quests, and goals.
          </p>
        </div>
        <span className="text-xs font-mono text-sky-300 tabular-nums shrink-0">
          {unlockedCount} / {equipment.length} Equipped
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {equipment.map((item) => {
          const def = ATTRIBUTE_DEFINITIONS[item.statTag];
          return (
            <div
              key={item.slot}
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                item.unlocked
                  ? `${def.borderClass} bg-[#0e1422]/90`
                  : 'border-slate-800/80 bg-[#0b0f1b]/65 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                      item.unlocked
                        ? def.softBgClass
                        : 'border-slate-800 bg-slate-900/90 text-slate-600'
                    }`}
                  >
                    {item.unlocked ? getEquipmentIcon(item.slot) : <Lock className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-400">
                      {item.slot} Slot
                    </p>
                    <p className="text-sm font-semibold text-slate-100 truncate">
                      {item.name}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase tracking-wider shrink-0 ${getRarityClass(
                    item.rarity
                  )}`}
                >
                  {item.rarity}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-800/70">
                <span className={`font-mono font-semibold ${item.unlocked ? def.textClass : 'text-slate-500'}`}>
                  {item.bonusText}
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {item.progressLabel}
                </span>
              </div>

              {item.nextTierLabel && (
                <p className="text-[11px] text-slate-500 font-mono">
                  Next: {item.nextTierLabel}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

interface ShadowArmySubTabProps {
  profile: HunterProfile;
  goals: Goal[];
  tasks: DailyTask[];
}

export const ShadowArmySubTab: React.FC<ShadowArmySubTabProps> = ({
  profile,
  goals,
  tasks,
}) => {
  const { shadows, lockedMilestones } = deriveShadowArmy(profile, goals, tasks);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/85 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-200 flex items-center gap-1.5">
              <Ghost className="w-4 h-4 text-purple-400" />
              <span>Shadow Army</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Every completed Goal extracts a Shadow Soldier. Major milestones summon named commanders.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg border border-purple-400/40 bg-purple-500/15 font-mono text-xs font-bold text-purple-200 tabular-nums">
            {shadows.length} Extracted
          </span>
        </div>

        {shadows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-purple-500/35 bg-[#0e1422]/70 px-5 py-8 text-center space-y-2">
            <Ghost className="w-8 h-8 text-purple-400/60 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">No Shadows Extracted Yet</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Finish a Goal&apos;s daily steps, maintain a 7-day streak, or clear a Penalty Trial to command your first Shadow Soldier.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {shadows.map((shadow) => {
              const def = ATTRIBUTE_DEFINITIONS[shadow.stat];
              return (
                <div
                  key={shadow.id}
                  className="rounded-xl border border-purple-500/40 bg-gradient-to-br from-[#171c32] to-[#0e1222] p-4 space-y-2.5 shadow-[0_0_24px_-12px_rgba(168,85,247,0.45)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl border border-purple-400/45 bg-purple-500/15 flex items-center justify-center text-purple-300 shrink-0">
                        <Ghost className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-100 truncate">
                          {shadow.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {shadow.originTitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase tracking-wider shrink-0 ${getGradeBadgeClass(
                        shadow.grade
                      )}`}
                    >
                      {shadow.grade}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-purple-500/20 text-[11px] font-mono">
                    <span className={`inline-flex items-center gap-1 font-semibold ${def.textClass}`}>
                      {getAttributeIcon(shadow.stat, 'w-3.5 h-3.5')}
                      <span>{shadow.stat} Affinity</span>
                    </span>
                    <span className="text-slate-500">
                      {shadow.source === 'goal' ? `Goal · ${shadow.extractedDate || 'Cleared'}` : 'Milestone Summon'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {lockedMilestones.length > 0 && (
        <section className="rounded-2xl border border-[#2a3655] bg-[#131a29]/75 p-4 sm:p-5 space-y-3">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
            Summons Pending Extraction
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {lockedMilestones.map((m) => {
              const def = ATTRIBUTE_DEFINITIONS[m.stat];
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-800/90 bg-[#0b0f1b]/80 p-3.5 space-y-2 opacity-75"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200 truncate">{m.name}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{m.condition}</p>
                  <div className="flex items-center justify-between text-[10px] font-mono pt-1 border-t border-slate-800/70">
                    <span className={def.textClass}>{m.stat}</span>
                    <span className="text-slate-400 tabular-nums">{m.progressLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
