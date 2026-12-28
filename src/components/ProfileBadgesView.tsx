import React, { useEffect, useState } from 'react';
import { AnimatedModalShell, TactileButton } from './MotionPrimitives';
import {
  Activity,
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  Cloud,
  Cpu,
  Crown,
  Info,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MoonStar,
  Plus,
  RotateCcw,
  Share,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Trophy,
  User,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AIQuotaSnapshot,
  formatAIProviderLabel,
  LastAIProviderRecord,
} from '../lib/aiClient';
import {
  AVATAR_OPTIONS,
  AvatarId,
  BADGE_CATALOG,
  DIFFICULTY_TABLE,
  getAvatarOption,
  getLevelProgress,
  getRankAdvancementInfo,
  getRankFromXp,
  HunterProfile,
  LEVELS_PER_RANK,
  MonthlyEvaluationRecord,
  normalizeAvatarId,
  RANK_TIERS,
  SystemEvaluationRecord,
  TaskDifficulty,
  TITLE_CATALOG,
  WeeklyEvaluationRecord,
} from '../lib/systemEngine';
import { canRunMonthlyEvaluation } from '../lib/evaluations';
import { MonthlyStatusWindowCard, WeeklyEvaluationCard } from './EvaluationCards';
import {
  dispatchSystemNotification,
  ensureWebPushSubscribed,
  getNotificationPermission,
  getPlatformNotificationStatus,
  getWebPushState,
  isSystemSoundEnabled,
  NotificationPermissionState,
  playSystemNotificationSound,
  requestNotificationPermission,
  sendBackgroundPushTest,
  setSystemSoundEnabled,
  unsubscribeFromWebPush,
  WebPushSchedulePayload,
} from '../lib/notifications';
import { notify } from '../lib/systemNotify';
import { NotificationPrefs } from '../lib/cloudStore';
import { PWAInstallButton } from './PWAInstallButton';
import { EmailAuthInlineForm } from './EmailAuthInlineForm';
import {
  ACCENT_PALETTE_OPTIONS,
  AccentPalette,
  MOBILE_NAV_STYLE_OPTIONS,
  MobileNavStyle,
} from './CommandNavigation';
import {
  loadUserAIMemory,
  saveUserAIMemory,
  UserAIContextMemory,
} from '../lib/aiMemory';

interface ProfileBadgesViewProps {
  profile: HunterProfile;
  notificationPrefs: NotificationPrefs;
  pushSchedule: WebPushSchedulePayload;
  isCloudSignedIn: boolean;
  isAnonymousSession?: boolean;
  userEmail?: string | null;
  onSignIn: () => Promise<void>;
  onStartLocally?: () => Promise<void>;
  onSignInWithEmail?: (email: string, password: string) => Promise<void>;
  onSignUpWithEmail?: (email: string, password: string) => Promise<void>;
  onLinkWithEmail?: (email: string, password: string) => Promise<void>;
  onLinkWithGoogle?: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateSettings: (settings: {
    displayName: string;
    equippedTitle: string;
    avatarId: AvatarId;
    notificationPrefs: NotificationPrefs;
  }) => Promise<void>;
  onTriggerTestAlert: (title: string, detail: string) => void;
  onTriggerEodCheckIn: () => void;
  onResetProgress: () => Promise<void>;
  onUpdatePartnerTaskBank: (tasks: string[]) => Promise<void>;
  evaluations: SystemEvaluationRecord[];
  onRunMonthlyEvaluation: () => Promise<void>;
  onAcceptEvaluationBossQuest: (record: SystemEvaluationRecord) => Promise<void>;
  aiBusy: boolean;
  lastAIProvider: LastAIProviderRecord | null;
  aiQuota: AIQuotaSnapshot;
  controlledCategory?: 'profile' | 'progression' | 'settings';
  hideCategorySwitcher?: boolean;
  mobileNavStyle?: MobileNavStyle;
  onChangeMobileNavStyle?: (style: MobileNavStyle) => void;
  accentPalette?: AccentPalette;
  onChangeAccentPalette?: (palette: AccentPalette) => void;
  sidebarAutoCollapse?: boolean;
  onToggleSidebarAutoCollapse?: () => void;
  simpleDayView?: boolean;
  onToggleSimpleDayView?: () => void;
}

type ProfileCategory = 'profile' | 'progression' | 'settings';
type ProgressionSection = 'evaluations' | 'ranks' | 'titles_badges';

