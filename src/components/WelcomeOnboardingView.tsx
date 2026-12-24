import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Bell, Cloud, MoonStar, Shield, Share, Smartphone } from 'lucide-react';
import { AVATAR_OPTIONS, AvatarId, getAvatarOption, normalizeAvatarId } from '../lib/systemEngine';
import { NotificationPrefs } from '../lib/cloudStore';
import { getPlatformNotificationStatus, requestNotificationPermission } from '../lib/notifications';

interface WelcomeOnboardingViewProps {
  initialName?: string;
  initialAvatarId?: AvatarId;
  initialPrefs: NotificationPrefs;
  isGoogleAccount?: boolean;
  accountMode?: 'local' | 'email' | 'google';
  userEmail?: string | null;
  onBack?: () => void;
  onCreateProfile: (payload: {
    displayName: string;
    avatarId: AvatarId;
    notificationPrefs: NotificationPrefs;
  }) => Promise<void> | void;
}

export const WelcomeOnboardingView: React.FC<WelcomeOnboardingViewProps> = ({
  initialName = '',
  initialAvatarId = 'shadow_monarch',
  initialPrefs,
  isGoogleAccount = false,
  accountMode,
  userEmail,
  onBack,
  onCreateProfile,
}) => {
  const [displayName, setDisplayName] = useState(initialName);
  const [avatarId, setAvatarId] = useState<AvatarId>(normalizeAvatarId(initialAvatarId));
  const [reminderTime, setReminderTime] = useState(initialPrefs.reminderTime);
  const [eodTime, setEodTime] = useState(initialPrefs.eodTime);
  const [enablePushOnStart, setEnablePushOnStart] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialName && !displayName) {
      setDisplayName(initialName);
    }
  }, [initialName, displayName]);

  const selectedAvatar = getAvatarOption(avatarId);
  const platformStatus = getPlatformNotificationStatus();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) {
      setError('Please enter your Hunter Name to create your profile.');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      if (enablePushOnStart && !platformStatus.needsIOSInstall && platformStatus.permission === 'default') {
        await requestNotificationPermission();
      }

      await onCreateProfile({
        displayName: cleanName.slice(0, 80),
        avatarId,
        notificationPrefs: {
          enabled: enablePushOnStart,
          reminderTime,
          eodEnabled: enablePushOnStart,
          eodTime,
        },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save your Hunter profile. Please retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen system-backdrop text-slate-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <img
        src="/src/assets/images/system_gate_backdrop_1796310546730.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none select-none fixed inset-0 w-full h-full object-cover opacity-20"
      />
      <div className="relative z-10 w-full max-w-2xl system-panel-active rounded-3xl p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-purple-500/20 pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-mono uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              <span>System Awakening</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold bg-gradient-to-r from-sky-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent">
              Create Your Hunter Profile
            </h1>
            <p className="text-sm text-slate-400">
              Set your identity and daily check-in schedule to enter Arise System.
            </p>
            {(accountMode === 'google' || (!accountMode && isGoogleAccount)) && (
              <p className="text-xs text-sky-300 flex items-center gap-1.5 pt-0.5">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>Connected with Google{userEmail ? ` (${userEmail})` : ''}</span>
              </p>
            )}
            {accountMode === 'email' && (
              <p className="text-xs text-sky-300 flex items-center gap-1.5 pt-0.5">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>Connected with Email{userEmail ? ` (${userEmail})` : ''}</span>
              </p>
            )}
            {accountMode === 'local' && (
              <p className="text-xs text-violet-300 flex items-center gap-1.5 pt-0.5">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Started locally · Partner Link ready · back up anytime</span>
              </p>
            )}
          </div>

          <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-purple-400/60 bg-slate-950 shrink-0 shadow-[0_0_24px_-6px_rgba(168,85,247,0.6)] self-start sm:self-center">
            <img
              src={selectedAvatar.imagePath}
              alt={selectedAvatar.label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Profile Creation Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="welcome-hunter-name" className="block text-xs font-medium text-slate-300">
              Hunter Name
            </label>
            <input
              id="welcome-hunter-name"
              type="text"
              maxLength={80}
              autoFocus
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter your name (e.g., Sung Jin-Woo)"
              className="w-full min-h-[46px] rounded-xl border border-purple-500/30 bg-slate-950/80 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Select Avatar Crest</span>
              <span className="text-xs text-purple-300">{selectedAvatar.label}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {AVATAR_OPTIONS.map((opt) => {
                const selected = avatarId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatarId(opt.id)}
                    className={`rounded-xl p-2 text-left transition-all cursor-pointer border ${
                      selected
                        ? 'border-purple-400/75 bg-purple-950/40 shadow-[0_0_18px_-6px_rgba(168,85,247,0.55)]'
                        : 'border-slate-800 bg-slate-950/65 hover:border-sky-400/40'
                    }`}
                  >
                    <div className="aspect-square rounded-lg overflow-hidden bg-slate-900 mb-2">
                      <img
                        src={opt.imagePath}
                        alt={opt.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="text-xs font-semibold text-slate-100 truncate">{opt.label}</p>
                    <p className="text-[11px] text-slate-400 truncate">{opt.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="welcome-reminder-time"
                className="text-xs font-medium text-slate-300 inline-flex items-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5 text-sky-400" />
                <span>Daily Quest Reminder</span>
              </label>
              <input
                id="welcome-reminder-time"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="welcome-eod-time"
                className="text-xs font-medium text-purple-200 inline-flex items-center gap-1.5"
              >
                <MoonStar className="w-3.5 h-3.5 text-purple-400" />
                <span>End-of-Day Progress Log</span>
              </label>
              <input
                id="welcome-eod-time"
                type="time"
                value={eodTime}
                onChange={(e) => setEodTime(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-purple-500/25 bg-slate-950/80 px-3.5 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enablePushOnStart}
              onChange={(e) => setEnablePushOnStart(e.target.checked)}
              className="w-4 h-4 accent-purple-400 cursor-pointer"
            />
            <span>Enable daily quest &amp; end-of-day reminder alerts</span>
          </label>

          {platformStatus.needsIOSInstall && (
            <div className="rounded-xl border border-sky-400/30 bg-sky-950/30 px-3.5 py-2.5 text-xs text-sky-100 flex items-start gap-2">
              <Smartphone className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                On iPhone/iPad, tap Safari{' '}
                <strong className="inline-flex items-center gap-0.5 text-sky-300">
                  Share <Share className="w-3 h-3 inline" />
                </strong>{' '}
                &rarr; <strong className="text-sky-300">Add to Home Screen</strong> after entering to enable iOS lock-screen push notifications.
              </span>
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-400 font-medium" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            {onBack && (
              <button
                type="button"
                disabled={submitting}
                onClick={onBack}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900/80 text-slate-200 text-sm font-medium hover:border-purple-400/50 transition-colors cursor-pointer disabled:opacity-60"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Log In</span>
              </button>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl system-btn-primary font-semibold text-sm transition-all cursor-pointer disabled:opacity-60"
            >
              <span>{submitting ? 'Creating Profile...' : 'Create Profile & Enter'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
