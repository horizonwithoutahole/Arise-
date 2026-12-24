import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Coins, Plus, Shield, Trash2 } from 'lucide-react';
import { RewardItem } from '../lib/systemEngine';
import { IconActionButton, TactileButton } from './MotionPrimitives';
import streakShieldArt from '../assets/images/reward_streak_shield_1798038829367.jpg';
import leisureElixirArt from '../assets/images/reward_leisure_elixir_1798038827511.jpg';
import entertainmentArtifactArt from '../assets/images/reward_entertainment_artifact_1798038828231.jpg';
import socialCrestArt from '../assets/images/reward_social_crest_1798038827484.jpg';
import focusHourglassArt from '../assets/images/reward_focus_hourglass_1798038828495.jpg';

interface RewardShopViewProps {
  rewardPoints: number;
  streakShields: number;
  rewards: RewardItem[];
  onRedeem: (reward: RewardItem) => Promise<void>;
  onCreateReward: (reward: Omit<RewardItem, 'id' | 'redeemedCount'>) => Promise<void>;
  onDeleteReward: (rewardId: string) => Promise<void>;
}

function getRewardArtwork(reward: RewardItem): { src: string; rarity: 'Rare' | 'Uncommon' | 'Relic' } {
  const lower = reward.title.toLowerCase();
  if (lower.includes('shield') || lower.includes('freeze') || lower.includes('streak')) {
    return { src: streakShieldArt, rarity: 'Relic' };
  }
  if (lower.includes('hour') || lower.includes('timer') || lower.includes('focus') || lower.includes('rest')) {
    return { src: focusHourglassArt, rarity: 'Rare' };
  }
  if (reward.category === 'Entertainment') {
    return { src: entertainmentArtifactArt, rarity: 'Rare' };
  }
  if (reward.category === 'Social') {
    return { src: socialCrestArt, rarity: 'Uncommon' };
  }
  return { src: leisureElixirArt, rarity: 'Uncommon' };
}

const RewardFallbackEmblem: React.FC<{ category: RewardItem['category'] }> = ({ category }) => (
  <svg viewBox="0 0 64 64" className="w-10 h-10 text-slate-400" aria-hidden="true">
    {category === 'Entertainment' ? (
      <polygon
        points="32,8 52,20 52,44 32,56 12,44 12,20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    ) : category === 'Social' ? (
      <>
        <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeWidth="1.75" />
        <polygon points="32,16 40,32 32,48 24,32" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </>
    ) : (
      <>
        <path
          d="M24 14h16M27 14v12l-11 20a4 4 0 0 0 3.5 6h25a4 4 0 0 0 3.5-6L37 26V14"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </>
    )}
  </svg>
);

const RewardArtworkThumb: React.FC<{ reward: RewardItem }> = ({ reward }) => {
  const [failed, setFailed] = useState(false);
  const { src, rarity } = getRewardArtwork(reward);

  return (
    <div className="relative aspect-square w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#070b14] border border-slate-800/80 overflow-hidden shrink-0 flex items-center justify-center">
      {!failed ? (
        <img
          src={src}
          alt={reward.title}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <RewardFallbackEmblem category={reward.category} />
      )}
      <span
        className="sr-only"
      >
        {rarity} artifact
      </span>
    </div>
  );
};

