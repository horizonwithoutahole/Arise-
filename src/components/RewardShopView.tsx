import React, { useState } from 'react';
import { Coins, Plus, Shield, Trash2 } from 'lucide-react';
import { RewardItem } from '../lib/systemEngine';

interface RewardShopViewProps {
  rewardPoints: number;
  streakShields: number;
  rewards: RewardItem[];
  onRedeem: (reward: RewardItem) => Promise<void>;
  onCreateReward: (reward: Omit<RewardItem, 'id' | 'redeemedCount'>) => Promise<void>;
  onDeleteReward: (rewardId: string) => Promise<void>;
}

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

  const handleRedeem = async (reward: RewardItem) => {
    await onRedeem(reward);
    if (rewardPoints < reward.cost) return;
    setRedeemedBanner(`Redeemed "${reward.title}" for ${reward.cost} pts.`);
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
          <h2 className="text-xl font-semibold text-slate-100">Reward Exchange</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Spend points earned from completed tasks on guilt-free leisure and streak protection.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5 text-sm">
            <Coins className="w-4 h-4 text-sky-400" />
            <span className="text-slate-400">Available</span>
            <span className="font-mono font-semibold text-sky-300 tabular-nums">
              {rewardPoints} pts
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-300 text-sm font-medium hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Custom Reward</span>
          </button>
        </div>
      </div>

      {streakShields > 0 && (
        <div className="system-panel rounded-xl px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-slate-200">
            <Shield className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              Active Streak Shields ready to absorb missed-day penalties automatically.
            </span>
          </div>
          <span className="font-mono text-sm font-semibold text-sky-300 tabular-nums shrink-0">
            {streakShields} held
          </span>
        </div>
      )}

      {redeemedBanner && (
        <div className="rounded-xl border border-sky-400/40 bg-sky-950/60 px-4 py-3 text-sm text-sky-100">
          {redeemedBanner}
        </div>
      )}

      {showAddForm && (
        <form onSubmit={handleCreate} className="system-panel-active rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-100">New Leisure Reward</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="reward-title" className="block text-xs font-medium text-slate-300">
                Reward Title
              </label>
              <input
                id="reward-title"
                type="text"
                maxLength={100}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 90 mins RPG Gaming, Movie Theater Night"
                className="w-full min-h-[44px] rounded-xl border border-sky-500/20 bg-slate-950/70 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reward-cost" className="block text-xs font-medium text-slate-300">
                Point Cost
              </label>
              <input
                id="reward-cost"
                type="number"
                min={10}
                max={10000}
                step={5}
                value={cost}
                onChange={(e) => setCost(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-sky-500/20 bg-slate-950/70 px-3.5 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="reward-desc" className="block text-xs font-medium text-slate-300">
                Notes (Optional)
              </label>
              <input
                id="reward-desc"
                type="text"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Condition or details for enjoying this reward"
                className="w-full min-h-[44px] rounded-xl border border-sky-500/20 bg-slate-950/70 px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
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
                className="w-full min-h-[44px] rounded-xl border border-sky-500/20 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
              >
                <option value="Leisure">Leisure</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Social">Social</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 py-2 text-sm text-slate-300 hover:text-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 transition-colors cursor-pointer"
            >
              Save Reward
            </button>
          </div>
        </form>
      )}

      {rewards.length === 0 ? (
        <div className="system-panel rounded-2xl p-8 text-center space-y-3">
          <p className="text-slate-300 text-sm">
            No rewards configured yet. Add leisure rewards you want to earn with your daily points.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rewards.map((reward) => {
            const canAfford = rewardPoints >= reward.cost;
            return (
              <div
                key={reward.id}
                className="system-panel rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-slate-100 leading-snug">
                      {reward.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onDeleteReward(reward.id)}
                      aria-label={`Delete ${reward.title}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-400">
                    <span>{reward.category}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Redeemed {reward.redeemedCount}×</span>
                  </p>
                  <p className="text-sm text-slate-300 leading-relaxed">{reward.description}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                  <span className="font-mono text-sm font-semibold text-purple-300 tabular-nums">
                    {reward.cost} pts
                  </span>
                  <button
                    type="button"
                    aria-disabled={!canAfford}
                    onClick={() => handleRedeem(reward)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      canAfford
                        ? 'system-btn-primary'
                        : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {canAfford ? 'Redeem' : `Need ${reward.cost - rewardPoints} more`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
