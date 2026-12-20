import React, { useEffect, useState } from 'react';
import { ArrowLeft, Flame, Loader2, Shield, Trophy } from 'lucide-react';
import { fetchPublicHunterCard, PublicHunterCard } from '../lib/cloudStore';
import { BADGE_CATALOG, getAvatarOption, getRankFromXp } from '../lib/systemEngine';

export const PublicHunterCardView: React.FC<{
  cardId: string;
  onExit: () => void;
}> = ({ cardId, onExit }) => {
  const [card, setCard] = useState<PublicHunterCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicHunterCard(cardId)
      .then((res) => {
        if (!active) return;
        setCard(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load shared hunter card.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cardId]);

  if (loading) {
    return (
      <div className="min-h-screen system-backdrop text-slate-100 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-slate-300 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
          <span>Loading Hunter Status Card...</span>
        </div>
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="min-h-screen system-backdrop text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full system-panel rounded-2xl p-6 space-y-4 text-center">
          <h1 className="text-lg font-semibold">Hunter Card Not Found</h1>
          <p className="text-sm text-slate-400">
            {error || 'This shared status card has not been published yet.'}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl system-btn-primary font-semibold text-sm transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Open Arise System</span>
          </button>
        </div>
      </div>
    );
  }

  const rankMeta = getRankFromXp(card.totalXp);
  const badges = BADGE_CATALOG.filter((b) => card.unlockedBadgeIds.includes(b.id));
  const avatar = getAvatarOption(card.avatarId);

  return (
    <div className="min-h-screen system-backdrop text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full space-y-6">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-sky-300 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Launch Your Own Tracker</span>
        </button>

        <div className="system-panel-active rounded-2xl overflow-hidden">
          <div className="relative h-44 bg-slate-950 overflow-hidden">
            <img
              src="/src/assets/images/system_gate_backdrop_1796310546730.jpg"
              alt="System portal backdrop"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080B18] via-[#080B18]/45 to-transparent" />
            <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border border-purple-400/60 bg-slate-900 shrink-0 shadow-[0_0_20px_-4px_rgba(168,85,247,0.55)]">
                  <img
                    src={avatar.imagePath}
                    alt={avatar.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-purple-300">{card.equippedTitle}</p>
                  <h1 className="text-2xl font-bold text-slate-100">{card.displayName}</h1>
                </div>
              </div>
              <div className="text-right">
                <span className="font-display text-3xl font-bold bg-gradient-to-r from-sky-300 to-purple-400 bg-clip-text text-transparent">
                  {card.rank}-Rank
                </span>
                <p className="text-xs text-slate-400">{rankMeta.title}</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-slate-400">Level</p>
                <p className="font-mono text-2xl font-bold text-slate-100 tabular-nums mt-1">
                  {card.level}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Total XP</p>
                <p className="font-mono text-2xl font-bold text-sky-300 tabular-nums mt-1">
                  {card.totalXp.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Active Streak</p>
                <p className="font-mono text-2xl font-bold text-slate-100 tabular-nums mt-1 inline-flex items-center gap-1.5">
                  <Flame className="w-5 h-5 text-purple-400" />
                  {card.currentStreak}d
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Quests Cleared</p>
                <p className="font-mono text-2xl font-bold text-slate-100 tabular-nums mt-1">
                  {card.tasksCompleted}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-purple-400" />
                  Unlocked Badges ({badges.length})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400" />
                  Best Streak: {card.longestStreak}d
                </span>
              </div>
              {badges.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {badges.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border border-purple-500/20 bg-slate-950/60 px-3.5 py-2.5"
                    >
                      <p className="text-sm font-medium text-slate-100">{b.name}</p>
                      <p className="text-xs text-slate-400">{b.requirementLabel}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">No badges unlocked yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
