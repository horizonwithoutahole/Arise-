import React, { useState } from 'react';
import { ArrowRight, Cloud, LogIn, Shield, UserCheck } from 'lucide-react';

interface LoginGateViewProps {
  onSignInWithGoogle: () => Promise<void>;
  onContinueLocally: () => void;
  externalError?: string | null;
}

export const LoginGateView: React.FC<LoginGateViewProps> = ({
  onSignInWithGoogle,
  onContinueLocally,
  externalError,
}) => {
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayError = error || externalError || null;

  const handleGoogleClick = async () => {
    setError(null);
    setLoadingGoogle(true);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete Google sign-in. Please allow popups or continue locally.'
      );
    } finally {
      setLoadingGoogle(false);
    }
  };

  return (
    <div className="min-h-[100dvh] system-backdrop text-slate-100 flex items-center justify-center sys-safe-insets sm:p-6 relative overflow-hidden">
      <img
        src="/src/assets/images/system_gate_backdrop_1796310546730.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none select-none fixed inset-0 w-full h-full object-cover opacity-20"
      />

      <div className="relative z-10 w-full max-w-lg system-panel-active rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2 border-b border-purple-500/20 pb-5">
          <p className="text-xs font-mono uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-sky-400" />
            <span>Arise System Access</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold bg-gradient-to-r from-sky-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent">
            Hunter Log In
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Choose how to store your Hunter progress before creating your profile.
          </p>
        </div>

        <div className="space-y-3.5">
          <button
            type="button"
            disabled={loadingGoogle}
            onClick={handleGoogleClick}
            className="w-full min-h-[54px] px-5 py-3 rounded-2xl system-btn-primary font-semibold text-sm flex items-center justify-between gap-3 transition-all cursor-pointer disabled:opacity-60"
          >
            <span className="flex items-center gap-3 text-left">
              <LogIn className="w-5 h-5 shrink-0" />
              <span>
                <span className="block font-semibold">
                  {loadingGoogle ? 'Connecting to Google...' : 'Sign In with Google'}
                </span>
                <span className="block text-xs font-normal text-slate-900/80">
                  Sync XP, goals, streaks, and rewards across devices
                </span>
              </span>
            </span>
            <Cloud className="w-4 h-4 shrink-0" />
          </button>

          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-slate-800" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
              or
            </span>
            <div className="h-px flex-1 bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={loadingGoogle}
            onClick={onContinueLocally}
            className="w-full min-h-[54px] px-5 py-3 rounded-2xl border border-purple-500/35 bg-slate-950/75 hover:border-sky-400/55 hover:bg-slate-900/90 text-slate-100 font-semibold text-sm flex items-center justify-between gap-3 transition-all cursor-pointer disabled:opacity-60"
          >
            <span className="flex items-center gap-3 text-left">
              <UserCheck className="w-5 h-5 text-purple-300 shrink-0" />
              <span>
                <span className="block font-semibold">Start Locally (No Sign-In)</span>
                <span className="block text-xs font-normal text-slate-400">
                  Save progress on this device · sync with Google anytime later
                </span>
              </span>
            </span>
            <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" />
          </button>
        </div>

        {displayError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200 leading-relaxed"
          >
            {displayError}
          </div>
        )}
      </div>
    </div>
  );
};
