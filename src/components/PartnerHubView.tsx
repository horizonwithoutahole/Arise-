import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Flame,
  KeyRound,
  Link2,
  ListChecks,
  Loader2,
  LogIn,
  Mail,
  Plus,
  RefreshCw,
  Repeat,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  Unlink,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_KEYS,
  AttributeKey,
  DIFFICULTY_TABLE,
  getAvatarOption,
  getLocalDateKey,
  TaskDifficulty,
} from '../lib/systemEngine';
import {
  normalizeInviteCodeInput,
  PartnerInviteDoc,
  PartnerMemberSnapshot,
  PartnershipDoc,
  SharedPartnerItem,
} from '../lib/partnerStore';
import { cn } from '../lib/cn';
import { TactileButton } from './MotionPrimitives';
import { CommandTab } from './CommandNavigation';
import { ShiftRotaState } from '../lib/shiftRotaEngine';
import { findPartnerFreeWindows } from '../lib/partnerFreeWindows';

import { EmailAuthInlineForm } from './EmailAuthInlineForm';

interface PartnerHubViewProps {
  isCloudSignedIn: boolean;
  isAnonymousSession: boolean;
  onStartLocally: () => Promise<void>;
  onSignInWithGoogle: () => Promise<void>;
  onSignInWithEmail: (email: string, password: string) => Promise<void>;
  onSignUpWithEmail: (email: string, password: string) => Promise<void>;
  onLinkWithEmail: (email: string, password: string) => Promise<void>;
  onLinkWithGoogle: () => Promise<void>;
  currentUid: string | null;
  partnership: PartnershipDoc | null;
  partnerUid: string | null;
  partnerMember: PartnerMemberSnapshot | null;
  sharedItems: SharedPartnerItem[];
  activeInvite: PartnerInviteDoc | null;
  onGenerateInvite: () => Promise<void>;
  onRevokeInvite: () => Promise<void>;
  onClaimInvite: (code: string) => Promise<void>;
  onEndPartnership: () => Promise<void>;
  onAssignQuestToPartner: (draft: {
    title: string;
    difficulty: TaskDifficulty;
    primaryStat: AttributeKey;
    scheduledDate: string;
  }) => Promise<void>;
  onDeleteSharedItem: (itemId: string) => Promise<void>;
  onSavePartnerPenaltyBank: (tasks: string[]) => Promise<void>;
  onSendLivePenaltyTask: (taskText: string) => Promise<void>;
  onClearLivePenaltyTask: () => Promise<void>;
  onNavigateTab: (tab: CommandTab) => void;
  myRota?: ShiftRotaState;
  partnerRota?: ShiftRotaState | null;
}

const DIFFICULTIES: TaskDifficulty[] = ['E', 'D', 'C', 'B', 'A', 'S'];

