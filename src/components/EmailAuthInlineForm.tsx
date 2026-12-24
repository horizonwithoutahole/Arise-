import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Mail } from 'lucide-react';
import { cn } from '../lib/cn';

interface EmailAuthInlineFormProps {
  /** 'auth' allows toggling Sign In / Create Account; 'link' upgrades a local session in-place */
  variant: 'auth' | 'link';
  initialMode?: 'signin' | 'signup';
  disabled?: boolean;
  compact?: boolean;
  onSubmitSignIn?: (email: string, password: string) => Promise<void>;
  onSubmitSignUp?: (email: string, password: string) => Promise<void>;
  onSubmitLink?: (email: string, password: string) => Promise<void>;
  onCancel?: () => void;
}

export const EmailAuthInlineForm: React.FC<EmailAuthInlineFormProps> = ({
  variant,
  initialMode = 'signup',
  disabled = false,
  compact = false,
  onSubmitSignIn,
  onSubmitSignUp,
  onSubmitLink,
  onCancel,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      if (variant === 'link') {
        await onSubmitLink?.(cleanEmail, password);
      } else if (mode === 'signup') {
        await onSubmitSignUp?.(cleanEmail, password);
      } else {
        await onSubmitSignIn?.(cleanEmail, password);
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete email sign-in.');
    } finally {
      setBusy(false);
    }
  };

  const isDisabled = disabled || busy;

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        'rounded-2xl border border-slate-800/90 bg-[#050912]/90 space-y-3 text-left',
        compact ? 'p-3.5' : 'p-4'
      )}
    >
      {variant === 'auth' ? (
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-0.5">
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                mode === 'signup'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              Create Account
            </button>
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                mode === 'signin'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              Sign In
            </button>
          </div>
          {onCancel && (
            <button
              type="button"
              disabled={isDisabled}
              onClick={onCancel}
              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer"
            >
              Close
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Back up with Email &amp; Password</span>
          </p>
          {onCancel && (
            <button
              type="button"
              disabled={isDisabled}
              onClick={onCancel}
              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        <div>
          <label className="sr-only" htmlFor={`arise-email-${variant}`}>
            Email address
          </label>
          <input
            id={`arise-email-${variant}`}
            type="email"
            autoComplete="email"
            required
            disabled={isDisabled}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Email address"
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-700/85 bg-slate-950/90 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/75"
          />
        </div>

        <div className="relative">
          <label className="sr-only" htmlFor={`arise-password-${variant}`}>
            Password
          </label>
          <input
            id={`arise-password-${variant}`}
            type={showPassword ? 'text' : 'password'}
            autoComplete={variant === 'auth' && mode === 'signin' ? 'current-password' : 'new-password'}
            required
            minLength={6}
            disabled={isDisabled}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              variant === 'auth' && mode === 'signin'
                ? 'Password'
                : 'Create password (6+ characters)'
            }
            className="w-full min-h-[42px] pl-3.5 pr-11 rounded-xl border border-slate-700/85 bg-slate-950/90 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/75"
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-300 leading-relaxed">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isDisabled}
        className="w-full min-h-[44px] px-4 rounded-xl border border-sky-400/45 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
        <span>
          {busy
            ? 'Working...'
            : variant === 'link'
              ? 'Save & Link Email Account'
              : mode === 'signup'
                ? 'Create Email Account'
                : 'Sign In with Email'}
        </span>
      </button>
    </form>
  );
};