export const RewardShopView: React.FC<RewardShopViewProps> = ({
  rewardPoints,
  streakShields,
  rewards,
  onRedeem,
  onCreateReward,
  onDeleteReward,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cost, setCost] = useState(60);
  const [category, setCategory] = useState<RewardItem['category']>('Leisure');
  const [submitting, setSubmitting] = useState(false);
  const [redeemedBanner, setRedeemedBanner] = useState<string | null>(null);
  const [shieldArtFailed, setShieldArtFailed] = useState(false);
  const [rewardsGridRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 });

  const handleRedeem = async (reward: RewardItem) => {
    await onRedeem(reward);
    if (rewardPoints < reward.cost) return;
    setRedeemedBanner(`Redeemed "${reward.title}" for ${reward.cost} pts`);
    setTimeout(() => setRedeemedBanner(null), 4000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onCreateReward({
        title: title.trim(),
        description: description.trim() || 'Personal leisure reward earned through daily focus.',
        cost: Math.max(10, cost),
        category,
      });
      setTitle('');
      setDescription('');
      setCost(60);
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">Reward exchange</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Spend earned points on planned rest and streak protection.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <Coins className="w-4 h-4 text-slate-400" />
            <span className="text-slate-400">Available</span>
            <span className="font-mono font-semibold text-sky-300 tabular-nums">
              {rewardPoints} pts
            </span>
          </div>

          <TactileButton
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-700/80 bg-[#0b1120] text-slate-100 text-xs font-medium hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add reward</span>
          </TactileButton>
        </div>
      </div>

      {streakShields > 0 && (
        <div className="command-card rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#070b14] border border-slate-800/80 overflow-hidden shrink-0 flex items-center justify-center">
              {!shieldArtFailed ? (
                <img
                  src={streakShieldArt}
                  alt="Streak shield relic"
                  onError={() => setShieldArtFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Shield className="w-5 h-5 text-sky-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-100">Streak shields</p>
              <p className="text-xs text-slate-400">
                Automatically absorb missed-day penalties.
              </p>
            </div>
          </div>
          <span className="font-mono text-sm font-semibold text-sky-300 tabular-nums shrink-0">
            {streakShields} held
          </span>
        </div>
      )}

      <AnimatePresence initial={false}>
        {redeemedBanner && (
          <motion.div
            key="redeemed-banner"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="rounded-xl border border-sky-400/35 bg-sky-950/50 px-4 py-3 text-sm text-sky-100"
          >
            {redeemedBanner}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {showAddForm && (
          <motion.form
            key="add-reward-form"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={handleCreate}
            className="system-panel-active rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-100">New reward</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="reward-title" className="block text-xs font-medium text-slate-300">
                  Title
                </label>
                <input
                  id="reward-title"
                  type="text"
                  maxLength={100}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="90 mins gaming, movie night"
                  className="w-full min-h-[42px] rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reward-cost" className="block text-xs font-medium text-slate-300">
                  Point cost
                </label>
                <input
                  id="reward-cost"
                  type="number"
                  min={10}
                  max={10000}
                  step={5}
                  value={cost}
                  onChange={(e) => setCost(Number(e.target.value))}
                  className="w-full min-h-[42px] rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="reward-desc" className="block text-xs font-medium text-slate-300">
                  Notes (optional)
                </label>
                <input
                  id="reward-desc"
                  type="text"
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Condition or details for enjoying this reward"
                  className="w-full min-h-[42px] rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reward-category" className="block text-xs font-medium text-slate-300">
                  Category
                </label>
                <select
                  id="reward-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RewardItem['category'])}
                  className="w-full min-h-[42px] rounded-lg border border-slate-700/80 bg-[#070b14] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
                >
                  <option value="Leisure">Leisure</option>
                  <option value="Entertainment">Entertainment</option>
                  <option value="Social">Social</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <TactileButton
                onClick={() => setShowAddForm(false)}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                Cancel
              </TactileButton>
              <TactileButton
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-5 py-2 rounded-lg system-btn-primary font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Save reward
              </TactileButton>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {rewards.length === 0 ? (
        <div className="system-panel rounded-2xl p-8 text-center">
          <p className="text-slate-300 text-sm">
            No rewards configured yet. Add leisure rewards you want to earn with your daily points.
          </p>
        </div>
      ) : (
        <div ref={rewardsGridRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rewards.map((reward) => {
            const canAfford = rewardPoints >= reward.cost;
            const { rarity } = getRewardArtwork(reward);
            return (
              <div
                key={reward.id}
                className="command-card rounded-2xl p-5 flex flex-col justify-between gap-5 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <RewardArtworkThumb reward={reward} />

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                        {reward.title}
                      </h3>
                      <IconActionButton
                        kick="tilt"
                        onClick={() => onDeleteReward(reward.id)}
                        aria-label={`Delete ${reward.title}`}
                        className="min-w-[32px] min-h-[32px] -mt-1 -mr-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </IconActionButton>
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {rarity} · {reward.category} · {reward.redeemedCount}× redeemed
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">{reward.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3.5 border-t border-slate-800/75">
                  <span className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                    {reward.cost} pts
                  </span>
                  <TactileButton
                    aria-disabled={!canAfford}
                    onClick={() => handleRedeem(reward)}
                    className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      canAfford
                        ? 'system-btn-primary'
                        : 'bg-slate-800/75 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {canAfford ? 'Redeem' : `Need ${reward.cost - rewardPoints} more`}
                  </TactileButton>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