export const ProfileBadgesView: React.FC<ProfileBadgesViewProps> = ({
  profile,
  notificationPrefs,
  pushSchedule,
  isCloudSignedIn,
  isAnonymousSession = false,
  userEmail,
  onSignIn,
  onStartLocally,
  onSignInWithEmail,
  onSignUpWithEmail,
  onLinkWithEmail,
  onLinkWithGoogle,
  onSignOut,
  onUpdateSettings,
  onTriggerTestAlert,
  onTriggerEodCheckIn,
  onResetProgress,
  onUpdatePartnerTaskBank,
  evaluations,
  onRunMonthlyEvaluation,
  onAcceptEvaluationBossQuest,
  aiBusy,
  lastAIProvider,
  aiQuota,
  controlledCategory,
  hideCategorySwitcher = false,
  mobileNavStyle = 'bottom-bar',
  onChangeMobileNavStyle,
  accentPalette = 'shadow-cyan',
  onChangeAccentPalette,
  sidebarAutoCollapse = false,
  onToggleSidebarAutoCollapse,
  simpleDayView = false,
  onToggleSimpleDayView,
}) => {
  const [internalCategory, setInternalCategory] = useState<ProfileCategory>('profile');
  const activeCategory = controlledCategory ?? internalCategory;
  const setActiveCategory = setInternalCategory;
  const [progressionSection, setProgressionSection] =
    useState<ProgressionSection>('evaluations');
  const [showEmailPanel, setShowEmailPanel] = useState(false);
  const [syncActionBusy, setSyncActionBusy] = useState<'local' | 'google' | null>(null);
  const [syncActionError, setSyncActionError] = useState<string | null>(null);
  const [confirmLeaveLocal, setConfirmLeaveLocal] = useState(false);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [equippedTitle, setEquippedTitle] = useState(profile.equippedTitle);
  const [avatarId, setAvatarId] = useState<AvatarId>(normalizeAvatarId(profile.avatarId));
  const [reminderTime, setReminderTime] = useState(notificationPrefs.reminderTime);
  const [notifEnabled, setNotifEnabled] = useState(notificationPrefs.enabled);
  const [eodEnabled, setEodEnabled] = useState(notificationPrefs.eodEnabled);
  const [eodTime, setEodTime] = useState(notificationPrefs.eodTime);
  const [permState, setPermState] = useState<NotificationPermissionState>(
    getNotificationPermission()
  );
  const [webPushSubscribed, setWebPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showIOSPushGuide, setShowIOSPushGuide] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [newPartnerTask, setNewPartnerTask] = useState('');
  const [savingPartnerBank, setSavingPartnerBank] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isSystemSoundEnabled());
  const [aiMemory, setAiMemory] = useState<UserAIContextMemory>(() => loadUserAIMemory());

  const updateAiMemory = (patch: Partial<UserAIContextMemory>) => {
    setAiMemory((prev) => saveUserAIMemory({ ...prev, ...patch }));
  };

  useEffect(() => {
    let active = true;
    void getWebPushState().then((state) => {
      if (active) {
        setWebPushSubscribed(state.subscribed);
      }
    });
    return () => {
      active = false;
    };
  }, [permState, activeCategory]);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setEquippedTitle(profile.equippedTitle);
    setAvatarId(normalizeAvatarId(profile.avatarId));
  }, [profile.displayName, profile.equippedTitle, profile.avatarId]);

  useEffect(() => {
    setReminderTime(notificationPrefs.reminderTime);
    setNotifEnabled(notificationPrefs.enabled);
    setEodEnabled(notificationPrefs.eodEnabled);
    setEodTime(notificationPrefs.eodTime);
  }, [
    notificationPrefs.reminderTime,
    notificationPrefs.enabled,
    notificationPrefs.eodEnabled,
    notificationPrefs.eodTime,
  ]);

  const currentRank = getRankFromXp(profile.totalXp);
  const rankAdvancement = getRankAdvancementInfo(profile.totalXp);
  const levelInfo = getLevelProgress(profile.totalXp);
  const selectedAvatar = getAvatarOption(avatarId);
  const platformStatus = getPlatformNotificationStatus();
  const inIframe = platformStatus.isInIframe;

  const availableTitles = TITLE_CATALOG.filter((t) =>
    t.isUnlocked(profile, levelInfo.level, currentRank.rank)
  ).map((t) => t.title);

  const partnerTaskBank = profile.partnerTaskBank ?? [];
  const monthlyGuard = canRunMonthlyEvaluation(profile);
  const monthlyHistory = evaluations.filter(
    (ev): ev is MonthlyEvaluationRecord => ev.type === 'monthly'
  );
  const weeklyHistory = evaluations.filter(
    (ev): ev is WeeklyEvaluationRecord => ev.type === 'weekly'
  );
  const aiQuotaReached = aiQuota.quotaRemaining <= 0;
  const canTriggerMonthly = monthlyGuard.allowed && !aiBusy && !aiQuotaReached;

  const handleEquipTitle = async (titleName: string) => {
    setEquippedTitle(titleName);
    await onUpdateSettings({
      displayName: displayName.trim() || 'Hunter',
      equippedTitle: titleName,
      avatarId,
      notificationPrefs: {
        enabled: notifEnabled,
        reminderTime,
        eodEnabled,
        eodTime,
      },
    });
    onTriggerTestAlert('Title Equipped', `Active Hunter title changed to "${titleName}".`);
  };

  const handleEnablePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const res = await requestNotificationPermission();
      setPermState(res.permission);

      if (res.needsIOSInstall) {
        setShowIOSPushGuide(true);
        setNotifFeedback(
          res.reason ||
            'Add Arise to your iPhone/iPad Home Screen in Safari to unlock iOS background push.'
        );
        onTriggerTestAlert(
          'Add to Home Screen for iOS Push',
          'Apple requires adding Arise to your Home Screen in Safari before enabling background push notifications.'
        );
        return;
      }

      if (res.permission === 'granted') {
        setNotifEnabled(true);
        setEodEnabled(true);
        const nextPrefs: NotificationPrefs = {
          enabled: true,
          reminderTime,
          eodEnabled: true,
          eodTime,
        };
        await onUpdateSettings({
          displayName,
          equippedTitle,
          avatarId,
          notificationPrefs: nextPrefs,
        });

        const subRes = await ensureWebPushSubscribed({
          ...pushSchedule,
          enabled: true,
          reminderTime,
          eodEnabled: true,
          eodTime,
        });
        setWebPushSubscribed(subRes.subscribed);

        const dispatch = await dispatchSystemNotification(
          'Arise Background Push Active',
          `Quest reminder (${reminderTime}) & End-of-Day check-in (${eodTime}) armed even when closed.`
        );
        if (subRes.ok) {
          setNotifFeedback(
            `Background Web Push registered for this device (${reminderTime} & ${eodTime} ${pushSchedule.timeZone}). Alerts deliver even when Arise is closed.`
          );
          onTriggerTestAlert(
            'Background Push Active',
            `Daily reminder (${reminderTime}) and End-of-Day alert (${eodTime}) are armed on Apple/browser push servers.`
          );
        } else {
          setNotifFeedback(
            subRes.reason ||
              (dispatch.osDelivered
                ? 'OS alerts enabled while open, but background Web Push registration is pending.'
                : dispatch.reason || 'In-app System alerts enabled.')
          );
        }
      } else {
        setNotifFeedback(
          res.reason ||
            'Browser blocked OS notification popup. In-app System reminders & chimes remain active.'
        );
        onTriggerTestAlert(
          'In-App Alerts Active',
          res.reason || 'OS popups are blocked here, so alerts will display inside the app.'
        );
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleDelayedBackgroundPushTest = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      if (permState !== 'granted') {
        const res = await requestNotificationPermission();
        setPermState(res.permission);
        if (res.needsIOSInstall) {
          setShowIOSPushGuide(true);
          setNotifFeedback(
            res.reason ||
              'Add Arise to your iPhone/iPad Home Screen in Safari to receive background push.'
          );
          return;
        }
        if (res.permission !== 'granted') {
          setNotifFeedback(
            res.reason || 'Grant notification permission first to test background push.'
          );
          return;
        }
      }

      const testRes = await sendBackgroundPushTest(pushSchedule, 10);
      if (testRes.ok) {
        setWebPushSubscribed(true);
        setNotifFeedback(
          'Background push queued for 10 seconds from now. Close Arise or lock your iPhone now to verify delivery!'
        );
        onTriggerTestAlert(
          '10s Background Push Armed',
          'Close Arise or lock your screen now — your notification will arrive in 10 seconds.'
        );
      } else {
        setNotifFeedback(testRes.error || 'Could not schedule background push test.');
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisableDevicePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      await unsubscribeFromWebPush();
      setWebPushSubscribed(false);
      setNotifFeedback('Background push unsubscribed on this device.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestNotification = async () => {
    const title = 'Daily Quest Reminder';
    const body = `Protect your ${profile.currentStreak}-day streak and advance toward ${currentRank.rank}-Rank.`;
    const result = await dispatchSystemNotification(title, body, 'arise-test-quest');
    setPermState(result.permission);
    onTriggerTestAlert(title, body);

    if (result.needsIOSInstall) {
      setShowIOSPushGuide(true);
    }

    if (result.osDelivered) {
      setNotifFeedback('Sent both OS push notification and in-app System alert.');
    } else {
      setNotifFeedback(
        result.reason ||
          'In-app System alert triggered. Open in a standalone tab or install the PWA for OS lock-screen push alerts.'
      );
    }
  };

  const handleTestEodNotification = async () => {
    const title = 'End-of-Day Progress Check-In';
    const body = 'Time to log today’s remaining quests before midnight rollover penalty checks.';
    const result = await dispatchSystemNotification(title, body, 'arise-eod-reminder');
    setPermState(result.permission);
    onTriggerEodCheckIn();

    if (result.osDelivered) {
      setNotifFeedback('End-of-Day OS push notification & progress check-in opened.');
    } else {
      setNotifFeedback(
        result.reason || 'End-of-Day progress check-in opened inside the app.'
      );
    }
  };

  const handleSelectAvatar = async (nextId: AvatarId) => {
    setAvatarId(nextId);
    await onUpdateSettings({
      displayName: displayName.trim() || 'Hunter',
      equippedTitle,
      avatarId: nextId,
      notificationPrefs: {
        enabled: notifEnabled,
        reminderTime,
        eodEnabled,
        eodTime,
      },
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateSettings({
      displayName: displayName.trim() || 'Hunter',
      equippedTitle,
      avatarId,
      notificationPrefs: {
        enabled: notifEnabled,
        reminderTime,
        eodEnabled,
        eodTime,
      },
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAddPartnerTask = async () => {
    const clean = newPartnerTask.trim().slice(0, 100);
    if (!clean || partnerTaskBank.length >= 30 || savingPartnerBank) return;
    setSavingPartnerBank(true);
    try {
      await onUpdatePartnerTaskBank([...partnerTaskBank, clean]);
      setNewPartnerTask('');
    } finally {
      setSavingPartnerBank(false);
    }
  };

  const handleRemovePartnerTask = async (index: number) => {
    if (savingPartnerBank) return;
    setSavingPartnerBank(true);
    try {
      const next = partnerTaskBank.filter((_, idx) => idx !== index);
      await onUpdatePartnerTaskBank(next);
    } finally {
      setSavingPartnerBank(false);
    }
  };

  const categoryTabs: Array<{
    id: ProfileCategory;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4 shrink-0" /> },
    { id: 'progression', label: 'Progression', icon: <Trophy className="w-4 h-4 shrink-0" /> },
    {
      id: 'settings',
      label: 'Settings',
      icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
    },
  ];

  const progressionTabs: Array<{ id: ProgressionSection; label: string }> = [
    { id: 'evaluations', label: 'Evaluations' },
    { id: 'ranks', label: 'Ranks & Rules' },
    { id: 'titles_badges', label: 'Titles & Badges' },
  ];

  return (
    <div className="space-y-6">
      {/* Category Switcher (hidden when hosted by unified Profile Hub) */}
      {!hideCategorySwitcher && (
      <div
        role="tablist"
        aria-label="Profile Categories"
        className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-950/75 p-1"
      >
        {categoryTabs.map((tab) => {
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategory(tab.id)}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'border border-sky-400/45 bg-sky-500/12 text-sky-200'
                  : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/70'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
      )}

      {/* CATEGORY 1: PROFILE (Identity, Avatars & Partner Task Bank) */}
      {activeCategory === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Identity & Avatar */}
          <div className="lg:col-span-7 system-panel rounded-2xl p-5 sm:p-6 space-y-6">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-slate-100 whitespace-nowrap">
                  Hunter Identity
                </h3>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {savedNotice ? 'Saved' : 'Auto-syncs when signed in'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="hunter-name" className="block text-xs font-medium text-slate-300">
                    Hunter Name
                  </label>
                  <input
                    id="hunter-name"
                    type="text"
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="system-input w-full min-h-[44px] px-3.5 py-2"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="hunter-title" className="block text-xs font-medium text-slate-300">
                    Equipped Title
                  </label>
                  <select
                    id="hunter-title"
                    value={equippedTitle}
                    onChange={(e) => setEquippedTitle(e.target.value)}
                    className="system-select w-full min-h-[44px] px-3.5 py-2"
                  >
                    {Array.from(new Set(availableTitles)).map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="btn-primary inline-flex items-center gap-1.5 min-h-[42px] px-5 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Save Profile</span>
                </button>
              </div>
            </form>

            {/* Avatar Emblem Selection */}
            <div className="space-y-3 pt-5 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-100">
                  Hunter Avatar
                </span>
                <span className="text-xs text-purple-300">{selectedAvatar.label}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {AVATAR_OPTIONS.map((opt) => {
                  const isSelected = avatarId === opt.id;
                  const initials = opt.label
                    .split(/\s+/)
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectAvatar(opt.id)}
                      className={`rounded-xl p-2 text-left transition-colors cursor-pointer border ${
                        isSelected
                          ? 'border-sky-400/60 bg-slate-800/75'
                          : 'border-slate-800/80 bg-[#070b14] hover:border-slate-600'
                      }`}
                    >
                      <div className="relative aspect-square rounded-full overflow-hidden bg-[#060a14] border border-slate-800/80 mb-2 flex items-center justify-center">
                        <span
                          aria-hidden="true"
                          className="font-display text-sm font-semibold text-slate-400 select-none"
                        >
                          {initials}
                        </span>
                        <img
                          src={opt.imagePath}
                          alt={opt.label}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-xs font-medium text-slate-100 truncate">
                        {opt.label}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{opt.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Partner Task Bank */}
          <div className="lg:col-span-5 system-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-100 font-semibold text-base">
                <Users className="w-4 h-4 text-purple-400 shrink-0" />
                <h3>Partner Task Bank</h3>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {partnerTaskBank.length} / 30 saved
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Save partner-assigned Penalty Dimension tasks in advance (max 100 characters each). Selecting Partner Task during a Penalty trial draws one at random.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  maxLength={100}
                  value={newPartnerTask}
                  onChange={(e) => setNewPartnerTask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddPartnerTask();
                    }
                  }}
                  placeholder="e.g., Wash all dishes and wipe down counters"
                  className="w-full min-h-[44px] rounded-xl border border-purple-500/25 bg-slate-950/70 px-3.5 py-2 pr-14 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 tabular-nums">
                  {newPartnerTask.length}/100
                </span>
              </div>
              <button
                type="button"
                disabled={
                  !newPartnerTask.trim() ||
                  partnerTaskBank.length >= 30 ||
                  savingPartnerBank
                }
                onClick={() => void handleAddPartnerTask()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-purple-400/40 bg-purple-500/15 text-purple-200 text-xs font-semibold hover:bg-purple-500/25 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{savingPartnerBank ? 'Saving...' : 'Add Task'}</span>
              </button>
            </div>

            {partnerTaskBank.length === 0 ? (
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-3 text-xs text-slate-400">
                No partner tasks saved yet. If empty during a Penalty Dimension trial, you can type a partner-assigned task on the spot.
              </div>
            ) : (
              <ul className="divide-y divide-slate-800/70 rounded-xl border border-slate-800 bg-slate-950/60 max-h-72 overflow-y-auto">
                {partnerTaskBank.map((taskText, idx) => (
                  <li
                    key={`${idx}_${taskText.slice(0, 12)}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-slate-200"
                  >
                    <span className="min-w-0 break-words">{taskText}</span>
                    <button
                      type="button"
                      disabled={savingPartnerBank}
                      onClick={() => void handleRemovePartnerTask(idx)}
                      aria-label={`Remove partner task: ${taskText}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* CATEGORY 2: PROGRESSION (Evaluations, Rank Ladder & Rules, Titles & Badges) */}
      {activeCategory === 'progression' && (
        <div className="space-y-6">
          {/* Sub-navigation within Progression to keep screens crisp */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Progression Sections"
              className="grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1"
            >
              {progressionTabs.map((sub) => {
                const isSelected = progressionSection === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setProgressionSection(sub.id)}
                    className={`min-h-[44px] sm:min-h-[40px] px-2 sm:px-4 py-1.5 rounded-lg text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/90 text-sky-200 border border-sky-400/35'
                        : 'border border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>

            <span className="text-xs font-mono text-sky-300 tabular-nums">
              {rankAdvancement.nextRank
                ? `${rankAdvancement.levelsIntoCurrentRank}/${LEVELS_PER_RANK} levels cleared toward ${rankAdvancement.nextRank.rank}-Rank`
                : 'SS-Rank Pinnacle Achieved'}
            </span>
          </div>

          {/* Progression View 1: Monthly & Weekly Evaluations */}
          {progressionSection === 'evaluations' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-sky-400 shrink-0" />
                    <h3 className="text-lg font-semibold text-slate-100">
                      Monthly Status Windows &amp; Weekly Evaluations
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    Monthly Status Windows generate on the 1st or manually once per month; Weekly Evaluations run on Sundays unless Monthly falls on the same day.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canTriggerMonthly}
                  onClick={() => void onRunMonthlyEvaluation()}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl system-btn-primary text-xs sm:text-sm font-semibold disabled:opacity-50 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {aiBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Evaluating...</span>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4 shrink-0" />
                      <span>
                        {monthlyGuard.allowed
                          ? 'Run Monthly Evaluation'
                          : 'Monthly Limit Reached'}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {!monthlyGuard.allowed && monthlyGuard.reason && (
                <p className="text-xs font-mono text-amber-200/90">
                  [SYSTEM] {monthlyGuard.reason}
                </p>
              )}

              {monthlyHistory.length === 0 && weeklyHistory.length === 0 ? (
                <div className="system-panel rounded-2xl p-6 text-center text-sm text-slate-400">
                  No Monthly Status Windows or Weekly Evaluations archived yet. Click &quot;Run Monthly Evaluation&quot; to compile your first status report.
                </div>
              ) : (
                <div className="space-y-4">
                  {monthlyHistory.map((record) => (
                    <MonthlyStatusWindowCard
                      key={record.id}
                      record={record}
                      onAcceptBossQuest={onAcceptEvaluationBossQuest}
                    />
                  ))}

                  {weeklyHistory.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <h4 className="text-sm font-semibold text-slate-300">
                        Weekly Evaluations ({weeklyHistory.length})
                      </h4>
                      <div className="grid grid-cols-1 gap-4">
                        {weeklyHistory.map((record) => (
                          <WeeklyEvaluationCard
                            key={record.id}
                            record={record}
                            onAcceptBossQuest={onAcceptEvaluationBossQuest}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Progression View 2: Rank Ladder & XP Rules */}
          {progressionSection === 'ranks' && (
            <div className="space-y-6">
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-slate-100">
                    Hunter Rank Progression (E → SS)
                  </h3>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    Clear {LEVELS_PER_RANK} levels per rank
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                  {RANK_TIERS.map((tier) => {
                    const achieved = levelInfo.level >= tier.minLevel;
                    const isCurrent = currentRank.rank === tier.rank;
                    const levelRange = tier.maxLevel
                      ? `Lv ${tier.minLevel}–${tier.maxLevel}`
                      : `Lv ${tier.minLevel}+`;
                    return (
                      <div
                        key={tier.rank}
                        className={`rounded-2xl p-4 space-y-2 transition-colors ${
                          isCurrent ? 'system-panel-active' : 'system-panel'
                        } ${!achieved ? 'opacity-60' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-2xl font-bold bg-gradient-to-r from-sky-300 to-purple-400 bg-clip-text text-transparent">
                            {tier.rank}
                          </span>
                          <span className="font-mono text-xs text-sky-300 tabular-nums">
                            {levelRange}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-100">{tier.title}</p>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {tier.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="system-panel rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-purple-400 shrink-0" />
                  <h3 className="text-base font-semibold text-slate-100">
                    Difficulty XP &amp; 3-Miss Penalty Dimension Rules
                  </h3>
                </div>
                <p className="text-sm text-slate-400">
                  Streaks grant +5% XP per consecutive day (up to +50% at 10 days). Missing 3 pending quests triggers a Penalty Judgment: either deduct the accumulated XP penalty or enter the Penalty Dimension (shared 30-minute timer) and complete a System Task, a Fixed Task (50 Push-ups or 20-minute phone-off reading), or a Partner Task.
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs text-slate-400">
                        <th className="py-2.5 pr-4 font-medium">Grade</th>
                        <th className="py-2.5 pr-4 font-medium">Effort</th>
                        <th className="py-2.5 pr-4 font-medium text-right">Base XP</th>
                        <th className="py-2.5 pr-4 font-medium text-right">Reward Pts</th>
                        <th className="py-2.5 font-medium text-right">Missed Penalty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {(['E', 'D', 'C', 'B', 'A', 'S'] as TaskDifficulty[]).map((grade) => {
                        const row = DIFFICULTY_TABLE[grade];
                        return (
                          <tr key={grade} className="h-10">
                            <td className="pr-4 font-mono font-semibold text-sky-300">
                              {row.difficulty}-Rank
                            </td>
                            <td className="pr-4 text-slate-300">
                              {row.label} ({row.estimatedMinutes})
                            </td>
                            <td className="pr-4 text-right font-mono tabular-nums text-slate-100">
                              +{row.baseXp} XP
                            </td>
                            <td className="pr-4 text-right font-mono tabular-nums text-purple-300">
                              +{row.baseRewardPoints} pts
                            </td>
                            <td className="text-right font-mono tabular-nums text-rose-400">
                              -{row.penaltyXpLoss} XP
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Progression View 3: Unlockable Titles & Achievement Badges */}
          {progressionSection === 'titles_badges' && (
            <div className="space-y-8">
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-100">Unlockable Titles</h3>
                    <p className="text-xs sm:text-sm text-slate-400">
                      Every achievable System title, its exact unlock condition, and your live progress.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-purple-300 tabular-nums">
                    {availableTitles.length} / {TITLE_CATALOG.length} unlocked
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {TITLE_CATALOG.map((item) => {
                    const unlocked = item.isUnlocked(
                      profile,
                      levelInfo.level,
                      currentRank.rank
                    );
                    const isEquipped = profile.equippedTitle === item.title;
                    const progressText = item.getProgressLabel(profile, levelInfo.level);

                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                          isEquipped
                            ? 'system-panel-active'
                            : unlocked
                              ? 'system-panel border border-sky-400/30'
                              : 'system-panel opacity-75'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {unlocked ? (
                                <Crown className="w-4 h-4 text-purple-400 shrink-0" />
                              ) : (
                                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                              )}
                              <h4 className="text-base font-semibold text-slate-100 truncate">
                                {item.title}
                              </h4>
                            </div>
                            <span className="text-xs font-mono text-sky-300 shrink-0">
                              {item.rarity}
                            </span>
                          </div>

                          <p className="text-sm text-slate-300 leading-relaxed">
                            <span className="text-slate-400 font-medium">Condition: </span>
                            {item.conditionText}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                          <span
                            className={`font-mono text-xs tabular-nums ${
                              unlocked ? 'text-sky-300' : 'text-slate-400'
                            }`}
                          >
                            {unlocked ? 'Unlocked' : `Progress: ${progressText}`}
                          </span>

                          {unlocked ? (
                            <button
                              type="button"
                              disabled={isEquipped}
                              onClick={() => handleEquipTitle(item.title)}
                              className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                                isEquipped
                                  ? 'border border-purple-400/50 bg-purple-500/20 text-purple-200 cursor-default'
                                  : 'border border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                              }`}
                            >
                              {isEquipped ? 'Equipped' : 'Equip Title'}
                            </button>
                          ) : (
                            <span className="text-xs font-mono text-slate-500">Locked</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-4 pt-6 border-t border-slate-800/80">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-slate-100">
                    Achievement Badges
                  </h3>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {profile.unlockedBadgeIds.length} / {BADGE_CATALOG.length} unlocked
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {BADGE_CATALOG.map((badge) => {
                    const unlocked = profile.unlockedBadgeIds.includes(badge.id);
                    return (
                      <div
                        key={badge.id}
                        className={`rounded-2xl p-5 space-y-2.5 ${
                          unlocked ? 'system-panel-active' : 'system-panel opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Trophy
                              className={`w-4 h-4 shrink-0 ${
                                unlocked ? 'text-purple-400' : 'text-slate-600'
                              }`}
                            />
                            <h4 className="text-sm font-semibold text-slate-100 truncate">
                              {badge.name}
                            </h4>
                          </div>
                          <span className="text-xs font-mono text-sky-300/80 shrink-0">
                            {badge.rarity}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400">
                          <span>Unlocks Title: {badge.titleReward}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{badge.requirementLabel}</span>
                        </p>

                        <p className="text-sm text-slate-300 leading-relaxed">
                          {badge.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* CATEGORY 3: APP OPTIONS (Accent Palette, Navigation Style, Alerts, Audio, Cloud Sync, Danger Zone) */}
      {activeCategory === 'settings' && (
        <div className="space-y-8">
          {/* Accent Palette Picker (Desktop & Mobile) */}
          <section className="border-t border-slate-800/75 pt-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Accent Palette
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tints primary buttons, XP bars, focus rings, and the Floating Orb sigil.
                </p>
              </div>
              <span className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                {ACCENT_PALETTE_OPTIONS.find((p) => p.id === accentPalette)?.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ACCENT_PALETTE_OPTIONS.map((pal) => {
                const selected = accentPalette === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeAccentPalette?.(pal.id)}
                    className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer flex items-center gap-3 ${
                      selected
                        ? 'border-[color:var(--accent-primary)] bg-white/[0.04]'
                        : 'border-slate-800/80 bg-[#0a101d]/60 hover:border-slate-600'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full shrink-0 border border-white/15"
                      style={{ background: pal.swatch }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-100 truncate">{pal.label}</p>
                      <p className="text-[11px] text-slate-400 truncate">{pal.description}</p>
                    </div>
                    {selected && (
                      <Check
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--accent-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* AI Context Memory (Energy Window, Session Length, Shift Fatigue Rule) */}
          <section className="border-t border-slate-800/75 pt-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                AI Context Memory
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Shared automatically with Goal Architect, Habit Coach, and Daily Co-Pilot.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400" htmlFor="ai-mem-session">
                  Preferred session length
                </label>
                <select
                  id="ai-mem-session"
                  value={aiMemory.preferredSessionMinutes}
                  onChange={(e) =>
                    updateAiMemory({ preferredSessionMinutes: Number(e.target.value) || 30 })
                  }
                  className="system-select w-full min-h-[40px] px-3 text-xs"
                >
                  <option value={15}>15 min (sprint)</option>
                  <option value={25}>25 min (Pomodoro)</option>
                  <option value={30}>30 min (balanced)</option>
                  <option value={45}>45 min (deep block)</option>
                  <option value={60}>60 min (extended)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-400" htmlFor="ai-mem-energy">
                  Best energy window
                </label>
                <select
                  id="ai-mem-energy"
                  value={aiMemory.bestEnergyWindow}
                  onChange={(e) =>
                    updateAiMemory({
                      bestEnergyWindow: e.target.value as UserAIContextMemory['bestEnergyWindow'],
                    })
                  }
                  className="system-select w-full min-h-[40px] px-3 text-xs"
                >
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                  <option value="flexible">Flexible / shifts vary</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400" htmlFor="ai-mem-shift-note">
                Shift &amp; fatigue rule
              </label>
              <input
                id="ai-mem-shift-note"
                type="text"
                maxLength={180}
                value={aiMemory.shiftFatigueNote}
                onChange={(e) => updateAiMemory({ shiftFatigueNote: e.target.value })}
                placeholder="e.g., Keep post-call days under 20m light review"
                className="system-input w-full min-h-[40px] px-3 text-xs"
              />
            </div>

            {aiMemory.habitFrictionLog.length > 0 && (
              <p className="text-[11px] text-slate-400">
                Learned from {aiMemory.habitFrictionLog.length} recent habit check-in
                {aiMemory.habitFrictionLog.length === 1 ? '' : 's'}.
              </p>
            )}
          </section>

          {/* Mobile-only Navigation Style Preferences */}
          <section className="md:hidden border-t border-slate-800/75 pt-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Mobile Navigation
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Choose how navigation sits on mobile screens. Changes apply immediately.
                </p>
              </div>
              <span className="text-xs text-sky-300 font-medium">
                {MOBILE_NAV_STYLE_OPTIONS.find((o) => o.id === mobileNavStyle)?.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {MOBILE_NAV_STYLE_OPTIONS.map((opt) => {
                const selected = mobileNavStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeMobileNavStyle?.(opt.id)}
                    className={`text-left rounded-xl p-4 border transition-colors cursor-pointer space-y-2 ${
                      selected
                        ? 'border-sky-400/60 bg-sky-500/10'
                        : 'border-slate-800/80 bg-[#0a101d]/60 hover:border-slate-600'
                    }`}
                  >
                    {/* Minimal visual wireframe diagram */}
                    <div className="h-14 rounded-lg bg-[#060a14] border border-slate-800/80 relative overflow-hidden">
                      {opt.id === 'floating-orb' && (
                        <>
                          <span className="absolute bottom-7 right-2.5 w-8 h-1.5 rounded-full bg-slate-700/80" />
                          <span className="absolute bottom-9.5 right-2.5 w-6 h-1.5 rounded-full bg-slate-700/60" />
                          <span className="absolute bottom-2 right-2 w-4 h-4 rounded-full bg-sky-400" />
                        </>
                      )}
                      {opt.id === 'floating-capsule' && (
                        <span className="absolute bottom-2 right-2 w-14 h-4 rounded-full bg-sky-400/25 border border-sky-400/60 flex items-center justify-center gap-1 px-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-300" />
                          <span className="w-6 h-1 rounded-full bg-slate-200/80" />
                        </span>
                      )}
                      {opt.id === 'bottom-bar' && (
                        <span className="absolute bottom-0 inset-x-0 h-4 bg-slate-900 border-t border-slate-700/80 flex items-center justify-around px-2">
                          <span className="w-2.5 h-1.5 rounded-sm bg-sky-400" />
                          <span className="w-2.5 h-1.5 rounded-sm bg-slate-600" />
                          <span className="w-2.5 h-1.5 rounded-sm bg-slate-600" />
                          <span className="w-2.5 h-1.5 rounded-sm bg-slate-600" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-100">{opt.label}</span>
                      {selected && <Check className="w-4 h-4 text-sky-300 shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-400 leading-snug">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Desktop-only Sidebar Preferences */}
          {onToggleSidebarAutoCollapse && (
            <section className="hidden md:flex border-t border-slate-800/75 pt-6 items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Desktop Sidebar
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Auto-collapse the sidebar until you hover over it.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sidebarAutoCollapse}
                onClick={onToggleSidebarAutoCollapse}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors cursor-pointer ${
                  sidebarAutoCollapse
                    ? 'bg-sky-500/80 border-sky-400/50'
                    : 'bg-slate-800/90 border-slate-700'
                }`}
              >
                <span
                  className={`block h-4.5 w-4.5 rounded-full bg-white transition-transform ${
                    sidebarAutoCollapse ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </section>
          )}

          {/* Today View Complexity Toggle (Simple Focus vs Full RPG Dashboard) */}
          {onToggleSimpleDayView && (
            <section className="flex border-t border-slate-800/75 pt-6 items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Simple Focus Mode on Today
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Hide Weekly Boss, Attributes, and RPG charts on Today until you want them.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={simpleDayView}
                onClick={onToggleSimpleDayView}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors cursor-pointer ${
                  simpleDayView
                    ? 'bg-sky-500/80 border-sky-400/50'
                    : 'bg-slate-800/90 border-slate-700'
                }`}
              >
                <span
                  className={`block h-4.5 w-4.5 rounded-full bg-white transition-transform ${
                    simpleDayView ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </section>
          )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Alerts, Sound Effects, and Notification Previews */}
          <div className="lg:col-span-7 system-panel pt-6 space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-100 font-semibold text-base">
                  <Bell className="w-4 h-4 text-purple-400 shrink-0" />
                  <h3>Push &amp; End-of-Day Alerts</h3>
                </div>
                <span className="text-xs font-mono text-slate-400">
                  {webPushSubscribed
                    ? 'Background Push Active'
                    : permState === 'granted'
                      ? 'OS Granted'
                      : permState === 'denied'
                        ? 'OS Blocked'
                        : platformStatus.needsIOSInstall
                          ? 'iOS Install Needed'
                          : 'In-App'}
                </span>
              </div>

              {platformStatus.needsIOSInstall && (
                <div className="rounded-xl border border-sky-400/35 bg-sky-950/35 p-3.5 text-xs text-slate-200 space-y-2">
                  <div className="flex items-start gap-2">
                    <Smartphone className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      iOS only delivers closed-app push notifications after adding Arise to your Home Screen. Tap{' '}
                      <strong className="text-sky-300 inline-flex items-center gap-0.5">
                        Share <Share className="w-3 h-3 inline" />
                      </strong>{' '}
                      in Safari, choose <strong className="text-sky-300">Add to Home Screen</strong>, then open Arise from your Home Screen icon.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIOSPushGuide((v) => !v)}
                    className="min-h-[44px] inline-flex items-center text-xs font-semibold text-sky-300 hover:text-sky-200 underline cursor-pointer"
                  >
                    {showIOSPushGuide ? 'Hide iOS Setup Steps' : 'Show Step-by-Step iOS Push Guide'}
                  </button>
                  {showIOSPushGuide && (
                    <ol className="space-y-1 text-slate-300 pl-4 list-decimal">
                      <li>Open this page in Safari on iOS 16.4+.</li>
                      <li>Tap the Share icon and tap Add to Home Screen.</li>
                      <li>Launch Arise from your Home Screen and tap Enable Background Push.</li>
                    </ol>
                  )}
                </div>
              )}

              {platformStatus.isIOS && platformStatus.isStandalone && (!webPushSubscribed || permState !== 'granted') && (
                <div className="rounded-xl border border-purple-500/35 bg-purple-950/30 p-3 text-xs text-purple-100 flex items-start gap-2">
                  <Smartphone className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                  <span>
                    iOS Home Screen app detected! Tap &quot;Enable Background Push&quot; below so alerts reach your iPhone even when Arise is closed.
                  </span>
                </div>
              )}

              {inIframe && permState !== 'granted' && !platformStatus.needsIOSInstall && (
                <div className="rounded-xl border border-purple-500/30 bg-purple-950/30 p-3 text-xs text-slate-300 flex items-start gap-2">
                  <Info className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                  <span>
                    Embedded preview frames restrict OS notification popups. Alerts still trigger in-app with audio, and OS push works when opened in a new tab or installed as a PWA.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Daily Task Reminder */}
                <div className="space-y-2 rounded-xl border border-slate-800/90 bg-slate-950/55 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="reminder-time" className="text-xs font-medium text-slate-200">
                      Daily Quest Reminder
                    </label>
                    <input
                      id="reminder-enabled"
                      type="checkbox"
                      checked={notifEnabled}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setNotifEnabled(next);
                        onUpdateSettings({
                          displayName,
                          equippedTitle,
                          avatarId,
                          notificationPrefs: {
                            enabled: next,
                            reminderTime,
                            eodEnabled,
                            eodTime,
                          },
                        });
                      }}
                      className="w-4 h-4 accent-sky-400 cursor-pointer"
                    />
                  </div>
                  <input
                    id="reminder-time"
                    type="time"
                    value={reminderTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setReminderTime(val);
                      onUpdateSettings({
                        displayName,
                        equippedTitle,
                        avatarId,
                        notificationPrefs: {
                          enabled: notifEnabled,
                          reminderTime: val,
                          eodEnabled,
                          eodTime,
                        },
                      });
                    }}
                    className="w-full min-h-[44px] rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-base sm:text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>

                {/* End-of-Day Progress Log Reminder */}
                <div className="space-y-2 rounded-xl border border-slate-800/90 bg-slate-950/55 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="eod-time"
                      className="text-xs font-medium text-purple-200 inline-flex items-center gap-1.5"
                    >
                      <MoonStar className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                      <span>End-of-Day Reminder</span>
                    </label>
                    <input
                      id="eod-enabled"
                      type="checkbox"
                      checked={eodEnabled}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setEodEnabled(next);
                        onUpdateSettings({
                          displayName,
                          equippedTitle,
                          avatarId,
                          notificationPrefs: {
                            enabled: notifEnabled,
                            reminderTime,
                            eodEnabled: next,
                            eodTime,
                          },
                        });
                      }}
                      className="w-4 h-4 accent-purple-400 cursor-pointer"
                    />
                  </div>
                  <input
                    id="eod-time"
                    type="time"
                    value={eodTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEodTime(val);
                      onUpdateSettings({
                        displayName,
                        equippedTitle,
                        avatarId,
                        notificationPrefs: {
                          enabled: notifEnabled,
                          reminderTime,
                          eodEnabled,
                          eodTime: val,
                        },
                      });
                    }}
                    className="w-full min-h-[44px] rounded-lg border border-purple-500/25 bg-slate-950/80 px-3 py-1.5 text-base sm:text-sm font-mono text-slate-100 focus:outline-none focus:border-purple-400"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(!webPushSubscribed || permState !== 'granted') && (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={handleEnablePush}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-200 text-xs font-semibold hover:bg-sky-500/25 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {pushBusy ? 'Connecting...' : 'Enable Background Push'}
                  </button>
                )}
                {!platformStatus.needsIOSInstall && !inIframe && (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={handleDelayedBackgroundPushTest}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 text-xs font-semibold hover:bg-emerald-500/25 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Test Closed-App Push (10s)
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-xs font-medium hover:border-sky-400/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Test Quest Alert
                </button>
                <button
                  type="button"
                  onClick={handleTestEodNotification}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-purple-500/40 bg-purple-950/40 text-purple-200 text-xs font-medium hover:bg-purple-900/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Test End-of-Day Log
                </button>
                {webPushSubscribed && (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={handleDisableDevicePush}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-700/80 bg-slate-950/70 text-slate-400 text-xs font-medium hover:text-rose-300 hover:border-rose-500/40 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Disable Device Push
                  </button>
                )}
                <PWAInstallButton />
              </div>

              {notifFeedback && (
                <p className="text-xs text-sky-300 leading-relaxed">{notifFeedback}</p>
              )}
            </div>

            {/* System Notification Sound Mute Toggle (Default ON) */}
            <div className="pt-5 border-t border-slate-800/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-200">
                    System Notification Sound
                  </p>
                  <p className="text-xs text-slate-400">
                    Plays when System notification windows open (on by default)
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  setSystemSoundEnabled(next);
                  if (next) {
                    playSystemNotificationSound(true);
                  }
                }}
                className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  soundEnabled
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                {soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Preview Notifications (1 button per variant) */}
            <div className="pt-5 border-t border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-200">
                  Preview Notifications
                </h4>
                <span className="text-xs font-mono text-slate-400">7 Variants</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    notify({
                      type: 'info',
                      title: 'Daily Quest Objective',
                      body: 'Goal "Conditioning Protocol" armed with 3 daily quests. Execute before midnight.',
                    })
                  }
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-cyan-500/35 bg-cyan-950/30 text-cyan-200 text-xs font-medium hover:bg-cyan-900/40 transition-colors cursor-pointer text-left"
                >
                  1. Info / Quest
                </button>
                <button
                  type="button"
                  onClick={() =>
                    notify({
                      type: 'quest_complete',
                      title: 'Deep Work Sprint Cleared',
                      body: 'Quest objectives satisfied. Experience and reward points have been credited.',
                      stats: { xp: 145, points: 40, streakBonusPct: 25 },
                    })
                  }
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-sky-400/45 bg-sky-950/35 text-sky-100 text-xs font-medium hover:bg-sky-900/45 transition-colors cursor-pointer text-left"
                >
                  2. Quest Complete
                </button>
                <button
                  type="button"
                  onClick={() =>
                    notify({
                      type: 'quest_fail',
                      title: 'Daily Quest Missed',
                      body: 'Pending quest failed to clear before cutoff. Pending misses: 2/3.',
                      stats: { penaltyXp: 60, countLabel: '2 / 3 Misses' },
                    })
                  }
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-rose-500/45 bg-rose-950/35 text-rose-200 text-xs font-medium hover:bg-rose-900/45 transition-colors cursor-pointer text-left"
                >
                  3. Fail / Warning
                </button>
                <button
                  type="button"
                  onClick={() =>
                    notify({
                      type: 'level_up',
                      title: 'You Have Leveled Up!',
                      body: 'Your accumulated experience surpassed the threshold. Physical and focus capacity increased.',
                      stats: {
                        fromLevel: levelInfo.level,
                        toLevel: levelInfo.level + 1,
                        xp: 200,
                      },
                    })
                  }
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-sky-300/60 bg-sky-500/15 text-sky-100 text-xs font-medium hover:bg-sky-500/25 transition-colors cursor-pointer text-left"
                >
                  4. Level Up
                </button>
                <button
                  type="button"
                  onClick={() =>
                    notify({
                      type: 'rank_up',
                      title: `${currentRank.rank}-Rank Ascension & Badge`,
                      body: 'Promotion requirements satisfied. New Hunter rank tier and commemorative title unlocked.',
                      stamp: 'RANK / TITLE / BADGE',
                      stats: { countLabel: `${currentRank.rank}-Rank Tier` },
                    })
                  }
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-amber-400/50 bg-purple-950/40 text-amber-200 text-xs font-medium hover:bg-purple-900/55 transition-colors cursor-pointer text-left sm:col-span-2"
                >
                  5. Rank Up / Title / Badge
                </button>
                <button
                  type="button"
                  onClick={() =>
                    notify({
                      type: 'penalty',
                      title: 'Penalty Judgment (Preview)',
                      body: '3 missed quests threshold reached. Select XP deduction or enter the 30-minute Penalty Dimension.',
                      stats: { penaltyXp: 150, countLabel: '3 / 3 Misses' },
                      actions: [
                        {
                          id: 'preview_deduct',
                          label: 'Deduct from XP (-150 XP)',
                          sublabel: 'Preview button — no real XP deducted',
                          tone: 'danger',
                          onSelect: () => {
                            notify({
                              type: 'warning',
                              title: 'Preview Complete',
                              body: 'Preview choice acknowledged. No real XP was modified.',
                            });
                          },
                        },
                        {
                          id: 'preview_dimension',
                          label: 'Enter Penalty Dimension',
                          sublabel: 'Preview button — 30m survival trial',
                          tone: 'primary',
                          onSelect: () => {
                            notify({
                              type: 'info',
                              title: 'Preview Complete',
                              body: 'Penalty Dimension preview acknowledged. Real status unchanged.',
                            });
                          },
                        },
                      ],
                    })
                  }
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-rose-500/65 bg-rose-950/60 text-rose-100 text-xs font-semibold hover:bg-rose-900/75 transition-colors cursor-pointer text-left"
                >
                  6. Penalty
                </button>
                <button
                  type="button"
                  onClick={() =>
                    notify({
                      type: 'ai_message',
                      title: 'System AI Verdict',
                      body: '[SYSTEM] Completion rate stands at 85%. Eliminate evening distractions to sustain rank momentum.',
                    })
                  }
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-sky-400/45 bg-slate-900/90 text-sky-200 text-xs font-medium hover:bg-sky-950/60 transition-colors cursor-pointer text-left"
                >
                  7. System / AI Message
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Cloud Sync, AI Provider Status & Account Reset */}
          <div className="lg:col-span-5 space-y-6">
            <div className="system-panel rounded-2xl p-5 sm:p-6 space-y-6">
              {/* Cloud Sync & Local Session */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-slate-100 font-semibold text-base">
                  <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
                  <h3>
                    {isCloudSignedIn && isAnonymousSession
                      ? 'Local Session & Backup'
                      : 'Cross-Device Cloud Sync'}
                  </h3>
                </div>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {isCloudSignedIn && isAnonymousSession
                    ? 'Started locally on this device — Partner Link is active. Back up with Email or Google anytime to keep your progress and Partner Link across devices.'
                    : isCloudSignedIn
                      ? `Synced to ${userEmail || 'your account'} across iOS, Android, and desktop.`
                      : 'Start locally on this device for Partner Link, or sign in with Email or Google to sync XP, goals, streaks, and rewards across devices.'}
                </p>

                {isCloudSignedIn && isAnonymousSession ? (
                  <div className="space-y-2.5">
                    {!showEmailPanel ? (
                      <>
                        {onLinkWithEmail && (
                          <button
                            type="button"
                            disabled={syncActionBusy !== null}
                            onClick={() => {
                              setSyncActionError(null);
                              setShowEmailPanel(true);
                            }}
                            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Mail className="w-4 h-4 shrink-0" />
                            <span>Back Up with Email &amp; Password</span>
                          </button>
                        )}
                        {onLinkWithGoogle && (
                          <button
                            type="button"
                            disabled={syncActionBusy !== null}
                            onClick={async () => {
                              setSyncActionError(null);
                              setSyncActionBusy('google');
                              try {
                                await onLinkWithGoogle();
                              } catch (err) {
                                setSyncActionError(
                                  err instanceof Error ? err.message : 'Unable to back up with Google.'
                                );
                              } finally {
                                setSyncActionBusy(null);
                              }
                            }}
                            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl system-btn-primary font-semibold text-sm transition-all cursor-pointer disabled:opacity-50"
                          >
                            {syncActionBusy === 'google' ? (
                              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                            ) : (
                              <LogIn className="w-4 h-4 shrink-0" />
                            )}
                            <span>Back Up with Google</span>
                          </button>
                        )}
                      </>
                    ) : (
                      onLinkWithEmail && (
                        <EmailAuthInlineForm
                          variant="link"
                          compact
                          disabled={syncActionBusy !== null}
                          onSubmitLink={async (email, password) => {
                            await onLinkWithEmail(email, password);
                            setShowEmailPanel(false);
                          }}
                          onCancel={() => setShowEmailPanel(false)}
                        />
                      )
                    )}

                    {!confirmLeaveLocal ? (
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveLocal(true)}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border border-slate-800 bg-slate-950/60 text-slate-400 text-xs font-medium hover:border-rose-400/40 hover:text-rose-200 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>Leave Local Session</span>
                      </button>
                    ) : (
                      <div className="rounded-xl border border-rose-500/40 bg-rose-950/35 p-3 space-y-2">
                        <p className="text-xs text-rose-200 leading-relaxed">
                          Leave without backing up? You won&apos;t be able to sign back into this unlinked local session later.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              setConfirmLeaveLocal(false);
                              await onSignOut();
                            }}
                            className="flex-1 min-h-[36px] px-3 rounded-lg bg-rose-500/30 hover:bg-rose-500/45 text-rose-100 text-xs font-semibold cursor-pointer"
                          >
                            Confirm Leave
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmLeaveLocal(false)}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-700 text-slate-300 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : isCloudSignedIn ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium hover:border-rose-400/40 hover:text-rose-200 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    {onStartLocally && (
                      <button
                        type="button"
                        disabled={syncActionBusy !== null}
                        onClick={async () => {
                          setSyncActionError(null);
                          setSyncActionBusy('local');
                          try {
                            await onStartLocally();
                          } catch (err) {
                            setSyncActionError(
                              err instanceof Error ? err.message : 'Unable to start local session.'
                            );
                          } finally {
                            setSyncActionBusy(null);
                          }
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl system-btn-primary font-semibold text-sm transition-all cursor-pointer disabled:opacity-50"
                      >
                        {syncActionBusy === 'local' ? (
                          <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                        ) : (
                          <UserCheck className="w-4 h-4 shrink-0" />
                        )}
                        <span>Start Locally (Enable Partner Link)</span>
                      </button>
                    )}

                    {!showEmailPanel ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {onSignInWithEmail && onSignUpWithEmail && (
                          <button
                            type="button"
                            disabled={syncActionBusy !== null}
                            onClick={() => {
                              setSyncActionError(null);
                              setShowEmailPanel(true);
                            }}
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-900/80 hover:border-sky-400/50 text-slate-100 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                            <span>Sign In with Email</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={syncActionBusy !== null}
                          onClick={async () => {
                            setSyncActionError(null);
                            setSyncActionBusy('google');
                            try {
                              await onSignIn();
                            } catch (err) {
                              setSyncActionError(
                                err instanceof Error ? err.message : 'Unable to complete Google sign-in.'
                              );
                            } finally {
                              setSyncActionBusy(null);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-900/80 hover:border-violet-400/50 text-slate-100 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {syncActionBusy === 'google' ? (
                            <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                          ) : (
                            <LogIn className="w-4 h-4 text-violet-300 shrink-0" />
                          )}
                          <span>Sign In with Google</span>
                        </button>
                      </div>
                    ) : (
                      onSignInWithEmail &&
                      onSignUpWithEmail && (
                        <EmailAuthInlineForm
                          variant="auth"
                          compact
                          disabled={syncActionBusy !== null}
                          onSubmitSignIn={async (email, password) => {
                            await onSignInWithEmail(email, password);
                            setShowEmailPanel(false);
                          }}
                          onSubmitSignUp={async (email, password) => {
                            await onSignUpWithEmail(email, password);
                            setShowEmailPanel(false);
                          }}
                          onCancel={() => setShowEmailPanel(false)}
                        />
                      )
                    )}
                  </div>
                )}

                {syncActionError && (
                  <p role="alert" className="text-xs text-rose-300 leading-relaxed">
                    {syncActionError}
                  </p>
                )}
              </div>

              {/* System AI Provider */}
              <div className="space-y-2.5 pt-5 border-t border-slate-800/80">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-slate-100 font-semibold text-sm">
                    <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
                    <h3>System AI Provider</h3>
                  </div>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {aiQuota.quotaRemaining}/{aiQuota.dailyLimit} left today
                  </span>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">Answered Last</span>
                  <span className="text-xs font-mono font-semibold text-sky-300 truncate">
                    {formatAIProviderLabel(lastAIProvider)}
                  </span>
                </div>
                {aiQuota.quotaRemaining <= 0 && (
                  <p className="text-xs font-mono text-amber-300">
                    [SYSTEM] Daily AI quota reached.
                  </p>
                )}
              </div>

              {/* Danger Zone */}
              <div className="space-y-3 pt-5 border-t border-rose-500/35">
                <div className="flex items-center gap-2 text-rose-400 font-semibold text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <h3>Reset Progress</h3>
                </div>
                <p className="text-xs text-rose-200/75 leading-relaxed">
                  Clear your XP, level, rank, streaks, goals, quests, and badges to restart from Level 1 (E-Rank).
                </p>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-rose-500/60 bg-rose-600/20 text-rose-300 hover:bg-rose-600 hover:text-white hover:border-rose-400 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Reset Progress</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* Reset Progress Confirmation Modal */}
      <AnimatedModalShell
        open={resetModalOpen}
        onClose={() => !resetting && setResetModalOpen(false)}
        maxWidthClass="max-w-md"
        ariaLabel="Confirm Progress Reset"
      >
        <div className="w-full max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl md:rounded-2xl border border-rose-500/35 bg-[#0a101d] p-5 sm:p-6 pb-safe-sheet shadow-[0_24px_60px_-16px_rgba(0,0,0,0.8)] space-y-5">
          <div className="md:hidden w-10 h-1 rounded-full bg-rose-400/30 mx-auto -mt-1.5 mb-1" aria-hidden="true" />
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            </div>
            <div className="space-y-1.5">
              <h3
                id="reset-progress-title"
                className="font-display text-lg font-bold text-rose-300"
              >
                Confirm Progress Reset
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Are you sure you want to reset all progress? Your XP (0), Level (1), E-Rank status, streaks, unlocked titles, badges, goals, and quests will be erased and restored to starter defaults.
              </p>
              <p className="text-xs text-rose-300/90 font-medium">
                This action cannot be undone.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
            <TactileButton
              disabled={resetting}
              onClick={() => setResetModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium hover:border-slate-500 transition-colors cursor-pointer disabled:opacity-60"
            >
              Cancel
            </TactileButton>
            <TactileButton
              lift
              disabled={resetting}
              onClick={async () => {
                setResetting(true);
                try {
                  await onResetProgress();
                  setResetModalOpen(false);
                } finally {
                  setResetting(false);
                }
              }}
              className="btn-destructive inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 text-sm cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{resetting ? 'Resetting...' : 'Yes, Reset Progress'}</span>
            </TactileButton>
          </div>
        </div>
      </AnimatedModalShell>
    </div>
  );
};