function formatRemainingCountdown(expiresAt: number | null, nowMs: number): string {
  if (!expiresAt) return 'Active';
  const diffSec = Math.max(0, Math.floor((expiresAt - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatInviteExpiry(expiresAt: number, nowMs: number): string {
  const diffMs = Math.max(0, expiresAt - nowMs);
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `Expires in ${hours}h ${mins}m`;
  if (mins > 0) return `Expires in ${mins}m`;
  return 'Expiring soon';
}

export const PartnerHubView: React.FC<PartnerHubViewProps> = ({
  isCloudSignedIn,
  isAnonymousSession,
  onStartLocally,
  onSignInWithGoogle,
  onSignInWithEmail,
  onSignUpWithEmail,
  onLinkWithEmail,
  onLinkWithGoogle,
  currentUid,
  partnership,
  partnerUid,
  partnerMember,
  sharedItems,
  activeInvite,
  onGenerateInvite,
  onRevokeInvite,
  onClaimInvite,
  onEndPartnership,
  onAssignQuestToPartner,
  onDeleteSharedItem,
  onSavePartnerPenaltyBank,
  onSendLivePenaltyTask,
  onClearLivePenaltyTask,
  onNavigateTab,
  myRota,
  partnerRota,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [authBusy, setAuthBusy] = useState<'local' | 'google' | 'link_google' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showEmailAuth, setShowEmailAuth] = useState(false);
  const [showBackupEmail, setShowBackupEmail] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [confirmUnpair, setConfirmUnpair] = useState(false);
  const [unpairBusy, setUnpairBusy] = useState(false);

  // Assign Quest form
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDifficulty, setAssignDifficulty] = useState<TaskDifficulty>('C');
  const [assignStat, setAssignStat] = useState<AttributeKey>('STR');
  const [assignDate, setAssignDate] = useState(() => getLocalDateKey());
  const [assignBusy, setAssignBusy] = useState(false);

  // Partner Penalty Bank editor
  const [newBankTask, setNewBankTask] = useState('');
  const [bankBusy, setBankBusy] = useState(false);

  // Live Penalty Task sender
  const [liveTaskInput, setLiveTaskInput] = useState('');
  const [liveTaskBusy, setLiveTaskBusy] = useState(false);

  const [nudgeSentLabel, setNudgeSentLabel] = useState<string | null>(null);
  const [nudgeBusy, setNudgeBusy] = useState(false);

  const handleQuickPartnerPing = async (kind: 'cheer' | 'nudge') => {
    if (nudgeBusy || !partnerMember) return;
    setNudgeBusy(true);
    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      await onAssignQuestToPartner({
        title:
          kind === 'cheer'
            ? `Partner Cheer: Keep your ${partnerMember.currentStreak}d streak alive!`
            : `Partner Nudge: Knock out one quick 5-min quest today`,
        difficulty: 'E',
        primaryStat: 'VIT',
        scheduledDate: todayStr,
      });
      setNudgeSentLabel(kind === 'cheer' ? 'Cheer sent' : 'Nudge sent');
      setTimeout(() => setNudgeSentLabel(null), 3000);
    } finally {
      setNudgeBusy(false);
    }
  };

  const shouldTick = Boolean(
    activeInvite || (partnerMember?.inPenaltyDimension && partnerMember.penaltyExpiresAt)
  );

  useEffect(() => {
    if (!shouldTick) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [shouldTick]);

  const partnerPenaltyBank = useMemo(() => {
    if (!partnership || !partnerUid) return [];
    return partnership.penaltyBankFor?.[partnerUid] ?? [];
  }, [partnership, partnerUid]);

  const ownPartnerBankCount = useMemo(() => {
    if (!partnership || !currentUid) return 0;
    return (partnership.penaltyBankFor?.[currentUid] ?? []).length;
  }, [partnership, currentUid]);

  const partnerLiveTask = useMemo(() => {
    if (!partnership || !partnerUid) return null;
    return partnership.livePenaltyTaskFor?.[partnerUid] ?? null;
  }, [partnership, partnerUid]);

  const questsAssignedToPartner = useMemo(() => {
    if (!partnerUid) return [];
    return sharedItems
      .filter((item) => item.kind === 'assigned_quest' && item.assigneeUid === partnerUid)
      .sort((a, b) => (b.scheduledDate ?? b.createdAt).localeCompare(a.scheduledDate ?? a.createdAt));
  }, [sharedItems, partnerUid]);

  const sharedCounts = useMemo(() => {
    let quests = 0;
    let goals = 0;
    let habits = 0;
    for (const item of sharedItems) {
      if (item.kind === 'shared_quest' || item.kind === 'assigned_quest') quests += 1;
      else if (item.kind === 'shared_goal') goals += 1;
      else if (item.kind === 'shared_habit') habits += 1;
    }
    return { quests, goals, habits };
  }, [sharedItems]);

  const sharedFreeWindows = useMemo(() => {
    if (!myRota || !partnerRota) return [];
    return findPartnerFreeWindows({
      todayKey: getLocalDateKey(),
      myRota,
      partnerRota,
      horizonDays: 14,
      limit: 3,
    });
  }, [myRota, partnerRota]);

  const handleCopyCode = async () => {
    if (!activeInvite?.code) return;
    try {
      await navigator.clipboard.writeText(activeInvite.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleGenerate = async () => {
    setInviteBusy(true);
    setClaimError(null);
    try {
      await onGenerateInvite();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not generate pairing code.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRevoke = async () => {
    setInviteBusy(true);
    try {
      await onRevokeInvite();
    } finally {
      setInviteBusy(false);
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeInviteCodeInput(codeInput);
    if (normalized.length !== 6) {
      setClaimError('Enter all 6 characters of your partner code.');
      return;
    }
    setClaimBusy(true);
    setClaimError(null);
    try {
      await onClaimInvite(normalized);
      setCodeInput('');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not link partner code.');
    } finally {
      setClaimBusy(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = assignTitle.trim();
    if (!clean) return;
    setAssignBusy(true);
    try {
      await onAssignQuestToPartner({
        title: clean,
        difficulty: assignDifficulty,
        primaryStat: assignStat,
        scheduledDate: assignDate || getLocalDateKey(),
      });
      setAssignTitle('');
    } finally {
      setAssignBusy(false);
    }
  };

  const handleAddPenaltyBankTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newBankTask.trim().slice(0, 100);
    if (!clean || partnerPenaltyBank.length >= 30) return;
    if (partnerPenaltyBank.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setNewBankTask('');
      return;
    }
    setBankBusy(true);
    try {
      await onSavePartnerPenaltyBank([...partnerPenaltyBank, clean]);
      setNewBankTask('');
    } finally {
      setBankBusy(false);
    }
  };

  const handleRemovePenaltyBankTask = async (idx: number) => {
    setBankBusy(true);
    try {
      const next = partnerPenaltyBank.filter((_, i) => i !== idx);
      await onSavePartnerPenaltyBank(next);
    } finally {
      setBankBusy(false);
    }
  };

  const handleSendLiveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = liveTaskInput.trim().slice(0, 120);
    if (!clean) return;
    setLiveTaskBusy(true);
    try {
      await onSendLivePenaltyTask(clean);
      setLiveTaskInput('');
    } finally {
      setLiveTaskBusy(false);
    }
  };

  const handleConfirmUnpair = async () => {
    setUnpairBusy(true);
    try {
      await onEndPartnership();
      setConfirmUnpair(false);
    } finally {
      setUnpairBusy(false);
    }
  };

  const handleStartLocallyClick = async () => {
    setAuthError(null);
    setAuthBusy('local');
    try {
      await onStartLocally();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to start local Partner session.');
    } finally {
      setAuthBusy(null);
    }
  };

  const handleGoogleAuthClick = async () => {
    setAuthError(null);
    setAuthBusy('google');
    try {
      await onSignInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setAuthBusy(null);
    }
  };

  const handleLinkGoogleClick = async () => {
    setBackupError(null);
    setAuthBusy('link_google');
    try {
      await onLinkWithGoogle();
      setShowBackupEmail(false);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Unable to back up with Google.');
    } finally {
      setAuthBusy(null);
    }
  };

  const renderLocalBackupCard = () => {
    if (!isAnonymousSession) return null;
    return (
      <section className="rounded-2xl border border-slate-800/85 bg-[#080d18] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-xs font-medium text-sky-300 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span>Started Locally · Optional Backup</span>
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your Partner Link works live on this device without signing in. Attach an Email or Google account anytime to keep this link and your progress synced across devices.
            </p>
          </div>
          {!showBackupEmail && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={authBusy !== null}
                onClick={() => {
                  setBackupError(null);
                  setShowBackupEmail(true);
                }}
                className="min-h-[40px] px-3.5 rounded-xl border border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/20 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5" />
                Back Up with Email
              </button>
              <button
                type="button"
                disabled={authBusy !== null}
                onClick={handleLinkGoogleClick}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-700/80 bg-slate-900/75 hover:border-sky-400/45 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {authBusy === 'link_google' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogIn className="w-3.5 h-3.5" />
                )}
                Back Up with Google
              </button>
            </div>
          )}
        </div>

        {showBackupEmail && (
          <EmailAuthInlineForm
            variant="link"
            compact
            disabled={authBusy !== null}
            onSubmitLink={async (email, password) => {
              await onLinkWithEmail(email, password);
              setShowBackupEmail(false);
            }}
            onCancel={() => setShowBackupEmail(false)}
          />
        )}

        {backupError && (
          <p role="alert" className="text-xs text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{backupError}</span>
          </p>
        )}
      </section>
    );
  };

  if (!isCloudSignedIn) {
    return (
      <div className="max-w-xl mx-auto space-y-5">
        <div className="rounded-2xl border border-slate-800/85 bg-[#080d18] p-6 sm:p-8 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-2xl border border-violet-400/35 bg-violet-500/12 flex items-center justify-center text-violet-300">
            <Users className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold text-slate-100">Partner Link</h1>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Pair with another hunter using a single-use code to share quests, goals, habits, shift rotas, and Penalty Dimension trials.
            </p>
          </div>

          <div className="space-y-3 max-w-md mx-auto">
            <TactileButton
              type="button"
              disabled={authBusy !== null}
              onClick={handleStartLocallyClick}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl system-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-55"
            >
              {authBusy === 'local' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserCheck className="w-4 h-4" />
              )}
              {authBusy === 'local' ? 'Starting locally...' : 'Start Locally (No Sign-In)'}
            </TactileButton>
            <p className="text-[11px] text-slate-400">
              Activates Partner Link on this device immediately. Attach Email or Google anytime later.
            </p>

            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-slate-800" />
              <span className="text-xs text-slate-400">
                or sign in across devices
              </span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            {!showEmailAuth ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={authBusy !== null}
                  onClick={() => {
                    setAuthError(null);
                    setShowEmailAuth(true);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-700/85 bg-slate-900/75 hover:border-sky-400/50 text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Mail className="w-4 h-4 text-sky-400" />
                  Sign in with Email
                </button>
                <button
                  type="button"
                  disabled={authBusy !== null}
                  onClick={handleGoogleAuthClick}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-700/85 bg-slate-900/75 hover:border-violet-400/50 text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {authBusy === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4 text-violet-300" />
                  )}
                  Sign in with Google
                </button>
              </div>
            ) : (
              <EmailAuthInlineForm
                variant="auth"
                compact
                disabled={authBusy !== null}
                onSubmitSignIn={onSignInWithEmail}
                onSubmitSignUp={onSignUpWithEmail}
                onCancel={() => setShowEmailAuth(false)}
              />
            )}

            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200 text-left leading-relaxed"
              >
                {authError}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Unpaired state
  if (!partnership || !partnerMember || !partnerUid) {
    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <header className="space-y-1">
          <p className="text-xs font-medium text-violet-300/90">
            Partner Protocol
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-100">
            Link a Partner Hunter
          </h1>
          <p className="text-sm text-slate-400">
            Pair two accounts with a single-use 6-character code to sync rotas, share quests, goals, and habits, and curate Penalty Dimension trials.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Generate Single-Use Code */}
          <section className="rounded-2xl border border-slate-800/85 bg-[#080d18] p-5 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-100 font-display font-semibold">
                <KeyRound className="w-4 h-4 text-sky-400" />
                <h2>Generate Pairing Code</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Create a one-time code valid for 24 hours. Share it with your partner to link both accounts automatically.
              </p>
            </div>

            {activeInvite && activeInvite.status === 'pending' && activeInvite.expiresAt > nowMs ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-sky-400/35 bg-sky-500/8 px-4 py-4 text-center space-y-1.5">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tracking-[0.3em] text-sky-200 select-all">
                    {activeInvite.code}
                  </div>
                  <p className="text-[11px] font-mono text-slate-400">
                    Single-use · {formatInviteExpiry(activeInvite.expiresAt, nowMs)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <TactileButton
                    type="button"
                    onClick={handleCopyCode}
                    className="flex-1 min-h-[44px] rounded-xl system-btn-primary text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedCode ? 'Copied' : 'Copy Code'}
                  </TactileButton>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={handleGenerate}
                    title="Generate a fresh code"
                    className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-slate-700/80 bg-slate-900/70 text-slate-300 hover:text-white hover:border-slate-600 flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={cn('w-4 h-4', inviteBusy && 'animate-spin')} />
                  </button>
                  <button
                    type="button"
                    disabled={inviteBusy}
                    onClick={handleRevoke}
                    title="Revoke code"
                    className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-slate-800 bg-slate-950/60 text-slate-400 hover:text-rose-300 hover:border-rose-500/40 flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <TactileButton
                type="button"
                disabled={inviteBusy}
                onClick={handleGenerate}
                className="w-full min-h-[44px] rounded-xl system-btn-primary text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {inviteBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                Generate Single-Use Code
              </TactileButton>
            )}
          </section>

          {/* Enter Partner Code */}
          <section className="rounded-2xl border border-slate-800/85 bg-[#080d18] p-5 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-100 font-display font-semibold">
                <Link2 className="w-4 h-4 text-violet-400" />
                <h2>Enter Partner Code</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Have a 6-character code from your partner? Enter it below to complete the link immediately.
              </p>
            </div>

            <form onSubmit={handleClaim} className="space-y-3">
              <div>
                <label htmlFor="partner-code-input" className="sr-only">
                  6-character partner code
                </label>
                <input
                  id="partner-code-input"
                  type="text"
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={6}
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(normalizeInviteCodeInput(e.target.value));
                    if (claimError) setClaimError(null);
                  }}
                  placeholder="A7K9M2"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-700/85 bg-[#050912] text-center font-mono text-xl tracking-[0.28em] text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-violet-400/70"
                />
              </div>

              {claimError && (
                <p className="text-xs text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{claimError}</span>
                </p>
              )}

              <TactileButton
                type="submit"
                disabled={claimBusy || codeInput.length !== 6}
                className="w-full min-h-[44px] rounded-xl border border-violet-400/45 bg-violet-500/20 hover:bg-violet-500/30 text-violet-100 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45"
              >
                {claimBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                Link Partner
              </TactileButton>
            </form>
          </section>
        </div>

        {renderLocalBackupCard()}
      </div>
    );
  }

  // Paired State
  const partnerAvatar = getAvatarOption(partnerMember.avatarId);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Live Partner Penalty Dimension Alert */}
      {partnerMember.inPenaltyDimension && (
        <section
          aria-label="Partner Penalty Dimension Alert"
          className="rounded-2xl border border-rose-500/35 bg-[#120a12] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl border border-rose-500/45 bg-rose-500/15 flex items-center justify-center text-rose-300 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-rose-300">
                  Live Penalty Dimension
                </p>
                <h2 className="font-display text-lg font-bold text-slate-50">
                  {partnerMember.displayName} is in a Penalty Trial
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Send a live trial task right now — it appears immediately inside their Penalty modal.
                </p>
              </div>
            </div>
            <div className="text-right font-mono">
              <span className="block text-[11px] text-rose-300/85">
                Remaining
              </span>
              <span className="text-xl font-bold text-rose-200 tabular-nums">
                {formatRemainingCountdown(partnerMember.penaltyExpiresAt, nowMs)}
              </span>
            </div>
          </div>

          {partnerLiveTask && (
            <div className="rounded-xl border border-rose-400/30 bg-black/35 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-rose-300">
                  Active Live Task Sent
                </span>
                <p className="text-sm text-slate-100 font-medium break-words">
                  {partnerLiveTask.task}
                </p>
              </div>
              <button
                type="button"
                disabled={liveTaskBusy}
                onClick={async () => {
                  setLiveTaskBusy(true);
                  try {
                    await onClearLivePenaltyTask();
                  } finally {
                    setLiveTaskBusy(false);
                  }
                }}
                className="min-h-[36px] px-2.5 rounded-lg text-xs text-slate-400 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer shrink-0"
              >
                Clear
              </button>
            </div>
          )}

          <form onSubmit={handleSendLiveTask} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={120}
              value={liveTaskInput}
              onChange={(e) => setLiveTaskInput(e.target.value)}
              placeholder={`Assign a live trial task for ${partnerMember.displayName}...`}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-rose-500/35 bg-[#070a12] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400/75"
            />
            <TactileButton
              type="submit"
              disabled={liveTaskBusy || !liveTaskInput.trim()}
              className="min-h-[44px] px-4 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 shrink-0"
            >
              {liveTaskBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {partnerLiveTask ? 'Replace Live Task' : 'Send Live Task'}
            </TactileButton>
          </form>
        </section>
      )}

      {/* Partner Status Header */}
      <section className="border-t border-slate-800/75 pt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full overflow-hidden border border-violet-400/40 bg-[#060a14] shrink-0">
              <img
                src={partnerAvatar.imagePath}
                alt={partnerMember.displayName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-violet-300">
                Linked Partner
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-100 truncate">
                {partnerMember.displayName}
              </h1>
              <p className="text-xs font-mono text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                <span className="text-violet-300 font-semibold">{partnerMember.rank}-Rank</span>
                <span>·</span>
                <span>Lv. {partnerMember.level}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-amber-300/90">
                  <Flame className="w-3.5 h-3.5" />
                  {partnerMember.currentStreak}d streak
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={nudgeBusy}
              onClick={() => void handleQuickPartnerPing('cheer')}
              className="btn-secondary min-h-[38px] px-3.5 text-xs text-emerald-200 border-emerald-400/35 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
              <span>{nudgeSentLabel === 'Cheer sent' ? 'Cheer sent!' : 'Send Cheer'}</span>
            </button>
            <button
              type="button"
              disabled={nudgeBusy}
              onClick={() => void handleQuickPartnerPing('nudge')}
              className="btn-secondary min-h-[38px] px-3.5 text-xs text-sky-200 border-sky-400/35 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-sky-300" />
              <span>{nudgeSentLabel === 'Nudge sent' ? 'Nudge sent!' : 'Send Nudge'}</span>
            </button>
            {!confirmUnpair ? (
              <button
                type="button"
                onClick={() => setConfirmUnpair(true)}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-800 bg-slate-950/70 text-xs font-medium text-slate-400 hover:text-rose-300 hover:border-rose-500/40 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
                Unpair
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/35 px-3 py-1.5">
                <span className="text-xs text-rose-200">End link?</span>
                <button
                  type="button"
                  disabled={unpairBusy}
                  onClick={handleConfirmUnpair}
                  className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/30 hover:bg-rose-500/45 text-rose-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {unpairBusy ? 'Ending...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  disabled={unpairBusy}
                  onClick={() => setConfirmUnpair(false)}
                  className="min-h-[32px] px-2 rounded-lg text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Seamless Cross-Tab Quick Links */}
        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/75">
          {[
            {
              key: 'calendar',
              tab: 'calendar' as CommandTab,
              label: 'Shared Rota',
              meta: 'Both shifts',
              Icon: CalendarDays,
            },
            {
              key: 'today',
              tab: 'today' as CommandTab,
              label: 'Shared Quests',
              meta: `${sharedCounts.quests + sharedCounts.habits} active`,
              Icon: ListChecks,
            },
            {
              key: 'goals',
              tab: 'goals' as CommandTab,
              label: 'Shared Goals',
              meta: `${sharedCounts.goals} active`,
              Icon: Target,
            },
          ].map(({ key, tab, label, meta, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => onNavigateTab(tab)}
              className="min-h-[54px] px-3 py-2 rounded-xl border border-slate-800/80 bg-[#0b1222]/85 hover:border-violet-400/40 hover:bg-violet-500/8 text-left transition-colors cursor-pointer flex items-center gap-2.5"
            >
              <Icon className="w-4 h-4 text-violet-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">{label}</div>
                <div className="text-[11px] font-mono text-slate-400 truncate">{meta}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Shared Free Windows (Partner Rota Overlap Suggestions) */}
      {sharedFreeWindows.length > 0 && (
        <section className="rounded-2xl border border-slate-800/85 bg-[#080e1c]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Best Shared Free Windows
              </h3>
              <p className="text-xs text-slate-400">
                Next overlapping gaps between your rota and {partnerMember?.displayName || 'your partner'}&apos;s shifts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('calendar')}
              className="text-xs text-sky-300 hover:text-sky-200 whitespace-nowrap cursor-pointer"
            >
              View Calendar
            </button>
          </div>

          <div className="divide-y divide-slate-800/75 rounded-xl border border-slate-800/80 bg-slate-950/60">
            {sharedFreeWindows.map((win) => (
              <div
                key={win.dateKey}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    <span>{win.dayLabel}</span>
                    <span className="font-mono tabular-nums text-sky-300">{win.windowLabel}</span>
                    {win.bothConfirmedOff && (
                      <span className="text-[11px] font-mono text-emerald-300">· Both Off</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                    You: {win.myShiftLabel} · Partner: {win.partnerShiftLabel} · {Math.round(win.overlapMinutes / 60 * 10) / 10}h overlap
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAssignDate(win.dateKey);
                    if (!assignTitle.trim()) {
                      setAssignTitle(`Shared session (${win.dayLabel})`);
                    }
                  }}
                  className="min-h-[36px] px-3 rounded-lg border border-sky-400/35 bg-sky-500/12 hover:bg-sky-500/20 text-xs font-semibold text-sky-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Use Date
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Assign a Quest to Partner */}
        <section className="rounded-2xl border border-slate-800/85 bg-[#080d18] p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-slate-100">
              Assign a Quest to {partnerMember.displayName}
            </h2>
            <p className="text-xs text-slate-400">
              Lands directly on their Quests board for the chosen date with an assigned tag.
            </p>
          </div>

          <form onSubmit={handleAssignSubmit} className="space-y-3">
            <input
              type="text"
              maxLength={160}
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              placeholder={`e.g. 20 min evening walk together`}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-700/85 bg-[#050912] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/70"
            />

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-400">
                  Rank
                </label>
                <select
                  value={assignDifficulty}
                  onChange={(e) => setAssignDifficulty(e.target.value as TaskDifficulty)}
                  className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-700/80 bg-[#050912] text-xs font-mono text-slate-100 focus:outline-none focus:border-violet-400/70"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}-Rank (+{DIFFICULTY_TABLE[d].baseXp} XP)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-400">
                  Stat
                </label>
                <select
                  value={assignStat}
                  onChange={(e) => setAssignStat(e.target.value as AttributeKey)}
                  className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-700/80 bg-[#050912] text-xs font-mono text-slate-100 focus:outline-none focus:border-violet-400/70"
                >
                  {ATTRIBUTE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {key} · {ATTRIBUTE_DEFINITIONS[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-400">
                  Date
                </label>
                <input
                  type="date"
                  value={assignDate}
                  onChange={(e) => setAssignDate(e.target.value)}
                  className="w-full min-h-[40px] px-2 rounded-lg border border-slate-700/80 bg-[#050912] text-xs font-mono text-slate-100 focus:outline-none focus:border-violet-400/70"
                />
              </div>
            </div>

            <TactileButton
              type="submit"
              disabled={assignBusy || !assignTitle.trim()}
              className="w-full min-h-[44px] rounded-xl system-btn-primary text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              {assignBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Assign Quest
            </TactileButton>
          </form>

          {/* Quests You Assigned */}
          <div className="pt-2 border-t border-slate-800/75 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                Assigned to {partnerMember.displayName}
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                {questsAssignedToPartner.length}
              </span>
            </div>

            {questsAssignedToPartner.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No quests assigned yet. Send one above and it will appear on their Quests board.
              </p>
            ) : (
              <ul className="divide-y divide-slate-800/70 max-h-60 overflow-y-auto">
                {questsAssignedToPartner.map((q) => {
                  const done = Boolean(q.memberProgress?.[partnerUid]?.completed);
                  return (
                    <li
                      key={q.id}
                      className="py-2.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            'text-sm font-medium truncate',
                            done ? 'text-slate-400 line-through' : 'text-slate-100'
                          )}
                        >
                          {q.title}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>{q.difficulty}-Rank</span>
                          <span>·</span>
                          <span>{q.scheduledDate ?? 'Today'}</span>
                          <span>·</span>
                          <span className={done ? 'text-emerald-400' : 'text-violet-300'}>
                            {done ? 'Completed ✓' : 'Pending'}
                          </span>
                        </p>
                      </div>
                      {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                      <button
                        type="button"
                        onClick={() => onDeleteSharedItem(q.id)}
                        aria-label={`Delete assigned quest ${q.title}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Curate Partner's Penalty Task Bank */}
        <section className="rounded-2xl border border-slate-800/85 bg-[#080d18] p-5 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-100">
                {partnerMember.displayName}&apos;s Penalty Task Bank
              </h2>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {partnerPenaltyBank.length}/30
              </span>
            </div>
            <p className="text-xs text-slate-400">
              When {partnerMember.displayName} enters the Penalty Dimension and picks Partner Trial, these tasks appear for them.
            </p>
          </div>

          <form onSubmit={handleAddPenaltyBankTask} className="flex gap-2">
            <input
              type="text"
              maxLength={100}
              value={newBankTask}
              onChange={(e) => setNewBankTask(e.target.value)}
              placeholder="e.g. Cook dinner or 30 squats on call"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-700/85 bg-[#050912] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400/60"
            />
            <TactileButton
              type="submit"
              disabled={bankBusy || !newBankTask.trim() || partnerPenaltyBank.length >= 30}
              className="min-w-[44px] min-h-[44px] px-3.5 rounded-xl border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add
            </TactileButton>
          </form>

          {partnerPenaltyBank.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              No custom penalty tasks yet. Add tasks here to customize {partnerMember.displayName}&apos;s Penalty Dimension trials.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/70 max-h-64 overflow-y-auto">
              {partnerPenaltyBank.map((task, idx) => (
                <li
                  key={`${task}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-2.5"
                >
                  <span className="text-sm text-slate-200 break-words">{task}</span>
                  <button
                    type="button"
                    disabled={bankBusy}
                    onClick={() => handleRemovePenaltyBankTask(idx)}
                    aria-label={`Remove penalty task ${task}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="pt-2 border-t border-slate-800/75 text-xs text-slate-400">
            {ownPartnerBankCount > 0 ? (
              <span>
                {partnerMember.displayName} has curated{' '}
                <strong className="text-slate-200 font-mono">{ownPartnerBankCount}</strong>{' '}
                {ownPartnerBankCount === 1 ? 'task' : 'tasks'} in your Penalty Task Bank.
              </span>
            ) : (
              <span>
                {partnerMember.displayName} hasn&apos;t added custom tasks to your Penalty Bank yet.
              </span>
            )}
          </div>
        </section>
      </div>

      {renderLocalBackupCard()}
    </div>
  );
};
