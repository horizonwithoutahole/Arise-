import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Award,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  Coins,
  Compass,
  Feather,
  Flame,
  LayoutGrid,
  ListChecks,
  Loader2,
  LogIn,
  MoonStar,
  Pause,
  Pin,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Scissors,
  Share2,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Target,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  auth,
  isProviderDisabledError,
  linkLocalAccountWithEmail,
  linkLocalAccountWithGoogle,
  signInLocally,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
} from './lib/firebase';
import {
  buildDefaultRewards,
  checkCloudProfileExists,
  CloudHunterProfile,
  completeCloudTask,
  createCloudGoalWithTasks,
  createCloudReward,
  createCloudTask,
  createInitialProfile,
  deleteCloudGoalAndTasks,
  deleteCloudHabit,
  deleteCloudReward,
  deleteCloudTask,
  ensureCloudHabitTask,
  ensureCloudUserInitialized,
  makeId,
  markCloudEvaluationBossAdded,
  NotificationPrefs,
  publishHunterCard,
  redeemCloudReward,
  resetCloudUserProgress,
  rescheduleCloudTasks,
  rescheduleCloudTasksWithSlots,
  sanitizeId,
  sanitizePartnerTaskBank,
  saveCloudEvaluation,
  saveCloudHabit,
  saveCloudRotaMonth,
  saveCloudRotaSettings,
  splitCloudTask,
  subscribeCloudHabits,
  subscribeCloudRota,
  subscribeUserData,
  toggleCloudGoalPaused,
  updateCloudGoalUnits,
  updateCloudPartnerTaskBank,
  updateCloudProfileSettings,
  updateCloudProgression,
  updateCloudTaskDetails,
  updateCloudTaskDifficulties,
} from './lib/cloudStore';
import {
  appendRecentStatGain,
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_KEYS,
  AttributeKey,
  AvatarId,
  awardAttributeXp,
  backfillAttributesFromHistory,
  BADGE_CATALOG,
  calculateTaskReward,
  createInitialAttributes,
  DailyTask,
  DIFFICULTY_TABLE,
  evaluateDailyRollover,
  evaluateUnlockedBadges,
  getAvatarOption,
  getHunterDisplayId,
  getLevelProgress,
  getLocalDateKey,
  getRankAdvancementInfo,
  getRankFromXp,
  getStatXpForDifficulty,
  getStreakMultiplier,
  getTaskPrimaryStat,
  Goal,
  HunterRank,
  inferPrimaryStat,
  LEVELS_PER_RANK,
  MonthlyEvaluationRecord,
  MonthlyEvaluationStats,
  normalizeAvatarId,
  PENALTY_DIMENSION_DURATION_MS,
  PenaltyState,
  QuestType,
  RewardItem,
  shiftDifficultyRank,
  SystemEvaluationRecord,
  TaskDifficulty,
  TITLE_CATALOG,
  WeeklyEvaluationRecord,
} from './lib/systemEngine';
import {
  canRunMonthlyEvaluation,
  canRunWeeklyEvaluation,
  computeMonthlyEvaluationStats,
  computeWeeklyEvaluationStats,
  getMonthKey,
  getPreviousMonthKey,
  getTaskCategoryLabel,
  recordDailyActivity,
  resolveMonthlyTargetKey,
} from './lib/evaluations';
import {
  dispatchSystemNotification,
  getDeviceTimeZone,
  syncWebPushSchedule,
  WebPushSchedulePayload,
} from './lib/notifications';
import { notify, SystemNotifyType } from './lib/systemNotify';
import {
  AIQuotaSnapshot,
  AutoScheduleMove,
  BreakdownResultPayload,
  BriefingResultPayload,
  buildCompactAIContext,
  callClientGoalBreakdown,
  callClientGoalClarify,
  callClientGoalLookup,
  callClientSystemAI,
  CoachInsightItem,
  CoPilotProposedAction,
  DailyPlanPayload,
  EvaluationResultPayload,
  fetchAIStatus,
  hasAppliedEodDifficultyToday,
  incrementTodayMissedCount,
  LastAIProviderRecord,
  LightenDayPayload,
  loadLastAIProvider,
  markEodDifficultyAppliedToday,
  MonthlyEvaluationResultPayload,
  PenaltyTaskResultPayload,
  requestCoachInsights,
  requestDailyPlan,
  resetTodayMissedCount,
  SmartCapturePayload,
  WeeklyEvaluationResultPayload,
} from './lib/aiClient';
import {
  buildLocalBriefing,
  buildLocalEodEvaluation,
  buildLocalPenaltyBriefing,
  buildLocalPenaltyTask,
} from './lib/localSystemCopy';
import {
  buildDeterministicClarifyQuestions,
  ClarifyQuestion,
  detectGoalBreakdownMode,
  extractNamedQuestionBank,
  extractUserTypedQuantity,
  getVerifiedQuestionBankSystems,
  GoalFactAssumption,
  GroundedSourceLink,
  PlanProvenance,
  shouldRunGoalFactLookupClient,
} from './lib/goalPlannerUtils';
import {
  GoalPlannerModal,
  type PreparedGoalPlanPayload,
} from './components/GoalPlannerModal';
import { RewardShopView } from './components/RewardShopView';
import { SocialShareModal } from './components/SocialShareModal';
import { ProfileBadgesView } from './components/ProfileBadgesView';
import { PublicHunterCardView } from './components/PublicHunterCardView';
import { EndOfDayCheckInModal } from './components/EndOfDayCheckInModal';
import { SplitOrExtendTaskModal } from './components/SplitOrExtendTaskModal';
import {
  addDaysToDateKey,
  formatShortDateLabel,
  getOverdueGoalTasks,
  SplitTaskSessionDraft,
} from './lib/goalRescheduleUtils';
import { PenaltyModal } from './components/PenaltyModal';
import {
  isMissedQuestIndicatorVisible,
  MissedQuestRingIndicator,
} from './components/MissedQuestRingIndicator';
import { MonthlyStatusWindowCard, WeeklyEvaluationCard } from './components/EvaluationCards';
import { LoginGateView } from './components/LoginGateView';
import { WelcomeOnboardingView } from './components/WelcomeOnboardingView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SystemNotificationHost } from './components/SystemNotificationHost';
import {
  CompactAttributesSummary,
  FullHunterCard,
} from './components/HunterStatusSection';
import { ShiftCalendarModal } from './components/ShiftCalendarModal';
import { ShiftIcon } from './lib/shiftIcons';
import { RebalanceProposalModal } from './components/RebalanceProposalModal';
import { RecurringHabitsModal } from './components/RecurringHabitsModal';
import { GoalUnitProgressSection } from './components/GoalUnitProgressSection';
import {
  ACCENT_PALETTE_KEY,
  AccentPalette,
  CommandNavigation,
  CommandTab,
  MOBILE_NAV_STYLE_KEY,
  MobileNavStyle,
  SIDEBAR_SPRING,
} from './components/CommandNavigation';
import { HunterCommandBanner } from './components/HunterCommandBanner';
import { DailyProgressPanel } from './components/DailyProgressPanel';
import { QuestBoardSection } from './components/QuestBoardSection';
import { HunterTopQuestsCard } from './components/HunterTopQuestsCard';
import { DuoBossCard, WeeklyBossCard } from './components/WeeklyBossCard';
import { WeeklyActivityCard } from './components/WeeklyActivityCard';
import { PartnerHubView } from './components/PartnerHubView';
import { SharedGoalsSection } from './components/SharedGoalsSection';
import { QuickAddSheet } from './components/QuickAddSheet';
import { AICoPilotDrawer, CoPilotLiveContext } from './components/AICoPilotDrawer';
import { AIAutoScheduleModal } from './components/AIAutoScheduleModal';
import { TodayAiPlanCard } from './components/TodayAiPlanCard';
import { LightenDayModal } from './components/LightenDayModal';
import {
  claimPartnerInvite,
  clearPartnerLivePenaltyTask,
  createSharedPartnerItem,
  deleteSharedPartnerItem,
  endPartnership,
  generatePartnerInvite,
  PartnerInviteDoc,
  PartnershipDoc,
  revokePartnerInvite,
  sendPartnerLivePenaltyTask,
  SharedPartnerItem,
  subscribeActivePartnership,
  syncOwnPartnerMemberSnapshot,
  syncOwnRotaSnapshot,
  updatePartnerCuratedPenaltyBank,
  updateSharedItemMemberProgress,
} from './lib/partnerStore';
import { computeWeeklyBossState } from './lib/weeklyBoss';
import {
  buildHabitTaskId,
  buildMaterializedHabitTask,
  HabitScheduleMode,
  HabitTimeOfDay,
  RecurringHabit,
} from './lib/habits';
import {
  buildRotaRebalanceProposal,
  computeDayAvailability,
  createDefaultShiftRotaState,
  getShiftAccentStyles,
  isBuiltInShift,
  normalizeRotaSettings,
  PaintedShiftType,
  RebalanceProposalSummary,
  resolveShiftDef,
  SHIFT_ENTRY_ID_REGEX,
  ShiftRotaState,
} from './lib/shiftRotaEngine';

type ActiveTab = CommandTab;

const LOCAL_STORAGE_KEY = 'arise_system_guest_v1';
const LOCAL_ROTA_STORAGE_KEY = 'arise_shift_rota_v1';
const LOCAL_HABITS_STORAGE_KEY = 'arise_recurring_habits_v1';
const ONBOARDING_DONE_KEY = 'arise_profile_onboarded_v1';
const SIDEBAR_AUTO_COLLAPSE_KEY = 'arise_sidebar_auto_collapse_v1';
const SIMPLE_DAY_VIEW_KEY = 'arise_simple_day_view_v1';

function loadLocalHabits(): RecurringHabit[] {
  try {
    const raw = localStorage.getItem(LOCAL_HABITS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (h): h is RecurringHabit =>
        Boolean(h && typeof h === 'object' && typeof h.id === 'string' && typeof h.title === 'string')
    );
  } catch {
    return [];
  }
}

function loadLocalRotaState(): ShiftRotaState {
  try {
    const raw = localStorage.getItem(LOCAL_ROTA_STORAGE_KEY);
    if (!raw) return createDefaultShiftRotaState();
    const parsed = JSON.parse(raw) as Partial<ShiftRotaState>;
    const entries: Record<string, PaintedShiftType> = {};
    if (parsed.entries && typeof parsed.entries === 'object') {
      for (const [k, v] of Object.entries(parsed.entries)) {
        if (
          /^\d{4}-\d{2}-\d{2}$/.test(k) &&
          typeof v === 'string' &&
          (isBuiltInShift(v) || SHIFT_ENTRY_ID_REGEX.test(v))
        ) {
          entries[k] = v as PaintedShiftType;
        }
      }
    }
    return {
      entries,
      settings: normalizeRotaSettings(parsed.settings),
    };
  } catch {
    return createDefaultShiftRotaState();
  }
}

interface LocalSnapshot {
  profile: CloudHunterProfile;
  goals: Goal[];
  tasks: DailyTask[];
  rewards: RewardItem[];
  evaluations?: SystemEvaluationRecord[];
}

function buildStarterLocalSnapshot(): LocalSnapshot {
  const today = getLocalDateKey();
  const goalId = 'goal_starter_local';
  const profile = createInitialProfile('local_hunter', 'Shadow Hunter');

  const goals: Goal[] = [
    {
      id: goalId,
      title: 'Daily Conditioning Protocol',
      category: 'Fitness',
      targetDays: 30,
      completedSteps: 0,
      totalSteps: 3,
      createdAt: new Date().toISOString(),
    },
  ];

  const tasks: DailyTask[] = [
    {
      id: 'task_local_1',
      goalId,
      questType: 'main',
      title: 'Drink 1L water and stretch for 10 minutes',
      difficulty: 'E',
      scheduledDate: today,
      completed: false,
      isRecoveryQuest: false,
    },
    {
      id: 'task_local_2',
      goalId,
      questType: 'main',
      title: '25-minute distraction-free deep work sprint',
      difficulty: 'D',
      scheduledDate: today,
      completed: false,
      isRecoveryQuest: false,
    },
    {
      id: 'task_local_3',
      goalId,
      questType: 'main',
      title: '30-minute strength or cardio session',
      difficulty: 'C',
      scheduledDate: today,
      completed: false,
      isRecoveryQuest: false,
    },
    {
      id: 'task_local_side_1',
      goalId: 'side_quest',
      questType: 'side',
      title: 'Organize workspace and clear top 3 quick to-dos',
      difficulty: 'E',
      scheduledDate: today,
      completed: false,
      isRecoveryQuest: false,
    },
  ];

  return {
    profile,
    goals,
    tasks,
    rewards: buildDefaultRewards('local_hunter'),
    evaluations: [],
  };
}

function loadLocalSnapshot(): LocalSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalSnapshot;
      if (parsed?.profile && Array.isArray(parsed.goals) && Array.isArray(parsed.tasks)) {
        return {
          ...parsed,
          evaluations: Array.isArray(parsed.evaluations) ? parsed.evaluations : [],
          profile: {
            ...createInitialProfile(parsed.profile.uid || 'local_hunter', parsed.profile.displayName),
            ...parsed.profile,
            attributes: parsed.profile.attributes,
            recentStatGains: parsed.profile.recentStatGains ?? [],
            avatarId: normalizeAvatarId(parsed.profile.avatarId),
            notificationPrefs: {
              enabled: parsed.profile.notificationPrefs?.enabled ?? true,
              reminderTime: parsed.profile.notificationPrefs?.reminderTime ?? '18:00',
              eodEnabled: parsed.profile.notificationPrefs?.eodEnabled ?? true,
              eodTime: parsed.profile.notificationPrefs?.eodTime ?? '21:00',
            },
          },
        };
      }
    }
  } catch {
    // Fallback to starter
  }
  const starter = buildStarterLocalSnapshot();
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(starter));
  return starter;
}

export default function App() {
  const [sharedCardId, setSharedCardId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('hunter');
  });

  const [localSnapshot, setLocalSnapshot] = useState<LocalSnapshot>(() => loadLocalSnapshot());
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (localStorage.getItem(ONBOARDING_DONE_KEY) === 'true') return true;
    const snap = loadLocalSnapshot();
    const hasCustomProfile =
      snap.profile.displayName !== 'Shadow Hunter' ||
      snap.profile.totalXp > 0 ||
      snap.profile.tasksCompleted > 0 ||
      snap.profile.goalsCompleted > 0 ||
      snap.goals.length > 1 ||
      snap.tasks.some((t) => t.completed);
    if (hasCustomProfile) {
      localStorage.setItem(ONBOARDING_DONE_KEY, 'true');
      return true;
    }
    return false;
  });
  const [onboardingStep, setOnboardingStep] = useState<'login' | 'welcome'>('login');
  const [needsCloudProfileSetup, setNeedsCloudProfileSetup] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const hasCompletedOnboardingRef = useRef(hasCompletedOnboarding);
  hasCompletedOnboardingRef.current = hasCompletedOnboarding;

  const localSnapshotRef = useRef(localSnapshot);
  localSnapshotRef.current = localSnapshot;

  const unsubDataRef = useRef<(() => void) | null>(null);
  const unsubRotaRef = useRef<(() => void) | null>(null);
  const unsubHabitsRef = useRef<(() => void) | null>(null);
  const materializedHabitKeysRef = useRef<Set<string>>(new Set());
  const completingTaskIdsRef = useRef<Set<string>>(new Set());

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [todaySubTab, setTodaySubTab] = useState<'quests' | 'habits'>('quests');
  const [lightenDayOpen, setLightenDayOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [coPilotOpen, setCoPilotOpen] = useState(false);
  const [coPilotInitialMode, setCoPilotInitialMode] = useState<'chat' | 'coach'>('chat');
  const [coPilotInitialPrompt, setCoPilotInitialPrompt] = useState<string | null>(null);
  const [autoScheduleOpen, setAutoScheduleOpen] = useState(false);
  const [dailyPlan, setDailyPlan] = useState<DailyPlanPayload | null>(() => {
    try {
      const raw = localStorage.getItem('arise_today_ai_plan_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { date?: string; plan?: DailyPlanPayload };
      return parsed?.date === getLocalDateKey() && parsed.plan ? parsed.plan : null;
    } catch {
      return null;
    }
  });
  const [dailyPlanApplied, setDailyPlanApplied] = useState(false);
  const [dailyPlanLoading, setDailyPlanLoading] = useState(false);
  const [coachInsights, setCoachInsights] = useState<CoachInsightItem[]>(() => {
    try {
      const raw = localStorage.getItem('arise_coach_insights_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as { date?: string; insights?: CoachInsightItem[] };
      return parsed?.date === getLocalDateKey() && Array.isArray(parsed.insights)
        ? parsed.insights
        : [];
    } catch {
      return [];
    }
  });
  const [coachLoading, setCoachLoading] = useState(false);
  const [appliedCoachInsightIds, setAppliedCoachInsightIds] = useState<string[]>([]);
  const [dismissedCoachDate, setDismissedCoachDate] = useState<string | null>(() => {
    try {
      return localStorage.getItem('arise_coach_nudge_dismissed_v1');
    } catch {
      return null;
    }
  });
  const [simpleDayViewPref, setSimpleDayViewPref] = useState<boolean | null>(() => {
    try {
      const saved = localStorage.getItem(SIMPLE_DAY_VIEW_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [profileHubTab, setProfileHubTab] = useState<
    'status' | 'rewards' | 'progression' | 'account' | 'options'
  >('status');
  const [mobileNavStyle, setMobileNavStyle] = useState<MobileNavStyle>(() => {
    try {
      const saved = localStorage.getItem(MOBILE_NAV_STYLE_KEY);
      if (saved === 'floating-orb' || saved === 'floating-capsule' || saved === 'bottom-bar') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'bottom-bar';
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const handleChangeMobileNavStyle = (next: MobileNavStyle) => {
    setMobileNavStyle(next);
    try {
      localStorage.setItem(MOBILE_NAV_STYLE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };
  const [accentPalette, setAccentPalette] = useState<AccentPalette>(() => {
    try {
      const saved = localStorage.getItem(ACCENT_PALETTE_KEY);
      if (saved === 'shadow-cyan' || saved === 'monarch-violet' || saved === 'blood-crimson') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'shadow-cyan';
  });
  const handleChangeAccentPalette = (next: AccentPalette) => {
    setAccentPalette(next);
    try {
      localStorage.setItem(ACCENT_PALETTE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };
  useEffect(() => {
    if (accentPalette === 'shadow-cyan') {
      document.documentElement.removeAttribute('data-accent');
    } else {
      document.documentElement.setAttribute('data-accent', accentPalette);
    }
  }, [accentPalette]);
  const [sidebarAutoCollapse, setSidebarAutoCollapse] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_AUTO_COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [sidebarExpanded, setSidebarExpanded] = useState<boolean>(() => !sidebarAutoCollapse);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 768px)').matches
      : true
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktopViewport(e.matches);
    setIsDesktopViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const toggleSidebarAutoCollapse = () => {
    setSidebarAutoCollapse((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_AUTO_COLLAPSE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };
  const openDayQuestsFromCalendar = (dk: string) => {
    setSelectedDate(dk);
    const dTarget = new Date(`${dk}T00:00:00`);
    const dToday = new Date(`${getLocalDateKey()}T00:00:00`);
    const diffDays = Math.floor((dTarget.getTime() - dToday.getTime()) / 86400000);
    setQuestWeekOffset(diffDays > 0 ? Math.floor(diffDays / 7) : 0);
    setTodaySubTab('quests');
    setActiveTab('today');
  };
  const [user, setUser] = useState<User | null>(null);
  const [isAnonymousSession, setIsAnonymousSession] = useState(false);
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cloudProfile, setCloudProfile] = useState<CloudHunterProfile | null>(null);
  const [cloudGoals, setCloudGoals] = useState<Goal[]>([]);
  const [cloudTasks, setCloudTasks] = useState<DailyTask[]>([]);
  const [cloudRewards, setCloudRewards] = useState<RewardItem[]>([]);
  const [cloudEvaluations, setCloudEvaluations] = useState<SystemEvaluationRecord[]>([]);
  const [rota, setRota] = useState<ShiftRotaState>(() => loadLocalRotaState());
  const [habits, setHabits] = useState<RecurringHabit[]>(() => loadLocalHabits());

  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey());
  const [questWeekOffset, setQuestWeekOffset] = useState<number>(0);
  const [expandedGoalScheduleIds, setExpandedGoalScheduleIds] = useState<string[]>([]);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [shiftCalendarOpen, setShiftCalendarOpen] = useState(false);
  const [habitsModalOpen, setHabitsModalOpen] = useState(false);
  const [rebalanceProposal, setRebalanceProposal] = useState<RebalanceProposalSummary | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [eodModalOpen, setEodModalOpen] = useState(false);
  const [splitTargetTask, setSplitTargetTask] = useState<DailyTask | null>(null);
  const [penaltyModalOpen, setPenaltyModalOpen] = useState(false);
  const [dismissedEvalIds, setDismissedEvalIds] = useState<string[]>([]);

  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickQuestType, setQuickQuestType] = useState<QuestType>('main');
  const [quickTaskDifficulty, setQuickTaskDifficulty] = useState<TaskDifficulty>('D');
  const [quickTaskStat, setQuickTaskStat] = useState<'AUTO' | AttributeKey>('AUTO');
  const [quickTaskGoalId, setQuickTaskGoalId] = useState<string>('');
  const [quickQuestScope, setQuickQuestScope] = useState<'personal' | 'shared'>('personal');
  const [addQuestOpen, setAddQuestOpen] = useState(false);
  const [pulsedStat, setPulsedStat] = useState<AttributeKey | null>(null);

  // Partner System real-time state (kept above all early returns)
  const [partnership, setPartnership] = useState<PartnershipDoc | null>(null);
  const [sharedItems, setSharedItems] = useState<SharedPartnerItem[]>([]);
  const [partnerRota, setPartnerRota] = useState<ShiftRotaState | null>(null);
  const [activePartnerInvite, setActivePartnerInvite] = useState<PartnerInviteDoc | null>(null);
  const lastMemberSnapshotKeyRef = useRef<string>('');
  const lastRotaSnapshotPairRef = useRef<string>('');

  const [aiInFlight, setAiInFlight] = useState(false);
  const [aiQuota, setAiQuota] = useState<AIQuotaSnapshot>({
    quotaUsed: 0,
    quotaRemaining: 15,
    dailyLimit: 15,
  });
  const [lastAIProvider, setLastAIProvider] = useState<LastAIProviderRecord | null>(() =>
    loadLastAIProvider()
  );
  const [systemBriefing, setSystemBriefing] = useState<BriefingResultPayload | null>(null);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const [dimensionSecondsLeft, setDimensionSecondsLeft] = useState<number>(30 * 60);
  const dimensionExpireTriggeredRef = useRef(false);
  const autoEvalAttemptedKeyRef = useRef<string>('');
  const monthSnapshotSyncedRef = useRef<string>('');
  const attributeBackfillAttemptedRef = useRef<string>('');
  const pulseTimerRef = useRef<number | null>(null);

  const isCloudMode = Boolean(user && cloudProfile);
  const profile = isCloudMode ? cloudProfile! : localSnapshot.profile;
  const goals = isCloudMode ? cloudGoals : localSnapshot.goals;
  const tasks = isCloudMode ? cloudTasks : localSnapshot.tasks;
  const rewards = isCloudMode ? cloudRewards : localSnapshot.rewards;
  const evaluations = isCloudMode ? cloudEvaluations : (localSnapshot.evaluations ?? []);
  const aiQuotaReached = aiQuota.quotaRemaining <= 0;

  const latestProfileRef = useRef<CloudHunterProfile>(profile);
  latestProfileRef.current = profile;
  const handleChooseDeductXpRef = useRef<(() => Promise<void>) | null>(null);
  const handleChoosePenaltyDimensionRef = useRef<(() => Promise<void>) | null>(null);

  const commitLocalSnapshot = (
    updater: LocalSnapshot | ((prev: LocalSnapshot) => LocalSnapshot)
  ) => {
    setLocalSnapshot((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      localSnapshotRef.current = next;
      return next;
    });
  };

  const startCloudSubscription = (uid: string) => {
    if (unsubDataRef.current) {
      unsubDataRef.current();
    }
    if (unsubRotaRef.current) {
      unsubRotaRef.current();
    }
    if (unsubHabitsRef.current) {
      unsubHabitsRef.current();
    }
    unsubDataRef.current = subscribeUserData(uid, {
      onProfile: setCloudProfile,
      onGoals: setCloudGoals,
      onTasks: setCloudTasks,
      onRewards: setCloudRewards,
      onEvaluations: setCloudEvaluations,
    });
    unsubRotaRef.current = subscribeCloudRota(uid, {
      onRota: (entries, settings) => {
        const next: ShiftRotaState = { entries, settings };
        setRota(next);
        try {
          localStorage.setItem(LOCAL_ROTA_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
      },
    });
    unsubHabitsRef.current = subscribeCloudHabits(uid, {
      onHabits: (nextHabits) => {
        setHabits(nextHabits);
        try {
          localStorage.setItem(LOCAL_HABITS_STORAGE_KEY, JSON.stringify(nextHabits));
        } catch {
          // Ignore storage quota issues
        }
      },
    });
  };

  const showToast = (
    title: string,
    detail: string,
    tone: 'info' | 'penalty' | 'levelup' = 'info'
  ) => {
    const type: SystemNotifyType =
      tone === 'penalty' ? 'warning' : tone === 'levelup' ? 'level_up' : 'info';
    notify({ type, title, body: detail });
  };

  const notifyPenaltyJudgment = (
    missedCount: number,
    xpAtStake: number,
    currentTotalXp: number
  ) => {
    const deductAmount = Math.min(currentTotalXp, xpAtStake);
    notify({
      type: 'penalty',
      stamp: 'WARNING',
      title: 'Penalty Judgment Triggered',
      body: `${missedCount} missed quests recorded. Choose to deduct -${deductAmount} XP immediately or enter the 30-minute Penalty Dimension.`,
      stats: {
        penaltyXp: deductAmount,
        countLabel: '3 / 3 Misses',
      },
      actions: [
        {
          id: 'deduct_xp',
          label: `Deduct from XP (-${deductAmount} XP)`,
          sublabel: 'Clear warning immediately via XP penalty',
          tone: 'danger',
          onSelect: async () => {
            if (handleChooseDeductXpRef.current) {
              await handleChooseDeductXpRef.current();
            } else {
              setPenaltyModalOpen(true);
            }
          },
        },
        {
          id: 'enter_dimension',
          label: 'Enter Penalty Dimension',
          sublabel: '30-minute survival trial · 0 XP lost if cleared',
          tone: 'primary',
          onSelect: async () => {
            if (handleChoosePenaltyDimensionRef.current) {
              await handleChoosePenaltyDimensionRef.current();
            } else {
              setPenaltyModalOpen(true);
            }
          },
        },
      ],
    });
  };

  const emitNewlyUnlockedRewards = (
    beforeProfile: CloudHunterProfile,
    afterProfile: CloudHunterProfile,
    prevLevel: number,
    prevRank: HunterRank,
    newLevel: number,
    newRank: HunterRank
  ) => {
    const newBadgeIds = afterProfile.unlockedBadgeIds.filter(
      (id) => !beforeProfile.unlockedBadgeIds.includes(id)
    );
    for (const badgeId of newBadgeIds) {
      const badge = BADGE_CATALOG.find((b) => b.id === badgeId);
      if (badge) {
        notify({
          type: 'title_badge',
          stamp: 'BADGE UNLOCKED',
          title: badge.name,
          body: `${badge.description} Title granted: "${badge.titleReward}".`,
          stats: { countLabel: badge.rarity },
        });
      }
    }

    const newTitles = TITLE_CATALOG.filter(
      (t) =>
        t.isUnlocked(afterProfile, newLevel, newRank) &&
        !t.isUnlocked(beforeProfile, prevLevel, prevRank) &&
        (!t.badgeId || !newBadgeIds.includes(t.badgeId))
    );
    for (const titleDef of newTitles) {
      notify({
        type: 'title_badge',
        stamp: 'TITLE UNLOCKED',
        title: titleDef.title,
        body: `New Hunter title unlocked: ${titleDef.conditionText}`,
        stats: { countLabel: titleDef.rarity },
      });
    }
  };

  useEffect(() => {
    if (!isCloudMode) {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localSnapshot));
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [localSnapshot, isCloudMode]);

  useEffect(() => {
    const flushLocal = () => {
      if (!user || !cloudProfile) {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localSnapshotRef.current));
        } catch {
          // Ignore storage quota issues
        }
      }
    };
    window.addEventListener('pagehide', flushLocal);
    window.addEventListener('beforeunload', flushLocal);
    return () => {
      window.removeEventListener('pagehide', flushLocal);
      window.removeEventListener('beforeunload', flushLocal);
    };
  }, [user, cloudProfile]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setIsAnonymousSession(Boolean(firebaseUser?.isAnonymous));
      setAuthUserEmail(firebaseUser?.email ?? null);
      setCloudSyncError(null);

      if (unsubDataRef.current) {
        unsubDataRef.current();
        unsubDataRef.current = null;
      }
      if (unsubRotaRef.current) {
        unsubRotaRef.current();
        unsubRotaRef.current = null;
      }
      if (unsubHabitsRef.current) {
        unsubHabitsRef.current();
        unsubHabitsRef.current = null;
      }

      if (!firebaseUser) {
        setCloudProfile(null);
        setCloudGoals([]);
        setCloudTasks([]);
        setCloudRewards([]);
        setCloudEvaluations([]);
        setRota(loadLocalRotaState());
        setHabits(loadLocalHabits());
        setNeedsCloudProfileSetup(false);
        setAuthReady(true);
        return;
      }

      try {
        const exists = await checkCloudProfileExists(firebaseUser.uid);

        if (exists) {
          localStorage.setItem(ONBOARDING_DONE_KEY, 'true');
          hasCompletedOnboardingRef.current = true;
          setHasCompletedOnboarding(true);
          setNeedsCloudProfileSetup(false);
          startCloudSubscription(firebaseUser.uid);
        } else if (!hasCompletedOnboardingRef.current) {
          // Brand-new session coming from Log In page -> finish profile creation on Welcome page
          setNeedsCloudProfileSetup(true);
          setOnboardingStep('welcome');
        } else {
          // Local user activating Partner Link / syncing their local progress into this UID
          const latestLocal = localSnapshotRef.current;
          await ensureCloudUserInitialized(
            firebaseUser.uid,
            latestLocal.profile.displayName || firebaseUser.displayName || 'Hunter',
            { seedFromLocal: latestLocal }
          );
          // Also migrate any local shift rota entries & recurring habits seamlessly
          try {
            const localRota = loadLocalRotaState();
            await saveCloudRotaSettings(firebaseUser.uid, localRota.settings);
            const entriesByMonth: Record<string, ShiftRotaState['entries']> = {};
            for (const [dateKey, entry] of Object.entries(localRota.entries)) {
              const mk = dateKey.slice(0, 7);
              if (!entriesByMonth[mk]) entriesByMonth[mk] = {};
              entriesByMonth[mk][dateKey] = entry;
            }
            for (const [mk, monthEntries] of Object.entries(entriesByMonth)) {
              await saveCloudRotaMonth(firebaseUser.uid, mk, monthEntries);
            }
            const localHabits = loadLocalHabits();
            for (const h of localHabits) {
              await saveCloudHabit(firebaseUser.uid, h);
            }
          } catch {
            // Non-blocking best-effort migration of secondary local collections
          }
          setNeedsCloudProfileSetup(false);
          startCloudSubscription(firebaseUser.uid);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to sync with cloud storage.';
        console.error('Cloud sync error:', err);
        setCloudSyncError(msg);
        showToast(
          'Cloud Sync Error',
          'Could not connect to cloud storage. Continuing with local data.',
          'penalty'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsubAuth();
      if (unsubDataRef.current) {
        unsubDataRef.current();
        unsubDataRef.current = null;
      }
      if (unsubRotaRef.current) {
        unsubRotaRef.current();
        unsubRotaRef.current = null;
      }
      if (unsubHabitsRef.current) {
        unsubHabitsRef.current();
        unsubHabitsRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    fetchAIStatus(user?.uid)
      .then((status) => {
        setAiQuota({
          quotaUsed: status.quotaUsed,
          quotaRemaining: status.quotaRemaining,
          dailyLimit: status.dailyLimit,
        });
        if (status.lastProvider) {
          setLastAIProvider(status.lastProvider);
        }
      })
      .catch(() => {
        // Ignore transient status fetch failure
      });
  }, [authReady, user?.uid]);

  // Automatic Daily Rollover Check
  useEffect(() => {
    const todayKey = getLocalDateKey();
    if (!authReady || (user && !cloudProfile)) return;
    if (!profile || profile.lastRolloverDate >= todayKey) return;

    const result = evaluateDailyRollover(profile, tasks, todayKey, goals);
    const nextProfile: CloudHunterProfile = {
      ...profile,
      ...result.updatedProfile,
      uid: profile.uid,
      avatarId: profile.avatarId ?? 'shadow_monarch',
      notificationPrefs: profile.notificationPrefs,
    };

    latestProfileRef.current = nextProfile;

    if (isCloudMode && user) {
      updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
    }

    if (result.choiceTriggered) {
      const msg = `Missed ${result.missedTasksCount} pending quests. Deduct -${Math.min(nextProfile.totalXp, result.xpLost)} XP or enter the 30-minute Penalty Dimension.`;
      notifyPenaltyJudgment(result.missedTasksCount, result.xpLost, nextProfile.totalXp);
      dispatchSystemNotification('Penalty Judgment Required', msg);
    } else if (result.missedTasksCount > 0 && !result.shieldConsumed) {
      notify({
        type: 'warning',
        stamp: 'WARNING',
        title: 'Missed Quest Warning',
        body: `Pending misses: ${result.missedTasksCount}/3. Reaching 3 triggers Penalty Judgment.`,
        stats: {
          penaltyXp: result.xpLost,
          countLabel: `Pending misses: ${result.missedTasksCount}/3`,
        },
      });
    } else if (result.shieldConsumed) {
      notify({
        type: 'info',
        title: 'Streak Shield Consumed',
        body: 'Your Streak Shield absorbed missed quests and preserved your streak.',
      });
    }
  }, [authReady, cloudProfile, profile, tasks, goals, isCloudMode, user]);

  // Shared 30-Minute Penalty Dimension Countdown Timer
  useEffect(() => {
    if (profile.penalty?.mode !== 'dimension') {
      dimensionExpireTriggeredRef.current = false;
      setDimensionSecondsLeft(30 * 60);
      return;
    }

    const activePenalty = profile.penalty;
    if (!activePenalty.dimensionExpiresAt) {
      const seededExpiresAt = Date.now() + PENALTY_DIMENSION_DURATION_MS;
      const patchedProfile: CloudHunterProfile = {
        ...profile,
        penalty: {
          ...activePenalty,
          dimensionExpiresAt: seededExpiresAt,
        },
      };
      if (isCloudMode && user) {
        void updateCloudProgression(user.uid, patchedProfile);
      } else {
        commitLocalSnapshot((prev) => ({ ...prev, profile: patchedProfile }));
      }
      setDimensionSecondsLeft(30 * 60);
      return;
    }

    const expiresAt = activePenalty.dimensionExpiresAt;
    const tick = () => {
      const remainingSec = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setDimensionSecondsLeft(remainingSec);
      if (remainingSec <= 0 && !dimensionExpireTriggeredRef.current) {
        dimensionExpireTriggeredRef.current = true;
        const stake = activePenalty.pendingPenaltyXp ?? 150;
        const deducted = Math.min(profile.totalXp, stake);
        const hadStreak = profile.currentStreak;
        const todayDateKey = getLocalDateKey();
        const nextDailyHistory = recordDailyActivity(profile.dailyHistory, todayDateKey, {
          xpLostDelta: deducted,
        });
        const expiredProfile: CloudHunterProfile = {
          ...profile,
          totalXp: Math.max(0, profile.totalXp - deducted),
          currentStreak: 0,
          penalty: null,
          dailyHistory: nextDailyHistory,
        };
        if (isCloudMode && user) {
          void updateCloudProgression(user.uid, expiredProfile);
        } else {
          commitLocalSnapshot((prev) => ({ ...prev, profile: expiredProfile }));
        }
        setPenaltyModalOpen(false);
        const msg = `30-minute Penalty Dimension timer expired. -${deducted} XP deducted.`;
        notify({
          type: 'quest_fail',
          stamp: 'PENALTY FAILED',
          title: 'Penalty Dimension Failed',
          body: msg,
          stats: { penaltyXp: deducted },
        });
        if (hadStreak > 0) {
          notify({
            type: 'warning',
            stamp: 'STREAK BROKEN',
            title: 'Streak Broken',
            body: `Your ${hadStreak}-day streak has reset to 0.`,
          });
        }
        dispatchSystemNotification('Penalty Trial Failed', msg);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [profile, isCloudMode, user]);

  // Daily Quest Reminder (6 PM) + End-of-Day Progress Check-In (9 PM) Scheduler
  useEffect(() => {
    const checkSchedules = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const todayKey = getLocalDateKey(now);

      const remainingToday = tasks.filter(
        (t) => !t.completed && t.scheduledDate === todayKey
      );

      if (profile.notificationPrefs.enabled) {
        const sentKey = `arise_notif_sent_${todayKey}`;
        if (
          currentHHMM >= profile.notificationPrefs.reminderTime &&
          !localStorage.getItem(sentKey) &&
          remainingToday.length > 0
        ) {
          localStorage.setItem(sentKey, '1');
          const msg = `Complete today's ${remainingToday.length} quest(s) to protect your ${profile.currentStreak}-day streak.`;
          notify({
            type: 'info',
            stamp: 'QUEST REMINDER',
            title: 'Daily Quest Reminder',
            body: msg,
            stats: { countLabel: `${remainingToday.length} Remaining` },
          });
          dispatchSystemNotification('Daily Quest Reminder', msg, 'arise-daily-reminder');
        }
      }

      if (profile.notificationPrefs.eodEnabled) {
        const eodKey = `arise_eod_sent_${todayKey}`;
        if (
          currentHHMM >= profile.notificationPrefs.eodTime &&
          !localStorage.getItem(eodKey)
        ) {
          localStorage.setItem(eodKey, '1');
          const xpAtRisk = Math.min(
            600,
            remainingToday.reduce(
              (sum, t) => sum + DIFFICULTY_TABLE[t.difficulty].penaltyXpLoss,
              0
            )
          );
          const eodBody =
            remainingToday.length > 0
              ? `${remainingToday.length} quest(s) unlogged (-${xpAtRisk} XP at risk). Open End-of-Day Check-In to log progress.`
              : 'All daily quests cleared today. Review your End-of-Day System Log.';
          notify({
            type: remainingToday.length > 0 ? 'warning' : 'info',
            stamp: 'END-OF-DAY LOG',
            title: 'End-of-Day Log Reminder',
            body: eodBody,
            stats: remainingToday.length > 0 ? { penaltyXp: xpAtRisk } : undefined,
          });
          dispatchSystemNotification(
            'End-of-Day Progress Check-In',
            eodBody,
            'arise-eod-reminder'
          );
          setEodModalOpen(true);
        }
      }
    };

    checkSchedules();
    const timer = setInterval(checkSchedules, 60_000);
    return () => clearInterval(timer);
  }, [profile.notificationPrefs, profile.currentStreak, tasks]);

  // Sync device Web Push schedule to server for closed-app / iOS lock-screen delivery
  const webPushSchedule = useMemo<WebPushSchedulePayload>(() => {
    const todayKey = getLocalDateKey();
    const todayTasks = tasks.filter((t) => t.scheduledDate === todayKey && !t.isRecoveryQuest);
    const remainingToday = todayTasks.filter((t) => !t.completed);
    const xpAtRisk = Math.min(
      600,
      remainingToday.reduce((sum, t) => sum + DIFFICULTY_TABLE[t.difficulty].penaltyXpLoss, 0)
    );
    return {
      enabled: profile.notificationPrefs.enabled,
      reminderTime: profile.notificationPrefs.reminderTime,
      eodEnabled: profile.notificationPrefs.eodEnabled,
      eodTime: profile.notificationPrefs.eodTime,
      timeZone: getDeviceTimeZone(),
      pendingTodayCount: remainingToday.length,
      hasTrackedTasksToday: todayTasks.length > 0,
      xpAtRisk,
      currentStreak: profile.currentStreak,
      localDateKey: todayKey,
    };
  }, [profile.notificationPrefs, profile.currentStreak, tasks]);

  useEffect(() => {
    if (!authReady || !hasCompletedOnboarding || needsCloudProfileSetup) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const timer = setTimeout(() => {
      void syncWebPushSchedule(webPushSchedule);
    }, 800);
    return () => clearTimeout(timer);
  }, [authReady, hasCompletedOnboarding, needsCloudProfileSetup, webPushSchedule]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibleSync = () => {
      if (
        document.visibilityState === 'visible' &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        void syncWebPushSchedule(webPushSchedule, true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibleSync);
    return () => document.removeEventListener('visibilitychange', handleVisibleSync);
  }, [webPushSchedule]);

  // First Open of the Day: Quests Due & Streak at Risk
  useEffect(() => {
    const todayDate = getLocalDateKey();
    if (
      !authReady ||
      !hasCompletedOnboarding ||
      needsCloudProfileSetup ||
      (user && !cloudProfile) ||
      profile.lastRolloverDate < todayDate ||
      profile.penalty?.mode === 'choice'
    ) {
      return;
    }

    const firstOpenKey = 'arise_first_open_day_v1';
    if (localStorage.getItem(firstOpenKey) === todayDate) {
      return;
    }
    localStorage.setItem(firstOpenKey, todayDate);

    const pendingTodayCount = tasks.filter(
      (t) => !t.completed && !t.isRecoveryQuest && t.scheduledDate === todayDate
    ).length;

    if (pendingTodayCount > 0) {
      const streakAtRisk = profile.currentStreak > 0;
      notify({
        type: streakAtRisk ? 'warning' : 'info',
        stamp: streakAtRisk ? 'STREAK AT RISK' : 'DAILY QUOTES',
        title: 'Quests Due Today',
        body: streakAtRisk
          ? `${pendingTodayCount} quest(s) due today. Complete them before rollover to keep your ${profile.currentStreak}-day streak alive.`
          : `${pendingTodayCount} daily quest(s) scheduled for today. Begin execution.`,
        stats: { countLabel: `${pendingTodayCount} Due Today` },
      });
    }
  }, [
    authReady,
    hasCompletedOnboarding,
    needsCloudProfileSetup,
    user,
    cloudProfile,
    profile.lastRolloverDate,
    profile.penalty?.mode,
    profile.currentStreak,
    tasks,
  ]);

  useEffect(() => {
    if (!quickTaskGoalId && goals.length > 0) {
      setQuickTaskGoalId(goals[0].id);
    }
  }, [goals, quickTaskGoalId]);

  // Month-Start Level/Rank Snapshot Sync
  useEffect(() => {
    if (!authReady || !profile) return;
    const currentMonthKey = getMonthKey();
    const syncKey = `${profile.uid}:${currentMonthKey}`;
    if (
      profile.monthStartSnapshot?.monthKey === currentMonthKey ||
      monthSnapshotSyncedRef.current === syncKey
    ) {
      return;
    }
    monthSnapshotSyncedRef.current = syncKey;
    const nextProfile: CloudHunterProfile = {
      ...profile,
      monthStartSnapshot: {
        monthKey: currentMonthKey,
        level: getLevelProgress(profile.totalXp).level,
        rank: getRankFromXp(profile.totalXp).rank,
      },
    };
    if (isCloudMode && user) {
      void updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
    }
  }, [authReady, profile, isCloudMode, user]);

  // One-Time Auto-Leveling Attribute Backfill (runs only when profile.attributes is absent)
  useEffect(() => {
    if (!authReady || !profile) return;
    if (isCloudMode && !cloudProfile) return;
    if (profile.attributes) return;
    const backfillKey = `${profile.uid}`;
    if (attributeBackfillAttemptedRef.current === backfillKey) return;

    const timer = window.setTimeout(() => {
      const latest = latestProfileRef.current;
      if (latest.attributes) return;
      attributeBackfillAttemptedRef.current = backfillKey;
      const result = backfillAttributesFromHistory(latest, tasks, goals);
      const nextProfile: CloudHunterProfile = {
        ...latest,
        hunterId: getHunterDisplayId(latest.uid, latest.hunterId),
        attributes: result.attributes,
        recentStatGains: result.recentStatGains,
      };
      if (isCloudMode && user) {
        void updateCloudProgression(user.uid, nextProfile);
      } else {
        commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
      }
    }, isCloudMode ? 450 : 50);

    return () => window.clearTimeout(timer);
  }, [authReady, profile, cloudProfile, tasks, goals, isCloudMode, user]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  // Partner System: real-time subscription to active partnership, shared items & partner rota
  useEffect(() => {
    if (!isCloudMode || !user) {
      setPartnership(null);
      setSharedItems([]);
      setPartnerRota(null);
      setActivePartnerInvite(null);
      setQuickQuestScope('personal');
      lastMemberSnapshotKeyRef.current = '';
      lastRotaSnapshotPairRef.current = '';
      return;
    }

    const unsub = subscribeActivePartnership(user.uid, {
      onPartnership: (next) => {
        setPartnership(next);
        if (next) {
          setActivePartnerInvite(null);
        } else {
          setQuickQuestScope('personal');
          lastMemberSnapshotKeyRef.current = '';
          lastRotaSnapshotPairRef.current = '';
        }
      },
      onSharedItems: setSharedItems,
      onPartnerRota: setPartnerRota,
    });

    return () => unsub();
  }, [isCloudMode, user]);

  // Partner System: mirror own profile summary & live Penalty Dimension status into partnership doc
  useEffect(() => {
    if (!isCloudMode || !user || !partnership) return;
    const inPenaltyDim = profile.penalty?.mode === 'dimension';
    const penExp = inPenaltyDim ? (profile.penalty?.dimensionExpiresAt ?? 0) : 0;
    const fingerprint = `${partnership.id}|${profile.displayName}|${profile.totalXp}|${profile.currentStreak}|${profile.avatarId ?? ''}|${inPenaltyDim ? 1 : 0}|${penExp}`;
    if (lastMemberSnapshotKeyRef.current === fingerprint) return;
    lastMemberSnapshotKeyRef.current = fingerprint;
    void syncOwnPartnerMemberSnapshot(partnership.id, user.uid, profile);
  }, [isCloudMode, user, partnership, profile]);

  // Partner System: ensure own rota snapshot is mirrored when pairing activates
  useEffect(() => {
    if (!isCloudMode || !user || !partnership) return;
    const pairKey = `${partnership.id}:${user.uid}`;
    if (lastRotaSnapshotPairRef.current === pairKey) return;
    lastRotaSnapshotPairRef.current = pairKey;
    void syncOwnRotaSnapshot(partnership.id, user.uid, rota);
  }, [isCloudMode, user, partnership, rota]);

  // Idempotent recurring habit materialization for the viewed date (>= today)
  useEffect(() => {
    if (!authReady || (user && !cloudProfile)) return;
    if (!hasCompletedOnboarding || needsCloudProfileSetup) return;
    if (habits.length === 0) return;

    const currentTodayKey = getLocalDateKey();
    if (selectedDate < currentTodayKey) return;

    const modeKey = isCloudMode && user ? `cloud:${user.uid}` : 'local';
    const existingIds = new Set(tasks.map((t) => t.id));
    const existingHabitDates = new Set(
      tasks
        .filter((t) => t.habitId)
        .map((t) => `${t.habitId}:${t.scheduledDate}`)
    );

    const toCreate: DailyTask[] = [];
    for (const habit of habits) {
      if (habit.paused) continue;
      const guardKey = `${modeKey}:${selectedDate}:${habit.id}`;
      if (materializedHabitKeysRef.current.has(guardKey)) continue;

      const deterministicId = buildHabitTaskId(habit.id, selectedDate);
      if (
        existingIds.has(deterministicId) ||
        existingHabitDates.has(`${habit.id}:${selectedDate}`)
      ) {
        materializedHabitKeysRef.current.add(guardKey);
        continue;
      }

      const materialized = buildMaterializedHabitTask(habit, selectedDate, rota, goals);
      if (!materialized) continue;
      materializedHabitKeysRef.current.add(guardKey);
      toCreate.push(materialized);
    }

    if (toCreate.length === 0) return;

    if (isCloudMode && user) {
      for (const taskItem of toCreate) {
        void ensureCloudHabitTask(user.uid, taskItem);
      }
    } else {
      commitLocalSnapshot((prev) => {
        const prevIds = new Set(prev.tasks.map((t) => t.id));
        const fresh = toCreate.filter((t) => !prevIds.has(t.id));
        if (fresh.length === 0) return prev;
        return { ...prev, tasks: [...fresh, ...prev.tasks] };
      });
    }
  }, [
    authReady,
    user,
    cloudProfile,
    hasCompletedOnboarding,
    needsCloudProfileSetup,
    habits,
    selectedDate,
    rota,
    goals,
    tasks,
    isCloudMode,
  ]);

  const syncAfterAIResponse = (meta: {
    provider: 'gemini' | 'groq';
    model: string;
    fallbackUsed?: boolean;
    quotaUsed: number;
    quotaRemaining: number;
    dailyLimit: number;
    lookupsUsed?: number;
    lookupsRemaining?: number;
    dailyLookupLimit?: number;
  }) => {
    setLastAIProvider({
      provider: meta.provider,
      model: meta.model,
      answeredAt: new Date().toISOString(),
    });
    setAiQuota((prev) => ({
      quotaUsed: meta.quotaUsed,
      quotaRemaining: meta.quotaRemaining,
      dailyLimit: meta.dailyLimit,
      lookupsUsed: meta.lookupsUsed ?? prev.lookupsUsed,
      lookupsRemaining: meta.lookupsRemaining ?? prev.lookupsRemaining,
      dailyLookupLimit: meta.dailyLookupLimit ?? prev.dailyLookupLimit,
    }));
    if (meta.fallbackUsed) {
      notify({
        type: 'ai_message',
        stamp: 'PROVIDER FALLBACK',
        title: 'Fallback Provider Answered',
        body: `[SYSTEM] Primary AI unavailable. Fallback provider ${meta.provider.toUpperCase()} (${meta.model}) answered.`,
      });
    }
  };

  const handleAIErrorState = (err: unknown): Error => {
    const msg = err instanceof Error ? err.message : '[SYSTEM] AI request failed.';
    if (msg.includes('Daily AI quota reached')) {
      setAiQuota((prev) => ({
        ...prev,
        quotaUsed: prev.dailyLimit,
        quotaRemaining: 0,
      }));
      notify({
        type: 'warning',
        stamp: 'AI QUOTA',
        title: 'Daily AI Quota Reached',
        body: '[SYSTEM] Daily AI quota reached. Try again after quota reset.',
      });
    }
    return new Error(msg);
  };

  const executeMonthlyEvaluation = async (
    triggerSource: 'auto' | 'manual'
  ): Promise<MonthlyEvaluationRecord | null> => {
    const now = new Date();
    const today = getLocalDateKey(now);
    const guard = canRunMonthlyEvaluation(profile, now);

    if (!guard.allowed) {
      if (triggerSource === 'manual' && guard.reason) {
        showToast('Monthly Evaluation Unavailable', guard.reason, 'penalty');
      }
      return null;
    }
    if (aiInFlight) {
      if (triggerSource === 'manual') {
        showToast('System Busy', 'Wait for the active AI request to finish.', 'info');
      }
      return null;
    }
    if (aiQuotaReached) {
      if (triggerSource === 'manual') {
        showToast('AI Quota Reached', '[SYSTEM] Daily AI quota reached.', 'penalty');
      }
      return null;
    }

    setAiInFlight(true);
    try {
      const { targetMonthKey, triggerMonthKey } = resolveMonthlyTargetKey(now, evaluations);
      const monthlyStats = computeMonthlyEvaluationStats({
        monthKey: targetMonthKey,
        profile,
        tasks,
        goals,
        todayDate: now,
        includeCurrentWeekRate: true,
      });

      const prevMonthKey = getPreviousMonthKey(targetMonthKey);
      const existingPrev = evaluations.find(
        (ev): ev is MonthlyEvaluationRecord =>
          ev.type === 'monthly' && ev.periodKey === prevMonthKey
      );
      let lastMonthStats: MonthlyEvaluationStats | null = existingPrev?.stats ?? null;
      if (!lastMonthStats) {
        const hasPrevHistory =
          Object.keys(profile.dailyHistory || {}).some((k) =>
            k.startsWith(`${prevMonthKey}-`)
          ) || tasks.some((t) => t.scheduledDate.startsWith(`${prevMonthKey}-`));
        if (hasPrevHistory) {
          lastMonthStats = computeMonthlyEvaluationStats({
            monthKey: prevMonthKey,
            profile,
            tasks,
            goals,
            todayDate: now,
            includeCurrentWeekRate: false,
          });
        }
      }

      const res = await callClientSystemAI<MonthlyEvaluationResultPayload>({
        task: 'monthly_evaluation',
        context: {
          goalTitle: monthlyStats.monthLabel,
          deadline: monthlyStats.monthKey,
          dailyMinutes: 30,
          todayQuests: [],
          streak: monthlyStats.bestStreak,
          recentLogs: [],
          monthlyStats,
          lastMonthStats,
        },
        uid: user?.uid,
      });
      syncAfterAIResponse(res);

      const record: MonthlyEvaluationRecord = {
        id: sanitizeId(`monthly_${targetMonthKey}_${triggerMonthKey}`),
        type: 'monthly',
        periodKey: targetMonthKey,
        generatedDate: today,
        bossQuestAdded: false,
        stats: monthlyStats,
        aiResult: res.data,
      };

      const nextProfile: CloudHunterProfile = {
        ...profile,
        lastEvaluationDate: today,
        lastMonthlyEvalMonth: triggerMonthKey,
      };

      if (isCloudMode && user) {
        await saveCloudEvaluation(user.uid, record);
        await updateCloudProgression(user.uid, nextProfile);
      } else {
        commitLocalSnapshot((prev) => ({
          ...prev,
          profile: nextProfile,
          evaluations: [
            record,
            ...(prev.evaluations ?? []).filter((ev) => ev.id !== record.id),
          ],
        }));
      }

      setDismissedEvalIds((prev) => prev.filter((id) => id !== record.id));
      notify({
        type: 'ai_message',
        stamp: 'MONTHLY STATUS',
        title: `Monthly Evaluation Ready (${monthlyStats.monthLabel})`,
        body: res.data.assessment,
      });
      return record;
    } catch (err) {
      const normalized = handleAIErrorState(err);
      if (triggerSource === 'manual') {
        showToast('Monthly Evaluation Error', normalized.message, 'penalty');
      }
      return null;
    } finally {
      setAiInFlight(false);
    }
  };

  const executeWeeklyEvaluation = async (): Promise<WeeklyEvaluationRecord | null> => {
    const now = new Date();
    const today = getLocalDateKey(now);
    const guard = canRunWeeklyEvaluation(profile, now);

    if (!guard.allowed || aiInFlight || aiQuotaReached) {
      return null;
    }

    setAiInFlight(true);
    try {
      const weeklyStats = computeWeeklyEvaluationStats(profile, tasks, goals, now);
      // Never silently move quests during weekly eval — build a rota-aware proposal for user approval
      const proposal = buildRotaRebalanceProposal({
        goals,
        tasks,
        todayKey: today,
        rota,
        triggerReason: 'Weekly evaluation detected missed or conflicting goal quests — review before applying.',
      });
      if (proposal.moves.length > 0 || proposal.overflow.length > 0) {
        setRebalanceProposal(proposal);
      }

      const res = await callClientSystemAI<WeeklyEvaluationResultPayload>({
        task: 'weekly_evaluation',
        context: {
          goalTitle: 'Weekly Evaluation',
          deadline: weeklyStats.weekKey,
          dailyMinutes: 30,
          todayQuests: [],
          streak: weeklyStats.bestStreak,
          recentLogs: [],
          weeklyStats,
        },
        uid: user?.uid,
      });
      syncAfterAIResponse(res);

      const record: WeeklyEvaluationRecord = {
        id: sanitizeId(`weekly_${weeklyStats.weekKey}`),
        type: 'weekly',
        periodKey: weeklyStats.weekKey,
        generatedDate: today,
        bossQuestAdded: false,
        stats: weeklyStats,
        aiResult: res.data,
      };

      const nextProfile: CloudHunterProfile = {
        ...profile,
        lastEvaluationDate: today,
        lastWeeklyEvalDate: today,
      };

      if (isCloudMode && user) {
        await saveCloudEvaluation(user.uid, record);
        await updateCloudProgression(user.uid, nextProfile);
      } else {
        commitLocalSnapshot((prev) => ({
          ...prev,
          profile: nextProfile,
          evaluations: [
            record,
            ...(prev.evaluations ?? []).filter((ev) => ev.id !== record.id),
          ],
        }));
      }

      setDismissedEvalIds((prev) => prev.filter((id) => id !== record.id));
      notify({
        type: 'ai_message',
        stamp: 'WEEKLY EVALUATION',
        title:
          proposal.moves.length > 0
            ? `Weekly Eval Ready · Review ${proposal.moves.length} Proposed Change${proposal.moves.length === 1 ? '' : 's'}`
            : 'Sunday Weekly Evaluation Ready',
        body:
          proposal.moves.length > 0
            ? `${res.data.assessment} Review proposed schedule adjustments (no tasks moved silently).`
            : res.data.assessment,
        stats: { countLabel: `${weeklyStats.completionRatePct}% Rate` },
      });
      return record;
    } catch (err) {
      handleAIErrorState(err);
      return null;
    } finally {
      setAiInFlight(false);
    }
  };

  // Automatic Monthly (1st of month) & Weekly (Sunday) Evaluation Scheduler with Dedup Rule
  useEffect(() => {
    if (
      !authReady ||
      !hasCompletedOnboarding ||
      needsCloudProfileSetup ||
      aiInFlight ||
      aiQuotaReached ||
      (user && !cloudProfile)
    ) {
      return;
    }

    const now = new Date();
    const today = getLocalDateKey(now);
    if (autoEvalAttemptedKeyRef.current === today) {
      return;
    }

    // Dedup Priority: Monthly (1st of month) runs first and skips Weekly if on the same day
    if (now.getDate() === 1 && canRunMonthlyEvaluation(profile, now).allowed) {
      autoEvalAttemptedKeyRef.current = today;
      void executeMonthlyEvaluation('auto');
      return;
    }

    if (now.getDay() === 0 && canRunWeeklyEvaluation(profile, now).allowed) {
      autoEvalAttemptedKeyRef.current = today;
      void executeWeeklyEvaluation();
    }
  }, [
    authReady,
    hasCompletedOnboarding,
    needsCloudProfileSetup,
    aiInFlight,
    aiQuotaReached,
    user,
    cloudProfile,
    profile.lastEvaluationDate,
    profile.lastWeeklyEvalDate,
    profile.lastMonthlyEvalMonth,
  ]);

  const autoCoachAttemptedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady || !hasCompletedOnboarding || needsCloudProfileSetup || aiQuotaReached) return;
    if (user && !cloudProfile) return;
    if (coachInsights.length > 0 || coachLoading) return;
    const today = getLocalDateKey();
    if (autoCoachAttemptedKeyRef.current === today) return;
    try {
      if (localStorage.getItem('arise_coach_auto_checked_v1') === today) return;
    } catch {
      // ignore storage errors
    }

    const overdueCount = tasks.filter(
      (t) => !t.completed && !t.isRecoveryQuest && t.scheduledDate < today
    ).length;
    const activeHabits = habits.filter((h) => !h.paused);
    const threeDaysAgo = addDaysToDateKey(today, -3);
    const strugglingHabits = activeHabits.filter((h) => {
      const doneRecent = tasks.filter(
        (t) => t.habitId === h.id && t.completed && t.scheduledDate >= threeDaysAgo
      ).length;
      return doneRecent === 0;
    });

    const hasRealFriction =
      overdueCount >= 2 || (profile.tasksCompleted >= 3 && strugglingHabits.length >= 1);
    if (!hasRealFriction) return;

    autoCoachAttemptedKeyRef.current = today;
    try {
      localStorage.setItem('arise_coach_auto_checked_v1', today);
    } catch {
      // ignore
    }

    const historyEntries = Object.entries(profile.dailyHistory || {})
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14);
    let completed14 = 0;
    let total14 = 0;
    for (const [, entry] of historyEntries) {
      completed14 += entry.completed ?? 0;
      total14 += entry.total ?? 0;
    }
    const completionRate14d = total14 > 0 ? Math.round((completed14 / total14) * 100) : 100;
    const missedCount14d = Math.max(0, total14 - completed14);
    const sevenDaysAgo = addDaysToDateKey(today, -7);

    const habitPayload = habits.slice(0, 18).map((h) => {
      const done7 = tasks.filter(
        (t) => t.habitId === h.id && t.completed && t.scheduledDate >= sevenDaysAgo
      ).length;
      return {
        id: h.id,
        title: h.title,
        difficulty: h.difficulty,
        shiftPolicy: h.shiftPolicy,
        timeOfDay: h.timeOfDay,
        completed7d: done7,
        missed7d: h.paused ? 0 : Math.max(0, 7 - done7),
        paused: h.paused,
      };
    });

    const overdueTasks = tasks
      .filter((t) => !t.completed && !t.isRecoveryQuest && t.scheduledDate < today)
      .slice(0, 12)
      .map((t) => ({
        id: t.id,
        title: t.title,
        scheduledDate: t.scheduledDate,
        difficulty: t.difficulty,
      }));

    const upcomingCallDays: string[] = [];
    for (let i = 0; i < 14; i += 1) {
      const dk = addDaysToDateKey(today, i);
      const st = rota.entries[dk];
      if (st === 'call_24h' || st === 'night' || st === 'post_call') {
        const def = resolveShiftDef(rota.settings, st);
        upcomingCallDays.push(`${dk} (${def.label})`);
      }
    }

    void requestCoachInsights({
      todayKey: today,
      completionRate14d,
      streak: profile.currentStreak,
      missedCount14d,
      habits: habitPayload,
      overdueTasks,
      upcomingCallDays,
      uid: user?.uid,
    })
      .then((res) => {
        setCoachInsights(res.data.insights);
        setAiQuota((prev) => ({
          ...prev,
          quotaUsed: res.quotaUsed,
          quotaRemaining: res.quotaRemaining,
          dailyLimit: res.dailyLimit,
        }));
        try {
          localStorage.setItem(
            'arise_coach_insights_v1',
            JSON.stringify({ date: today, insights: res.data.insights })
          );
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // Silent background check — never disrupt Today on failure
      });
  }, [
    authReady,
    hasCompletedOnboarding,
    needsCloudProfileSetup,
    aiQuotaReached,
    user,
    cloudProfile,
    coachInsights.length,
    coachLoading,
    tasks,
    habits,
    profile.tasksCompleted,
    profile.currentStreak,
    profile.dailyHistory,
    rota,
  ]);

  const maxQuestWeekOffset = useMemo(() => {
    const todayDate = new Date(`${getLocalDateKey()}T00:00:00`);
    let maxDays = 0;
    for (const t of tasks) {
      if (t.completed) continue;
      const d = new Date(`${t.scheduledDate}T00:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const diff = Math.round((d.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diff > maxDays) maxDays = diff;
    }
    return Math.min(52, Math.floor(Math.max(0, maxDays) / 7));
  }, [tasks]);

  const activeQuestWeekOffset = Math.min(questWeekOffset, maxQuestWeekOffset);

  const dateTabs = useMemo(() => {
    const base = new Date();
    const list: Array<{
      key: string;
      dayShort: string;
      dayNum: string;
      monthShort: string;
      isToday: boolean;
    }> = [];
    for (let i = 0; i < 7; i++) {
      const dayDelta = activeQuestWeekOffset * 7 + i;
      const d = new Date(base);
      d.setDate(base.getDate() + dayDelta);
      list.push({
        key: getLocalDateKey(d),
        dayShort:
          dayDelta === 0
            ? 'Today'
            : d.toLocaleDateString(undefined, { weekday: 'short' }),
        dayNum: String(d.getDate()),
        monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
        isToday: dayDelta === 0,
      });
    }
    return list;
  }, [activeQuestWeekOffset]);

  if (sharedCardId) {
    return (
      <PublicHunterCardView
        cardId={sharedCardId}
        onExit={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('hunter');
          window.history.replaceState({}, '', url.toString());
          setSharedCardId(null);
        }}
      />
    );
  }

  const handleCreateProfile = async (payload: {
    displayName: string;
    avatarId: AvatarId;
    notificationPrefs: NotificationPrefs;
  }) => {
    if (user && needsCloudProfileSetup) {
      await ensureCloudUserInitialized(user.uid, payload.displayName, {
        avatarId: payload.avatarId,
        notificationPrefs: payload.notificationPrefs,
      });
      localStorage.setItem(ONBOARDING_DONE_KEY, 'true');
      hasCompletedOnboardingRef.current = true;
      setHasCompletedOnboarding(true);
      setNeedsCloudProfileSetup(false);
      startCloudSubscription(user.uid);
      notify({
        type: 'info',
        stamp: 'AWAKENED',
        title: user.isAnonymous ? 'Hunter Profile Created' : 'Cloud Hunter Profile Created',
        body: user.isAnonymous
          ? `Welcome, ${payload.displayName}. You started locally — Partner Link is ready anytime.`
          : `Welcome, ${payload.displayName}. Your profile is synced across devices.`,
      });
      return;
    }

    const nextSnapshot: LocalSnapshot = {
      ...localSnapshot,
      profile: {
        ...localSnapshot.profile,
        displayName: payload.displayName,
        avatarId: payload.avatarId,
        notificationPrefs: payload.notificationPrefs,
      },
    };
    commitLocalSnapshot(nextSnapshot);
    localStorage.setItem(ONBOARDING_DONE_KEY, 'true');
    hasCompletedOnboardingRef.current = true;
    setHasCompletedOnboarding(true);
    notify({
      type: 'info',
      stamp: 'AWAKENED',
      title: 'Hunter Profile Created',
      body: `Welcome, ${payload.displayName}. Your daily quests are ready.`,
    });
  };

  const handleLoginGateGoogleSignIn = async () => {
    setCloudSyncError(null);
    await signInWithGoogle();
  };

  const handleStartLocallyFromGate = async () => {
    setCloudSyncError(null);
    try {
      await signInLocally();
    } catch (err) {
      if (isProviderDisabledError(err)) {
        // Fallback smoothly to offline local onboarding if Anonymous isn't enabled in Firebase Console yet
        setOnboardingStep('welcome');
        return;
      }
      throw err;
    }
  };

  const handleStartLocallyInApp = async () => {
    setCloudSyncError(null);
    await signInLocally();
    showToast(
      'Local Session Ready',
      'Partner Link is now active on this device. Back up with Email or Google anytime.',
      'info'
    );
  };

  const handleSignInWithEmail = async (email: string, password: string) => {
    setCloudSyncError(null);
    await signInWithEmail(email, password);
  };

  const handleSignUpWithEmail = async (email: string, password: string) => {
    setCloudSyncError(null);
    await signUpWithEmail(email, password);
  };

  const handleLinkWithEmail = async (email: string, password: string) => {
    const result = await linkLocalAccountWithEmail(email, password);
    setUser(result.user);
    setIsAnonymousSession(Boolean(result.user.isAnonymous));
    setAuthUserEmail(result.user.email ?? email.trim());
    showToast(
      'Account Backed Up',
      'Your local progress and Partner Link are now synced to your email across devices.',
      'info'
    );
  };

  const handleLinkWithGoogle = async () => {
    const result = await linkLocalAccountWithGoogle();
    setUser(result.user);
    setIsAnonymousSession(Boolean(result.user.isAnonymous));
    setAuthUserEmail(result.user.email ?? null);
    showToast(
      'Account Backed Up',
      'Your local progress and Partner Link are now synced to your Google account.',
      'info'
    );
  };

  if (!authReady || Boolean(user && !cloudProfile && !needsCloudProfileSetup && !cloudSyncError)) {
    return (
      <div className="min-h-screen system-backdrop text-slate-100 flex items-center justify-center p-6">
        <div className="system-panel-active rounded-2xl px-6 py-5 text-sm font-mono text-sky-300 tracking-wide">
          Connecting to Arise System...
        </div>
      </div>
    );
  }

  if (user && needsCloudProfileSetup) {
    const onboardingAccountMode: 'local' | 'email' | 'google' = isAnonymousSession
      ? 'local'
      : user.providerData.some((p) => p.providerId === 'google.com')
        ? 'google'
        : 'email';
    return (
      <WelcomeOnboardingView
        initialName={user.displayName || ''}
        initialAvatarId={localSnapshot.profile.avatarId}
        initialPrefs={localSnapshot.profile.notificationPrefs}
        isGoogleAccount={onboardingAccountMode === 'google'}
        accountMode={onboardingAccountMode}
        userEmail={authUserEmail}
        onBack={async () => {
          await signOutUser();
          setOnboardingStep('login');
        }}
        onCreateProfile={handleCreateProfile}
      />
    );
  }

  if (!hasCompletedOnboarding && !user) {
    if (onboardingStep === 'login') {
      return (
        <LoginGateView
          externalError={cloudSyncError}
          onSignInWithGoogle={handleLoginGateGoogleSignIn}
          onSignInWithEmail={handleSignInWithEmail}
          onSignUpWithEmail={handleSignUpWithEmail}
          onStartLocally={handleStartLocallyFromGate}
        />
      );
    }

    return (
      <WelcomeOnboardingView
        initialName={
          localSnapshot.profile.displayName === 'Shadow Hunter'
            ? ''
            : localSnapshot.profile.displayName
        }
        initialAvatarId={localSnapshot.profile.avatarId}
        initialPrefs={localSnapshot.profile.notificationPrefs}
        isGoogleAccount={false}
        accountMode="local"
        onBack={() => setOnboardingStep('login')}
        onCreateProfile={handleCreateProfile}
      />
    );
  }

  const rankAdvancement = getRankAdvancementInfo(profile.totalXp);
  const rankTier = rankAdvancement.currentRank;
  const nextRank = rankAdvancement.nextRank;
  const levelInfo = getLevelProgress(profile.totalXp);
  const streakMultiplier = getStreakMultiplier(profile.currentStreak);
  const currentAvatar = getAvatarOption(profile.avatarId);

  const getTaskQuestType = (task: DailyTask): QuestType =>
    task.questType ?? (task.goalId === 'side_quest' ? 'side' : 'main');

  const todayKey = getLocalDateKey();
  const tasksForSelectedDate = tasks.filter((t) => t.scheduledDate === selectedDate);
  const pendingSelectedTasks = tasksForSelectedDate.filter((t) => !t.completed);
  const pendingMainQuests = pendingSelectedTasks.filter((t) => getTaskQuestType(t) === 'main');
  const pendingSideQuests = pendingSelectedTasks.filter((t) => getTaskQuestType(t) === 'side');
  const completedSelectedTasks = tasksForSelectedDate.filter((t) => t.completed);

  const todayAllTasks = tasks.filter((t) => t.scheduledDate === todayKey && !t.isRecoveryQuest);
  const todayPendingTasks = todayAllTasks.filter((t) => !t.completed);
  const todayCompletedCount = todayAllTasks.filter((t) => t.completed).length;

  const rankProgressPct = rankAdvancement.rankProgressPercent;

  const handleCompleteTask = async (task: DailyTask) => {
    if (task.completed || completingTaskIdsRef.current.has(task.id)) return;
    completingTaskIdsRef.current.add(task.id);
    try {

    const prevLevel = getLevelProgress(profile.totalXp).level;
    const prevRank = getRankFromXp(profile.totalXp).rank;
    const isPenaltyActive = Boolean(profile.penalty?.active);

    const { xp, rewardPoints } = calculateTaskReward(
      task.difficulty,
      profile.currentStreak,
      isPenaltyActive
    );

    const parentGoal = goals.find((g) => g.id === task.goalId);
    const goalCompletesNow = Boolean(
      parentGoal && parentGoal.completedSteps + 1 >= parentGoal.totalSteps
    );

    const remainingTodayAfter = tasks.filter(
      (t) =>
        t.scheduledDate === todayKey &&
        !t.isRecoveryQuest &&
        !t.completed &&
        t.id !== task.id
    ).length;

    let bonusXp = 0;
    let bonusPts = 0;
    let nextStreak = profile.currentStreak;
    let nextLastActive = profile.lastActiveDate;

    if (
      task.scheduledDate === todayKey &&
      !task.isRecoveryQuest &&
      remainingTodayAfter === 0 &&
      profile.lastActiveDate !== todayKey
    ) {
      nextStreak = profile.currentStreak + 1;
      nextLastActive = todayKey;
      bonusXp = 100;
      bonusPts = 30;
    } else if (profile.lastActiveDate !== todayKey && profile.currentStreak === 0) {
      nextStreak = 1;
      nextLastActive = todayKey;
    }

    let nextPenalty = profile.penalty;
    let penaltiesClearedDelta = 0;
    if (isPenaltyActive && profile.penalty && profile.penalty.mode !== 'dimension' && profile.penalty.mode !== 'choice') {
      const nextRec = profile.penalty.recoveryCompleted + 1;
      if (nextRec >= profile.penalty.recoveryTarget) {
        nextPenalty = null;
        penaltiesClearedDelta = 1;
        bonusXp += Math.round(profile.penalty.xpDeducted * 0.5);
      } else {
        nextPenalty = {
          ...profile.penalty,
          recoveryCompleted: nextRec,
        };
      }
    }

    const totalXpGain = xp + bonusXp;
    const totalPtsGain = rewardPoints + bonusPts;
    const newTotalXp = profile.totalXp + totalXpGain;

    // Auto-leveling attribute progression (flat 100 XP / level, rank-scaled payout)
    const primaryStat = getTaskPrimaryStat(task, goals);
    const statXpGain = getStatXpForDifficulty(task.difficulty);
    const attrResult = awardAttributeXp(
      profile.attributes ?? createInitialAttributes(),
      primaryStat,
      statXpGain
    );
    const nextRecentStatGains = appendRecentStatGain(profile.recentStatGains, {
      taskTitle: task.title,
      stat: primaryStat,
      xp: statXpGain,
      leveledUp: attrResult.leveledUp,
      newLevel: attrResult.newLevel,
    });

    const nextDailyHistory = recordDailyActivity(profile.dailyHistory, todayKey, {
      completedDelta: 1,
      totalHint: todayAllTasks.length,
      xpGainedDelta: totalXpGain,
      streakValue: nextStreak,
      rankCompleted: task.difficulty,
      categoryCompleted: getTaskCategoryLabel(task, goals),
    });

    const draftProfile: CloudHunterProfile = {
      ...profile,
      hunterId: getHunterDisplayId(profile.uid, profile.hunterId),
      totalXp: newTotalXp,
      rewardPoints: profile.rewardPoints + totalPtsGain,
      currentStreak: nextStreak,
      longestStreak: Math.max(profile.longestStreak, nextStreak),
      lastActiveDate: nextLastActive,
      tasksCompleted: profile.tasksCompleted + 1,
      goalsCompleted: profile.goalsCompleted + (goalCompletesNow ? 1 : 0),
      penaltiesCleared: profile.penaltiesCleared + penaltiesClearedDelta,
      penalty: nextPenalty,
      dailyHistory: nextDailyHistory,
      attributes: attrResult.nextAttributes,
      recentStatGains: nextRecentStatGains,
    };

    const nextBadges = evaluateUnlockedBadges(draftProfile, task.difficulty);
    draftProfile.unlockedBadgeIds = nextBadges;

    if (isCloudMode && user) {
      const completionResult = await completeCloudTask(
        user.uid,
        task,
        xp,
        rewardPoints,
        parentGoal,
        primaryStat,
        statXpGain
      );
      if (completionResult?.alreadyCompleted) {
        return;
      }
      await updateCloudProgression(user.uid, draftProfile);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        profile: draftProfile,
        tasks: prev.tasks.some((t) => t.id === task.id)
          ? prev.tasks.map((t) =>
              t.id === task.id
                ? {
                    ...t,
                    completed: true,
                    xpAwarded: xp,
                    rewardPointsAwarded: rewardPoints,
                    primaryStat,
                    statXpAwarded: statXpGain,
                  }
                : t
            )
          : [
              {
                ...task,
                completed: true,
                xpAwarded: xp,
                rewardPointsAwarded: rewardPoints,
                primaryStat,
                statXpAwarded: statXpGain,
              },
              ...prev.tasks,
            ],
        goals: prev.goals.map((g) =>
          g.id === task.goalId
            ? { ...g, completedSteps: Math.min(g.totalSteps, g.completedSteps + 1) }
            : g
        ),
      }));
    }

    const newLevel = getLevelProgress(newTotalXp).level;
    const newRank = getRankFromXp(newTotalXp).rank;
    const streakBonusPct = Math.round((getStreakMultiplier(profile.currentStreak) - 1) * 100);
    const statDef = ATTRIBUTE_DEFINITIONS[primaryStat];

    // 1. Quest Complete (queued first)
    notify({
      type: 'quest_complete',
      title: task.title,
      body:
        penaltiesClearedDelta > 0
          ? `Quest cleared & recovery completed (+${bonusXp} bonus XP). +${statXpGain} ${primaryStat} XP gained.`
          : `Quest objectives satisfied. +${statXpGain} ${primaryStat} XP applied automatically.`,
      stats: {
        xp: totalXpGain,
        points: totalPtsGain,
        countLabel: `+${statXpGain} ${primaryStat}`,
        ...(streakBonusPct > 0 ? { streakBonusPct } : {}),
      },
    });

    // 1b. Attribute Level-Up Pulse & Notification
    if (attrResult.leveledUp) {
      setPulsedStat(primaryStat);
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        setPulsedStat(null);
      }, 2400);

      notify({
        type: 'level_up',
        stamp: `${statDef.shortLabel} LEVEL UP`,
        title: `${statDef.label} Lv ${attrResult.newLevel}`,
        body: `${statDef.label} (${statDef.shortLabel}) rose from Lv ${attrResult.prevLevel} to Lv ${attrResult.newLevel} through consistent quest execution.`,
        stats: {
          fromLevel: attrResult.prevLevel,
          toLevel: attrResult.newLevel,
          countLabel: `+${statXpGain} ${statDef.shortLabel} XP`,
        },
      });
    }

    // 2. Level Up (queued second, requires tap)
    if (newLevel > prevLevel) {
      const msg = `Reached Level ${newLevel}. Your capacity and discipline continue to rise.`;
      notify({
        type: 'level_up',
        title: 'Level Up',
        body: msg,
        stats: {
          fromLevel: prevLevel,
          toLevel: newLevel,
          xp: totalXpGain,
        },
      });
      dispatchSystemNotification('Level Up', msg);
    }

    // 3. Rank Up (queued third, requires tap)
    if (newRank !== prevRank) {
      const rankTitle = getRankFromXp(newTotalXp).title;
      const msg = `Ascended to ${newRank}-Rank (${rankTitle})!`;
      notify({
        type: 'rank_up',
        title: `${newRank}-Rank Ascension`,
        body: msg,
        stats: { countLabel: `${newRank}-Rank` },
      });
      dispatchSystemNotification('Rank Ascension', msg);
    }

    // 4. Title & Badge unlocks (queued fourth)
    emitNewlyUnlockedRewards(profile, draftProfile, prevLevel, prevRank, newLevel, newRank);

    // 5. Streak milestones (3, 7, 10)
    if (
      nextStreak > profile.currentStreak &&
      (nextStreak === 3 || nextStreak === 7 || nextStreak === 10)
    ) {
      notify({
        type: 'info',
        stamp: 'STREAK MILESTONE',
        title: `${nextStreak}-Day Streak Reached`,
        body: `Consecutive daily completions reached ${nextStreak} days. XP streak bonus is now +${Math.min(50, nextStreak * 5)}%.`,
        stats: { streakBonusPct: Math.min(50, nextStreak * 5) },
      });
    }

    // 6. Goal Completed
    if (goalCompletesNow && parentGoal) {
      notify({
        type: 'quest_complete',
        stamp: 'GOAL COMPLETED',
        title: parentGoal.title,
        body: `All steps for "${parentGoal.title}" cleared. A new Shadow Soldier can now be viewed in your Shadow Army.`,
      });
    }
    } finally {
      completingTaskIdsRef.current.delete(task.id);
    }
  };

  const handleMarkTaskMissed = async (task: DailyTask) => {
    if (task.completed) return;
    if (task.scheduledDate === todayKey && !task.isRecoveryQuest) {
      incrementTodayMissedCount();
    }

    const nextDailyHistory = recordDailyActivity(profile.dailyHistory, todayKey, {
      missedDelta: 1,
      totalHint: todayAllTasks.length,
      rankMissed: task.difficulty,
      categoryMissed: getTaskCategoryLabel(task, goals),
    });

    if (profile.streakShields > 0) {
      const shieldedProfile: CloudHunterProfile = {
        ...profile,
        streakShields: profile.streakShields - 1,
        dailyHistory: nextDailyHistory,
      };
      if (isCloudMode && user) {
        await deleteCloudTask(user.uid, task.id);
        await updateCloudProgression(user.uid, shieldedProfile);
      } else {
        commitLocalSnapshot((prev) => ({
          ...prev,
          profile: shieldedProfile,
          tasks: prev.tasks.filter((t) => t.id !== task.id),
        }));
      }
      notify({
        type: 'info',
        stamp: 'SHIELD CONSUMED',
        title: 'Streak Shield Activated',
        body: `Absorbed missed quest "${task.title}" with 0 XP loss and preserved your streak.`,
      });
      return;
    }

    const loss = DIFFICULTY_TABLE[task.difficulty].penaltyXpLoss;
    const existingPenalty = profile.penalty;

    if (existingPenalty?.mode === 'dimension') {
      const nextRanks = [...(existingPenalty.missedRanks ?? []), task.difficulty].slice(-20);
      const nextPenalty: PenaltyState = {
        ...existingPenalty,
        missedTasksCount: existingPenalty.missedTasksCount + 1,
        missedRanks: nextRanks,
        pendingPenaltyXp: Math.min(1000, (existingPenalty.pendingPenaltyXp ?? 0) + loss),
      };
      const hadStreak = profile.currentStreak;
      const nextProfile: CloudHunterProfile = {
        ...profile,
        currentStreak: 0,
        penalty: nextPenalty,
        dailyHistory: nextDailyHistory,
      };
      latestProfileRef.current = nextProfile;
      if (isCloudMode && user) {
        await deleteCloudTask(user.uid, task.id);
        await updateCloudProgression(user.uid, nextProfile);
      } else {
        commitLocalSnapshot((prev) => ({
          ...prev,
          profile: nextProfile,
          tasks: prev.tasks.filter((t) => t.id !== task.id),
        }));
      }
      setPenaltyModalOpen(true);
      notify({
        type: 'quest_fail',
        title: task.title,
        body: 'Quest missed while Penalty Dimension is active. Clear 1 option before the 30-minute timer expires.',
        stats: { penaltyXp: loss },
      });
      if (hadStreak > 0) {
        notify({
          type: 'warning',
          stamp: 'STREAK BROKEN',
          title: 'Streak Broken',
          body: `Your ${hadStreak}-day streak has reset to 0.`,
        });
      }
      return;
    }

    const prevWarnings =
      existingPenalty?.mode === 'warning' || existingPenalty?.mode === 'choice'
        ? existingPenalty.missedTasksCount
        : 0;
    const prevPendingXp =
      existingPenalty?.mode === 'warning' || existingPenalty?.mode === 'choice'
        ? (existingPenalty.pendingPenaltyXp ?? 0)
        : 0;
    const prevRanks =
      (existingPenalty?.mode === 'warning' || existingPenalty?.mode === 'choice') &&
      Array.isArray(existingPenalty.missedRanks)
        ? existingPenalty.missedRanks
        : [];

    const totalMissed = prevWarnings + 1;
    const totalPendingXp = Math.min(1000, prevPendingXp + loss);
    const combinedRanks = [...prevRanks, task.difficulty].slice(-20);

    if (totalMissed >= 3) {
      const choicePenalty: PenaltyState = {
        active: true,
        mode: 'choice',
        triggeredDate: todayKey,
        missedTasksCount: totalMissed,
        missedRanks: combinedRanks,
        xpDeducted: 0,
        pendingPenaltyXp: totalPendingXp,
        recoveryTarget: 1,
        recoveryCompleted: 0,
        reason: `Missed ${totalMissed} pending quests. Choose XP deduction or enter the Penalty Dimension.`,
      };
      const hadStreak = profile.currentStreak;
      const nextProfile: CloudHunterProfile = {
        ...profile,
        currentStreak: 0,
        penalty: choicePenalty,
        dailyHistory: nextDailyHistory,
      };
      latestProfileRef.current = nextProfile;
      if (isCloudMode && user) {
        await deleteCloudTask(user.uid, task.id);
        await updateCloudProgression(user.uid, nextProfile);
      } else {
        commitLocalSnapshot((prev) => ({
          ...prev,
          profile: nextProfile,
          tasks: prev.tasks.filter((t) => t.id !== task.id),
        }));
      }
      const msg = `3 missed quests reached (${totalPendingXp} XP at stake). Choose XP deduction or enter the Penalty Dimension.`;
      notify({
        type: 'quest_fail',
        title: task.title,
        body: `Quest missed. Pending misses: ${totalMissed}/3.`,
        stats: { penaltyXp: loss },
      });
      if (hadStreak > 0) {
        notify({
          type: 'warning',
          stamp: 'STREAK BROKEN',
          title: 'Streak Broken',
          body: `Your ${hadStreak}-day streak has reset to 0.`,
        });
      }
      notifyPenaltyJudgment(totalMissed, totalPendingXp, nextProfile.totalXp);
      dispatchSystemNotification('Penalty Judgment Triggered', msg);
      return;
    }

    const warningPenalty: PenaltyState = {
      active: false,
      mode: 'warning',
      triggeredDate: todayKey,
      missedTasksCount: totalMissed,
      missedRanks: combinedRanks,
      xpDeducted: 0,
      pendingPenaltyXp: totalPendingXp,
      recoveryTarget: 1,
      recoveryCompleted: 0,
      reason: `${totalMissed}/3 missed quest warnings (${totalPendingXp} XP at stake).`,
    };
    const nextProfile: CloudHunterProfile = {
      ...profile,
      penalty: warningPenalty,
      dailyHistory: nextDailyHistory,
    };
    latestProfileRef.current = nextProfile;
    if (isCloudMode && user) {
      await deleteCloudTask(user.uid, task.id);
      await updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        profile: nextProfile,
        tasks: prev.tasks.filter((t) => t.id !== task.id),
      }));
    }
    notify({
      type: 'quest_fail',
      title: task.title,
      body: `Pending misses: ${totalMissed}/3. Missing 3 quests triggers Penalty Judgment (${totalPendingXp} XP at stake).`,
      stats: {
        penaltyXp: loss,
        countLabel: `Pending misses: ${totalMissed}/3`,
      },
    });
  };

  const handleChooseDeductXp = async () => {
    const curProfile = latestProfileRef.current;
    const stake = curProfile.penalty?.pendingPenaltyXp ?? 150;
    const deducted = Math.min(curProfile.totalXp, stake);
    const hadStreak = curProfile.currentStreak;
    const nextDailyHistory = recordDailyActivity(curProfile.dailyHistory, todayKey, {
      xpLostDelta: deducted,
    });
    const nextProfile: CloudHunterProfile = {
      ...curProfile,
      totalXp: Math.max(0, curProfile.totalXp - deducted),
      currentStreak: 0,
      penalty: null,
      dailyHistory: nextDailyHistory,
    };
    latestProfileRef.current = nextProfile;

    if (isCloudMode && user) {
      await updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
    }

    setPenaltyModalOpen(false);
    notify({
      type: 'quest_fail',
      stamp: 'PENALTY PAID',
      title: 'XP Penalty Deducted',
      body: `-${deducted} XP deducted from total XP. Warning counter reset to 0/3.`,
      stats: { penaltyXp: deducted },
    });
    if (hadStreak > 0) {
      notify({
        type: 'warning',
        stamp: 'STREAK BROKEN',
        title: 'Streak Broken',
        body: `Your ${hadStreak}-day streak has reset to 0.`,
      });
    }
  };

  const handleChoosePenaltyDimension = async () => {
    const curProfile = latestProfileRef.current;
    const current = curProfile.penalty;
    const expiresAt = Date.now() + PENALTY_DIMENSION_DURATION_MS;
    const nextDailyHistory = recordDailyActivity(curProfile.dailyHistory, todayKey, {
      penaltyDimensionsEnteredDelta: 1,
    });
    const nextPenalty: PenaltyState = {
      active: true,
      mode: 'dimension',
      triggeredDate: current?.triggeredDate ?? todayKey,
      missedTasksCount: current?.missedTasksCount ?? 3,
      missedRanks: current?.missedRanks ?? ['D', 'D', 'D'],
      xpDeducted: 0,
      pendingPenaltyXp: current?.pendingPenaltyXp ?? 0,
      recoveryTarget: 1,
      recoveryCompleted: 0,
      reason: 'Penalty Dimension entered. Complete 1 trial within 30 minutes to escape.',
      dimensionExpiresAt: expiresAt,
      dimensionSystemTask: null,
      dimensionPartnerTask: null,
    };
    const nextProfile: CloudHunterProfile = {
      ...curProfile,
      penalty: nextPenalty,
      dailyHistory: nextDailyHistory,
    };
    latestProfileRef.current = nextProfile;

    if (isCloudMode && user) {
      await updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
    }

    setPenaltyModalOpen(true);
    notify({
      type: 'warning',
      stamp: 'PENALTY DIMENSION',
      title: 'Entered Penalty Dimension',
      body: 'Shared 30-minute timer started. Complete 1 System, Fixed, or Partner task to keep your XP.',
      stats: { countLabel: '30:00 Timer' },
    });
  };

  handleChooseDeductXpRef.current = handleChooseDeductXp;
  handleChoosePenaltyDimensionRef.current = handleChoosePenaltyDimension;

  const handleAbandonDimension = async () => {
    const curProfile = latestProfileRef.current;
    const stake = curProfile.penalty?.pendingPenaltyXp ?? 150;
    const deducted = Math.min(curProfile.totalXp, stake);
    const hadStreak = curProfile.currentStreak;
    const nextDailyHistory = recordDailyActivity(curProfile.dailyHistory, todayKey, {
      xpLostDelta: deducted,
    });
    const nextProfile: CloudHunterProfile = {
      ...curProfile,
      totalXp: Math.max(0, curProfile.totalXp - deducted),
      currentStreak: 0,
      penalty: null,
      dailyHistory: nextDailyHistory,
    };
    latestProfileRef.current = nextProfile;

    if (isCloudMode && user) {
      await updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
    }

    setPenaltyModalOpen(false);
    notify({
      type: 'quest_fail',
      stamp: 'PENALTY FAILED',
      title: 'Penalty Trial Abandoned',
      body: `Penalty trial abandoned. -${deducted} XP deducted from total XP.`,
      stats: { penaltyXp: deducted },
    });
    if (hadStreak > 0) {
      notify({
        type: 'warning',
        stamp: 'STREAK BROKEN',
        title: 'Streak Broken',
        body: `Your ${hadStreak}-day streak has reset to 0.`,
      });
    }
  };

  const partnerUid =
    partnership && user ? (partnership.memberUids.find((id) => id !== user.uid) ?? null) : null;
  const partnerMember =
    partnership && partnerUid ? (partnership.members?.[partnerUid] ?? null) : null;
  const partnerName = partnerMember?.displayName ?? null;
  const isPaired = Boolean(partnership && partnerUid && partnerMember);
  const partnerInPenalty = Boolean(partnerMember?.inPenaltyDimension);
  const partnerCuratedPenaltyBank =
    (partnership && user ? partnership.penaltyBankFor?.[user.uid] : undefined) ?? [];
  const effectivePenaltyPartnerBank =
    isPaired && partnerCuratedPenaltyBank.length > 0
      ? partnerCuratedPenaltyBank
      : (profile.partnerTaskBank ?? []);
  const livePartnerPenaltyTask =
    partnership && user ? (partnership.livePenaltyTaskFor?.[user.uid] ?? null) : null;

  const awardPersonalXpForSharedAction = async (opts: {
    title: string;
    difficulty: TaskDifficulty;
    primaryStat?: AttributeKey;
    categoryLabel: string;
    toastStamp: string;
    toastTitle: string;
  }) => {
    const prevLevel = getLevelProgress(profile.totalXp).level;
    const prevRank = getRankFromXp(profile.totalXp).rank;
    const isPenaltyActive = Boolean(profile.penalty?.active);
    const { xp, rewardPoints } = calculateTaskReward(
      opts.difficulty,
      profile.currentStreak,
      isPenaltyActive
    );
    const nextStreak =
      profile.lastActiveDate !== todayKey && profile.currentStreak === 0
        ? 1
        : profile.currentStreak;
    const nextLastActive =
      profile.lastActiveDate !== todayKey && profile.currentStreak === 0
        ? todayKey
        : profile.lastActiveDate;

    const statKey = opts.primaryStat ?? inferPrimaryStat(opts.title, opts.categoryLabel, 'side');
    const statXpGain = getStatXpForDifficulty(opts.difficulty);
    const attrResult = awardAttributeXp(
      profile.attributes ?? createInitialAttributes(),
      statKey,
      statXpGain
    );
    const nextRecentStatGains = appendRecentStatGain(profile.recentStatGains, {
      taskTitle: opts.title,
      stat: statKey,
      xp: statXpGain,
      leveledUp: attrResult.leveledUp,
      newLevel: attrResult.newLevel,
    });
    const nextDailyHistory = recordDailyActivity(profile.dailyHistory, todayKey, {
      completedDelta: 1,
      totalHint: todayAllTasks.length + 1,
      xpGainedDelta: xp,
      streakValue: nextStreak,
      rankCompleted: opts.difficulty,
      categoryCompleted: opts.categoryLabel,
    });

    const draftProfile: CloudHunterProfile = {
      ...profile,
      hunterId: getHunterDisplayId(profile.uid, profile.hunterId),
      totalXp: profile.totalXp + xp,
      rewardPoints: profile.rewardPoints + rewardPoints,
      currentStreak: nextStreak,
      longestStreak: Math.max(profile.longestStreak, nextStreak),
      lastActiveDate: nextLastActive,
      tasksCompleted: profile.tasksCompleted + 1,
      dailyHistory: nextDailyHistory,
      attributes: attrResult.nextAttributes,
      recentStatGains: nextRecentStatGains,
    };
    draftProfile.unlockedBadgeIds = evaluateUnlockedBadges(draftProfile, opts.difficulty);
    latestProfileRef.current = draftProfile;

    if (isCloudMode && user) {
      await updateCloudProgression(user.uid, draftProfile);
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: draftProfile }));
    }

    const newLevel = getLevelProgress(draftProfile.totalXp).level;
    const newRank = getRankFromXp(draftProfile.totalXp).rank;
    notify({
      type: 'quest_complete',
      stamp: opts.toastStamp,
      title: opts.toastTitle,
      body: `"${opts.title}" · +${xp} XP · +${rewardPoints} pts · ${statKey} +${statXpGain}`,
      stats: { xp, points: rewardPoints },
    });
    emitNewlyUnlockedRewards(profile, draftProfile, prevLevel, prevRank, newLevel, newRank);
  };

  const handleGeneratePartnerInvite = async () => {
    if (!isCloudMode || !user) return;
    const invite = await generatePartnerInvite(user.uid, profile, activePartnerInvite?.code);
    setActivePartnerInvite(invite);
    notify({
      type: 'info',
      stamp: 'CODE READY',
      title: 'Single-Use Partner Code Ready',
      body: `Share ${invite.code} with your partner. Valid for 24 hours.`,
    });
  };

  const handleRevokePartnerInvite = async () => {
    if (!activePartnerInvite?.code) return;
    await revokePartnerInvite(activePartnerInvite.code);
    setActivePartnerInvite(null);
  };

  const handleClaimPartnerInvite = async (code: string) => {
    if (!isCloudMode || !user) return;
    await claimPartnerInvite(code, user.uid, profile, rota);
    notify({
      type: 'quest_complete',
      stamp: 'PARTNER LINKED',
      title: 'Partner Connected',
      body: 'Shared quests, goals, habits, rota, and Penalty trials are now live.',
    });
  };

  const handleEndPartnership = async () => {
    if (!partnership) return;
    await endPartnership(partnership.id);
    notify({
      type: 'info',
      stamp: 'UNPAIRED',
      title: 'Partner Link Ended',
      body: 'Your profile and calendar have returned to personal mode.',
    });
  };

  const handleAssignQuestToPartner = async (draft: {
    title: string;
    difficulty: TaskDifficulty;
    primaryStat: AttributeKey;
    scheduledDate: string;
  }) => {
    if (!partnership || !user || !partnerUid) return;
    await createSharedPartnerItem(partnership, user.uid, {
      kind: 'assigned_quest',
      assigneeUid: partnerUid,
      title: draft.title,
      difficulty: draft.difficulty,
      primaryStat: draft.primaryStat,
      scheduledDate: draft.scheduledDate,
    });
    notify({
      type: 'info',
      stamp: 'QUEST ASSIGNED',
      title: `Assigned to ${partnerName ?? 'Partner'}`,
      body: `"${draft.title}" was added to their Quests board for ${draft.scheduledDate}.`,
    });
  };

  const handleCompleteSharedQuest = async (item: SharedPartnerItem) => {
    if (!partnership || !user) return;
    if (item.memberProgress?.[user.uid]?.completed) return;
    await updateSharedItemMemberProgress(partnership.id, item.id, user.uid, {
      completed: true,
      completedAt: new Date().toISOString(),
    });
    await awardPersonalXpForSharedAction({
      title: item.title,
      difficulty: item.difficulty,
      primaryStat: item.primaryStat,
      categoryLabel: item.kind === 'assigned_quest' ? 'Partner Assigned' : 'Shared Quest',
      toastStamp: item.kind === 'assigned_quest' ? 'PARTNER QUEST' : 'SHARED QUEST',
      toastTitle: 'Quest Completed',
    });
  };

  const handleDeleteSharedPartnerItem = async (itemId: string) => {
    if (!partnership) return;
    await deleteSharedPartnerItem(partnership.id, itemId);
  };

  const handleCreateSharedGoal = async (draft: {
    title: string;
    category: Goal['category'];
    difficulty: TaskDifficulty;
    targetUnits: number;
    unitLabel: string;
  }) => {
    if (!partnership || !user) return;
    await createSharedPartnerItem(partnership, user.uid, {
      kind: 'shared_goal',
      title: draft.title,
      category: draft.category,
      difficulty: draft.difficulty,
      targetUnits: draft.targetUnits,
      unitLabel: draft.unitLabel,
    });
    notify({
      type: 'info',
      stamp: 'SHARED GOAL',
      title: 'Shared Goal Created',
      body: `"${draft.title}" is now synced with ${partnerName ?? 'Partner'}.`,
    });
  };

  const handleLogSharedGoalProgress = async (item: SharedPartnerItem, deltaUnits: number) => {
    if (!partnership || !user || deltaUnits <= 0) return;
    const prevProg = item.memberProgress?.[user.uid];
    const target = Math.max(1, item.targetUnits ?? 1);
    const prevUnits = prevProg?.completedUnits ?? 0;
    const nextUnits = Math.round((prevUnits + deltaUnits) * 100) / 100;
    const justCompleted = !prevProg?.completed && nextUnits >= target;
    await updateSharedItemMemberProgress(partnership.id, item.id, user.uid, {
      completed: Boolean(prevProg?.completed || nextUnits >= target),
      completedUnits: nextUnits,
      ...(justCompleted ? { completedAt: new Date().toISOString() } : {}),
    });
    if (justCompleted) {
      await awardPersonalXpForSharedAction({
        title: item.title,
        difficulty: item.difficulty,
        primaryStat: item.primaryStat,
        categoryLabel: item.category ?? 'Shared Goal',
        toastStamp: 'SHARED GOAL',
        toastTitle: 'Shared Goal Target Reached!',
      });
    } else {
      notify({
        type: 'info',
        stamp: 'PROGRESS LOGGED',
        title: item.title,
        body: `Logged +${deltaUnits} ${item.unitLabel ?? 'units'} (${nextUnits}/${target}).`,
      });
    }
  };

  const handleCreateSharedHabit = async (draft: {
    title: string;
    difficulty: TaskDifficulty;
    primaryStat?: AttributeKey;
    scheduleMode: HabitScheduleMode;
    customDays: number[];
    timeOfDay: HabitTimeOfDay;
  }) => {
    if (!partnership || !user) return;
    await createSharedPartnerItem(partnership, user.uid, {
      kind: 'shared_habit',
      title: draft.title,
      difficulty: draft.difficulty,
      primaryStat: draft.primaryStat,
      scheduleMode: draft.scheduleMode,
      customDays: draft.customDays,
      timeOfDay: draft.timeOfDay,
    });
    notify({
      type: 'info',
      stamp: 'SHARED HABIT',
      title: 'Shared Habit Created',
      body: `"${draft.title}" now appears on both your and ${partnerName ?? 'Partner'}'s Habits boards.`,
    });
  };

  const handleCompleteSharedHabitToday = async (item: SharedPartnerItem) => {
    if (!partnership || !user) return;
    const prevDates = item.memberProgress?.[user.uid]?.completedDates ?? [];
    if (prevDates.includes(todayKey)) return;
    await updateSharedItemMemberProgress(partnership.id, item.id, user.uid, {
      completed: true,
      completedAt: new Date().toISOString(),
      completedDates: [...prevDates, todayKey],
    });
    await awardPersonalXpForSharedAction({
      title: item.title,
      difficulty: item.difficulty,
      primaryStat: item.primaryStat,
      categoryLabel: 'Shared Habit',
      toastStamp: 'SHARED HABIT',
      toastTitle: 'Habit Checked In',
    });
  };

  const handleSavePartnerPenaltyBank = async (tasksList: string[]) => {
    if (!partnership || !partnerUid) return;
    await updatePartnerCuratedPenaltyBank(partnership.id, partnerUid, tasksList);
  };

  const handleSendLivePartnerPenaltyTask = async (taskText: string) => {
    if (!partnership || !user || !partnerUid) return;
    await sendPartnerLivePenaltyTask(partnership.id, partnerUid, user.uid, taskText);
    notify({
      type: 'info',
      stamp: 'LIVE TRIAL SENT',
      title: `Sent to ${partnerName ?? 'Partner'}`,
      body: `"${taskText}" is now live inside their Penalty Dimension modal.`,
    });
  };

  const handleClearLivePartnerPenaltyTask = async () => {
    if (!partnership || !partnerUid) return;
    await clearPartnerLivePenaltyTask(partnership.id, partnerUid);
  };

  const handleDrawPartnerTask = async (): Promise<string | null> => {
    const bank = sanitizePartnerTaskBank(effectivePenaltyPartnerBank);
    if (bank.length === 0 || !profile.penalty || profile.penalty.mode !== 'dimension') {
      return null;
    }
    if (profile.penalty.dimensionPartnerTask) {
      return profile.penalty.dimensionPartnerTask;
    }
    const picked = bank[Math.floor(Math.random() * bank.length)];
    const nextProfile: CloudHunterProfile = {
      ...profile,
      penalty: {
        ...profile.penalty,
        dimensionPartnerTask: picked,
      },
    };
    latestProfileRef.current = nextProfile;
    if (isCloudMode && user) {
      await updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
    }
    return picked;
  };

  const handleCompleteDimensionTask = async (taskTitle: string) => {
    const prevLevel = getLevelProgress(profile.totalXp).level;
    const prevRank = getRankFromXp(profile.totalXp).rank;
    const draftProfile: CloudHunterProfile = {
      ...profile,
      penaltiesCleared: profile.penaltiesCleared + 1,
      penalty: null,
    };
    draftProfile.unlockedBadgeIds = evaluateUnlockedBadges(draftProfile);
    latestProfileRef.current = draftProfile;

    if (isCloudMode && user) {
      await updateCloudProgression(user.uid, draftProfile);
      if (partnership && livePartnerPenaltyTask) {
        void clearPartnerLivePenaltyTask(partnership.id, user.uid);
      }
    } else {
      commitLocalSnapshot((prev) => ({ ...prev, profile: draftProfile }));
    }

    setPenaltyModalOpen(false);
    const msg = `Completed "${taskTitle}" and escaped the Penalty Dimension with 0 XP lost.`;
    notify({
      type: 'quest_complete',
      stamp: 'PENALTY CLEARED',
      title: 'Penalty Dimension Cleared',
      body: msg,
    });
    emitNewlyUnlockedRewards(profile, draftProfile, prevLevel, prevRank, prevLevel, prevRank);
    dispatchSystemNotification('Penalty Dimension Cleared', msg);
  };

  const handleSaveGoal = async (
    goalData: {
      title: string;
      category: Goal['category'];
      targetDays: number;
      unitLabel?: string;
      targetUnits?: number;
      completedUnits?: number;
    },
    steps: Array<{
      title: string;
      difficulty: TaskDifficulty;
      dayOffset: number;
      estimatedMinutes?: number;
      timeSlotLabel?: string;
      placementReason?: string;
    }>
  ) => {
    if (isCloudMode && user) {
      await createCloudGoalWithTasks(user.uid, goalData, steps);
    } else {
      const goalId = makeId('goal');
      const newGoal: Goal = {
        id: goalId,
        title: goalData.title,
        category: goalData.category,
        targetDays: goalData.targetDays,
        completedSteps: 0,
        totalSteps: steps.length,
        ...(goalData.unitLabel ? { unitLabel: goalData.unitLabel } : {}),
        ...(typeof goalData.targetUnits === 'number' && goalData.targetUnits > 0
          ? {
              targetUnits: goalData.targetUnits,
              completedUnits: Math.min(goalData.targetUnits, Math.max(0, goalData.completedUnits ?? 0)),
            }
          : {}),
        createdAt: new Date().toISOString(),
      };
      const baseDate = new Date();
      const newTasks: DailyTask[] = steps.map((s) => {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() + s.dayOffset);
        return {
          id: makeId('task'),
          goalId,
          questType: 'main',
          title: s.title,
          difficulty: s.difficulty,
          scheduledDate: getLocalDateKey(d),
          completed: false,
          isRecoveryQuest: false,
          primaryStat: inferPrimaryStat(s.title, goalData.category, 'main'),
          ...(typeof s.estimatedMinutes === 'number' && s.estimatedMinutes > 0
            ? { estimatedMinutes: Math.round(s.estimatedMinutes) }
            : {}),
          ...(s.timeSlotLabel ? { timeSlotLabel: s.timeSlotLabel } : {}),
          ...(s.placementReason ? { placementReason: s.placementReason } : {}),
        };
      });
      commitLocalSnapshot((prev) => ({
        ...prev,
        goals: [newGoal, ...prev.goals],
        tasks: [...newTasks, ...prev.tasks],
      }));
    }
    setTodaySubTab('quests');
    setActiveTab('today');
    setQuestWeekOffset(0);
    setSelectedDate(todayKey);
    notify({
      type: 'info',
      stamp: 'GOAL CREATED',
      title: 'Goal Created',
      body: `"${goalData.title}" activated with ${steps.length} daily quests.`,
      stats: { countLabel: `${steps.length} Quests` },
    });
    const bossStep = steps.find((s) => s.difficulty === 'S');
    if (bossStep) {
      notify({
        type: 'title_badge',
        stamp: 'BOSS QUEST',
        title: 'Boss Quest Unlocked',
        body: `S-Rank milestone "${bossStep.title.replace(/^\[BOSS\]\s*/i, '')}" scheduled for ${goalData.title}.`,
        stats: { countLabel: 'S-Rank Boss' },
      });
    }
  };

  const handleQuickAddTask = async (e: React.FormEvent, explicitDateKey?: string) => {
    e.preventDefault();
    const cleanTitle = quickTaskTitle.trim();
    if (!cleanTitle) return;
    const targetDateKey = explicitDateKey || selectedDate;

    if (isPaired && quickQuestScope === 'shared' && partnership && user) {
      const resolvedStat =
        quickTaskStat === 'AUTO'
          ? inferPrimaryStat(cleanTitle, 'Shared Quest', 'side')
          : quickTaskStat;
      await createSharedPartnerItem(partnership, user.uid, {
        kind: 'shared_quest',
        title: cleanTitle,
        difficulty: quickTaskDifficulty,
        primaryStat: resolvedStat,
        scheduledDate: targetDateKey,
      });
      setQuickTaskTitle('');
      setQuickTaskStat('AUTO');
      notify({
        type: 'info',
        stamp: 'SHARED QUEST',
        title: 'Shared Quest Added',
        body: `"${cleanTitle}" is now live for you and ${partnerName ?? 'Partner'}.`,
      });
      return;
    }

    if (quickQuestType === 'side') {
      const resolvedStat =
        quickTaskStat === 'AUTO'
          ? inferPrimaryStat(cleanTitle, 'Side Quest', 'side')
          : quickTaskStat;
      if (isCloudMode && user) {
        await createCloudTask(user.uid, {
          goalId: 'side_quest',
          questType: 'side',
          title: cleanTitle,
          difficulty: quickTaskDifficulty,
          scheduledDate: targetDateKey,
          isRecoveryQuest: false,
          primaryStat: resolvedStat,
        });
      } else {
        const newTask: DailyTask = {
          id: makeId('task'),
          goalId: 'side_quest',
          questType: 'side',
          title: cleanTitle,
          difficulty: quickTaskDifficulty,
          scheduledDate: targetDateKey,
          completed: false,
          isRecoveryQuest: false,
          primaryStat: resolvedStat,
        };
        commitLocalSnapshot((prev) => ({
          ...prev,
          tasks: [newTask, ...prev.tasks],
        }));
      }
      setQuickTaskTitle('');
      setQuickTaskStat('AUTO');
      return;
    }

    const targetGoalId = quickTaskGoalId || goals[0]?.id;
    if (!targetGoalId) {
      await handleSaveGoal(
        { title: 'Daily Habits', category: 'Skill', targetDays: 30 },
        [{ title: cleanTitle, difficulty: quickTaskDifficulty, dayOffset: 0 }]
      );
      setQuickTaskTitle('');
      setQuickTaskStat('AUTO');
      return;
    }

    const targetGoalCategory = goals.find((g) => g.id === targetGoalId)?.category;
    const resolvedStat =
      quickTaskStat === 'AUTO'
        ? inferPrimaryStat(cleanTitle, targetGoalCategory, 'main')
        : quickTaskStat;

    if (isCloudMode && user) {
      await createCloudTask(user.uid, {
        goalId: targetGoalId,
        questType: 'main',
        title: cleanTitle,
        difficulty: quickTaskDifficulty,
        scheduledDate: targetDateKey,
        isRecoveryQuest: false,
        primaryStat: resolvedStat,
      });
    } else {
      const newTask: DailyTask = {
        id: makeId('task'),
        goalId: targetGoalId,
        questType: 'main',
        title: cleanTitle,
        difficulty: quickTaskDifficulty,
        scheduledDate: targetDateKey,
        completed: false,
        isRecoveryQuest: false,
        primaryStat: resolvedStat,
      };
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        goals: prev.goals.map((g) =>
          g.id === targetGoalId ? { ...g, totalSteps: g.totalSteps + 1 } : g
        ),
      }));
    }
    setQuickTaskTitle('');
    setQuickTaskStat('AUTO');
  };

  const handleDeleteTask = async (taskId: string) => {
    if (isCloudMode && user) {
      await deleteCloudTask(user.uid, taskId);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
    }
  };

  const handleShiftTask = async (task: DailyTask, targetDateKey: string) => {
    if (task.completed || task.scheduledDate === targetDateKey) return;
    if (isCloudMode && user) {
      await updateCloudTaskDetails(user.uid, task.id, { scheduledDate: targetDateKey });
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === task.id ? { ...t, scheduledDate: targetDateKey } : t
        ),
      }));
    }
    notify({
      type: 'info',
      stamp: 'SHIFTED',
      title: `Moved to ${formatShortDateLabel(targetDateKey, todayKey)}`,
      body: `"${task.title}" has been rescheduled without a missed-quest penalty.`,
    });
  };

  const handleShiftTasksBulk = async (
    updates: Array<{ taskId: string; scheduledDate: string }>
  ) => {
    const validUpdates = updates.filter((u) => {
      const existing = tasks.find((t) => t.id === u.taskId);
      return existing && !existing.completed && existing.scheduledDate !== u.scheduledDate;
    });
    if (validUpdates.length === 0) return;

    if (isCloudMode && user) {
      await rescheduleCloudTasks(user.uid, validUpdates);
    } else {
      const map = new Map(validUpdates.map((u) => [u.taskId, u.scheduledDate]));
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          map.has(t.id) ? { ...t, scheduledDate: map.get(t.id)! } : t
        ),
      }));
    }
    notify({
      type: 'info',
      stamp: 'RESCHEDULED',
      title: `Shifted ${validUpdates.length} Task${validUpdates.length === 1 ? '' : 's'}`,
      body: 'Missed long-term goal tasks were spread across this week.',
    });
  };

  const handleRestructureGoalNow = async (goalId: string) => {
    const proposal = buildRotaRebalanceProposal({
      goals,
      tasks,
      todayKey,
      rota,
      targetGoalId: goalId,
      triggerReason: 'Missed or shift-conflicting goal tasks detected — review proposed rebalance.',
    });
    if (proposal.moves.length === 0 && proposal.overflow.length === 0) {
      notify({
        type: 'info',
        stamp: 'ROTA CHECK',
        title: 'No Unpinned Changes Needed',
        body: 'All unpinned unfinished quests fit your current shift calendar.',
      });
      return;
    }
    setRebalanceProposal(proposal);
  };

  const handleSaveRota = async (
    nextRota: ShiftRotaState,
    changedMonthKeys: string[],
    settingsChanged: boolean
  ) => {
    setRota(nextRota);
    try {
      localStorage.setItem(LOCAL_ROTA_STORAGE_KEY, JSON.stringify(nextRota));
    } catch {
      // Ignore storage quota issues
    }

    if (isCloudMode && user) {
      if (settingsChanged) {
        await saveCloudRotaSettings(user.uid, nextRota.settings);
      }
      for (const mk of changedMonthKeys) {
        const monthEntries: Record<string, PaintedShiftType> = {};
        for (const [dk, val] of Object.entries(nextRota.entries)) {
          if (dk.startsWith(`${mk}-`)) {
            monthEntries[dk] = val;
          }
        }
        await saveCloudRotaMonth(user.uid, mk, monthEntries);
      }
      if (partnership) {
        void syncOwnRotaSnapshot(partnership.id, user.uid, nextRota);
      }
    }

    const proposal = buildRotaRebalanceProposal({
      goals,
      tasks,
      todayKey,
      rota: nextRota,
      triggerReason: 'Shift calendar updated — review affected unfinished unpinned quests.',
    });
    if (proposal.moves.length > 0 || proposal.overflow.length > 0) {
      setRebalanceProposal(proposal);
    } else {
      notify({
        type: 'info',
        stamp: 'ROTA SAVED',
        title: 'Shift Calendar Saved',
        body: 'No unfinished unpinned quests conflict with your updated shifts.',
      });
    }
  };

  const handleApplyRebalanceProposal = async (proposal: RebalanceProposalSummary) => {
    if (proposal.moves.length === 0) return;
    const pinnedSet = new Set(tasks.filter((t) => t.pinned).map((t) => t.id));
    const completedSet = new Set(tasks.filter((t) => t.completed).map((t) => t.id));
    const safeMoves = proposal.moves.filter(
      (m) => !pinnedSet.has(m.taskId) && !completedSet.has(m.taskId)
    );
    if (safeMoves.length === 0) return;

    if (isCloudMode && user) {
      await rescheduleCloudTasksWithSlots(
        user.uid,
        safeMoves.map((m) => ({
          taskId: m.taskId,
          scheduledDate: m.newDate,
          timeSlotLabel: m.newTimeSlotLabel,
          placementReason: m.reason,
          estimatedMinutes: m.estimatedMinutes,
        }))
      );
    } else {
      const moveMap = new Map(safeMoves.map((m) => [m.taskId, m]));
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          const mv = moveMap.get(t.id);
          if (!mv || t.completed || t.pinned) return t;
          return {
            ...t,
            scheduledDate: mv.newDate,
            ...(mv.newTimeSlotLabel ? { timeSlotLabel: mv.newTimeSlotLabel } : {}),
            placementReason: mv.reason,
            estimatedMinutes: mv.estimatedMinutes,
          };
        }),
      }));
    }

    notify({
      type: 'info',
      stamp: 'SCHEDULE UPDATED',
      title: `Applied ${safeMoves.length} Change${safeMoves.length === 1 ? '' : 's'}`,
      body: `Preserved ${proposal.preservedPinnedCount} pinned and ${proposal.preservedCompletedCount} completed quest(s).`,
    });
  };

  const handleTogglePinTask = async (task: DailyTask) => {
    if (task.completed) return;
    const nextPinned = !task.pinned;
    if (isCloudMode && user) {
      await updateCloudTaskDetails(user.uid, task.id, { pinned: nextPinned });
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, pinned: nextPinned } : t)),
      }));
    }
    notify({
      type: 'info',
      stamp: nextPinned ? 'PINNED' : 'UNPINNED',
      title: nextPinned ? 'Quest Pinned' : 'Quest Unpinned',
      body: nextPinned
        ? `"${task.title}" will be protected from automatic rebalance proposals.`
        : `"${task.title}" can now be proposed for rescheduling when shifts change.`,
    });
  };

  const handleSplitTask = async (
    task: DailyTask,
    sessions: SplitTaskSessionDraft[]
  ) => {
    if (task.completed || sessions.length < 2) return;
    const [firstSession, ...extraSessions] = sessions;
    const parentGoal = goals.find((g) => g.id === task.goalId);

    if (isCloudMode && user) {
      await splitCloudTask(user.uid, task, firstSession, extraSessions, parentGoal);
    } else {
      const qType: QuestType =
        task.questType ?? (task.goalId === 'side_quest' ? 'side' : 'main');
      const resolvedStat = getTaskPrimaryStat(task, goals);
      const newTaskItems: DailyTask[] = extraSessions.map((session) => ({
        id: makeId('task'),
        goalId: task.goalId,
        questType: qType,
        title: session.title.trim().slice(0, 160),
        difficulty: session.difficulty,
        scheduledDate: session.scheduledDate,
        completed: false,
        isRecoveryQuest: Boolean(task.isRecoveryQuest),
        xpAwarded: 0,
        rewardPointsAwarded: 0,
        primaryStat: resolvedStat,
        statXpAwarded: 0,
      }));
      commitLocalSnapshot((prev) => ({
        ...prev,
        goals: parentGoal
          ? prev.goals.map((g) =>
              g.id === parentGoal.id
                ? { ...g, totalSteps: Math.min(1000, g.totalSteps + extraSessions.length) }
                : g
            )
          : prev.goals,
        tasks: [
          ...prev.tasks.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  title: firstSession.title.trim().slice(0, 160),
                  difficulty: firstSession.difficulty,
                  scheduledDate: firstSession.scheduledDate,
                }
              : t
          ),
          ...newTaskItems,
        ],
      }));
    }

    notify({
      type: 'info',
      stamp: 'QUEST SPLIT',
      title: `Split into ${sessions.length} Sessions`,
      body: `"${firstSession.title}" and ${extraSessions.length} more session${extraSessions.length === 1 ? '' : 's'} scheduled.`,
    });
  };

  const handleExtendTask = async (
    task: DailyTask,
    patch: { title: string; difficulty: TaskDifficulty }
  ) => {
    if (task.completed) return;
    if (isCloudMode && user) {
      await updateCloudTaskDetails(user.uid, task.id, {
        title: patch.title,
        difficulty: patch.difficulty,
      });
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === task.id
            ? {
                ...t,
                title: patch.title.trim().slice(0, 160),
                difficulty: patch.difficulty,
              }
            : t
        ),
      }));
    }
    notify({
      type: 'info',
      stamp: 'TIME UPDATED',
      title: `Updated to ${patch.difficulty}-Rank`,
      body: `Allocated ${DIFFICULTY_TABLE[patch.difficulty].estimatedMinutes} for "${patch.title}".`,
    });
  };

  const handleDeleteGoal = async (goalId: string) => {
    if (isCloudMode && user) {
      await deleteCloudGoalAndTasks(user.uid, goalId, tasks);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== goalId),
        tasks: prev.tasks.filter((t) => t.goalId !== goalId),
      }));
    }
  };

  const handleUpdateGoalUnits = async (
    goalId: string,
    patch: { unitLabel?: string; targetUnits: number; completedUnits: number }
  ) => {
    const safeTarget = Math.min(100000, Math.max(1, patch.targetUnits));
    const safeDone = Math.min(safeTarget, Math.max(0, patch.completedUnits));
    if (isCloudMode && user) {
      await updateCloudGoalUnits(user.uid, goalId, {
        ...patch,
        targetUnits: safeTarget,
        completedUnits: safeDone,
      });
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                ...(patch.unitLabel ? { unitLabel: patch.unitLabel } : {}),
                targetUnits: safeTarget,
                completedUnits: safeDone,
              }
            : g
        ),
      }));
    }
  };

  const handleToggleGoalPaused = async (goal: Goal) => {
    const nextPaused = !goal.paused;
    if (isCloudMode && user) {
      await toggleCloudGoalPaused(user.uid, goal.id, nextPaused, todayKey);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goal.id
            ? { ...g, paused: nextPaused, pausedAt: nextPaused ? todayKey : undefined }
            : g
        ),
      }));
    }
    notify({
      type: 'info',
      stamp: nextPaused ? 'GOAL PAUSED' : 'GOAL RESUMED',
      title: nextPaused ? `Paused "${goal.title}"` : `Resumed "${goal.title}"`,
      body: nextPaused
        ? 'Completed history is preserved. Missed-quest warnings and rebalancing are paused for this goal.'
        : 'Goal is active again and included in shift-aware planning.',
    });
  };

  const handleSaveHabit = async (habit: RecurringHabit) => {
    const modeKey = isCloudMode && user ? `cloud:${user.uid}` : 'local';
    // Clear guard for selectedDate so newly added/unpaused habits materialize immediately
    materializedHabitKeysRef.current.delete(`${modeKey}:${selectedDate}:${habit.id}`);
    materializedHabitKeysRef.current.delete(`${modeKey}:${todayKey}:${habit.id}`);

    const nextHabits = habits.some((h) => h.id === habit.id)
      ? habits.map((h) => (h.id === habit.id ? habit : h))
      : [habit, ...habits];

    setHabits(nextHabits);
    try {
      localStorage.setItem(LOCAL_HABITS_STORAGE_KEY, JSON.stringify(nextHabits));
    } catch {
      // Ignore storage quota issues
    }

    if (isCloudMode && user) {
      await saveCloudHabit(user.uid, habit);
    }
  };

  const handleDeleteHabit = async (habitId: string) => {
    const nextHabits = habits.filter((h) => h.id !== habitId);
    setHabits(nextHabits);
    try {
      localStorage.setItem(LOCAL_HABITS_STORAGE_KEY, JSON.stringify(nextHabits));
    } catch {
      // Ignore storage quota issues
    }
    if (isCloudMode && user) {
      await deleteCloudHabit(user.uid, habitId);
    }
  };

  const handleCompleteHabitToday = async (habit: RecurringHabit) => {
    const deterministicId = buildHabitTaskId(habit.id, todayKey);
    const existing = tasks.find(
      (t) => t.id === deterministicId || (t.habitId === habit.id && t.scheduledDate === todayKey)
    );
    if (existing) {
      if (existing.completed) return;
      await handleCompleteTask(existing);
      return;
    }

    const materialized = buildMaterializedHabitTask(habit, todayKey, rota, goals);
    if (!materialized) return;

    if (isCloudMode && user) {
      const status = await ensureCloudHabitTask(user.uid, materialized);
      if (status === 'exists_completed') return;
    }
    await handleCompleteTask(materialized);
  };

  const handleClaimWeeklyBossReward = async () => {
    const state = computeWeeklyBossState(profile, tasks, todayKey);
    if (!state.defeated || state.claimed) return;

    const prevLevel = getLevelProgress(profile.totalXp).level;
    const prevRank = getRankFromXp(profile.totalXp).rank;
    const newTotalXp = profile.totalXp + state.rewardXp;
    const nextClaimed = Array.from(
      new Set([...(profile.claimedBossWeeks ?? []), state.weekKey])
    ).slice(-20);

    const nextProfile: CloudHunterProfile = {
      ...profile,
      totalXp: newTotalXp,
      rewardPoints: profile.rewardPoints + state.rewardPoints,
      claimedBossWeeks: nextClaimed,
    };
    nextProfile.unlockedBadgeIds = evaluateUnlockedBadges(nextProfile);

    if (isCloudMode && user) {
      await updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        profile: nextProfile,
      }));
    }

    const newLevel = getLevelProgress(newTotalXp).level;
    const newRank = getRankFromXp(newTotalXp).rank;

    notify({
      type: 'quest_complete',
      stamp: 'WEEKLY RAID CLEARED',
      title: `${state.boss.name} Defeated`,
      body: `Raid chest claimed! +${state.rewardXp} XP and +${state.rewardPoints} pts awarded.`,
      stats: {
        xp: state.rewardXp,
        points: state.rewardPoints,
      },
    });

    if (newLevel > prevLevel) {
      notify({
        type: 'level_up',
        title: `Level ${newLevel} Reached`,
        body: `Weekly raid victory pushed you to Level ${newLevel}.`,
      });
    }
    if (newRank !== prevRank) {
      notify({
        type: 'rank_up',
        title: `Promoted to ${newRank}-Rank`,
        body: `Your raid conquest unlocked ${newRank}-Rank Hunter status.`,
      });
    }
  };

  const handleRedeemReward = async (reward: RewardItem) => {
    if (profile.rewardPoints < reward.cost) {
      notify({
        type: 'warning',
        stamp: 'INSUFFICIENT POINTS',
        title: 'Not Enough Reward Points',
        body: `Need ${reward.cost - profile.rewardPoints} more Reward Points to redeem "${reward.title}".`,
        stats: { countLabel: `${profile.rewardPoints}/${reward.cost} pts` },
      });
      return;
    }
    const isShield = reward.category === 'System Buff';

    const nextProfile: CloudHunterProfile = {
      ...profile,
      rewardPoints: profile.rewardPoints - reward.cost,
      streakShields: isShield ? profile.streakShields + 1 : profile.streakShields,
    };

    if (isCloudMode && user) {
      await redeemCloudReward(user.uid, reward);
      await updateCloudProgression(user.uid, nextProfile);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        profile: nextProfile,
        rewards: prev.rewards.map((r) =>
          r.id === reward.id ? { ...r, redeemedCount: r.redeemedCount + 1 } : r
        ),
      }));
    }

    notify({
      type: 'info',
      stamp: 'REWARD REDEEMED',
      title: 'Reward Redeemed',
      body: isShield
        ? `Redeemed "${reward.title}" for ${reward.cost} pts. Streak Shields held: ${nextProfile.streakShields}.`
        : `Redeemed "${reward.title}" for ${reward.cost} pts. Enjoy your earned leisure.`,
      stats: { countLabel: `-${reward.cost} pts` },
    });
  };

  const handleCreateReward = async (reward: Omit<RewardItem, 'id' | 'redeemedCount'>) => {
    if (isCloudMode && user) {
      await createCloudReward(user.uid, reward);
    } else {
      const newReward: RewardItem = {
        ...reward,
        id: makeId('reward'),
        redeemedCount: 0,
      };
      commitLocalSnapshot((prev) => ({
        ...prev,
        rewards: [newReward, ...prev.rewards],
      }));
    }
  };

  const handleDeleteReward = async (rewardId: string) => {
    if (isCloudMode && user) {
      await deleteCloudReward(user.uid, rewardId);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        rewards: prev.rewards.filter((r) => r.id !== rewardId),
      }));
    }
  };

  const handleUpdateSettings = async (settings: {
    displayName: string;
    equippedTitle: string;
    avatarId: AvatarId;
    notificationPrefs: NotificationPrefs;
  }) => {
    if (isCloudMode && user) {
      try {
        await updateCloudProfileSettings(user.uid, settings);
      } catch (err) {
        showToast(
          'Cloud Save Failed',
          err instanceof Error ? err.message : 'Unable to save profile updates to cloud.',
          'penalty'
        );
        throw err;
      }
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          displayName: settings.displayName,
          equippedTitle: settings.equippedTitle,
          avatarId: settings.avatarId,
          notificationPrefs: settings.notificationPrefs,
        },
      }));
    }
  };

  const handleSignIn = async () => {
    try {
      setCloudSyncError(null);
      await signInWithGoogle();
    } catch (err) {
      showToast(
        'Sign-In Notice',
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.',
        'penalty'
      );
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleResetProgress = async () => {
    const today = getLocalDateKey();
    try {
      if (isCloudMode && user) {
        await resetCloudUserProgress(user.uid, profile, goals, tasks, rewards, evaluations);
      } else {
        const starter = buildStarterLocalSnapshot();
        const resetLocal: LocalSnapshot = {
          ...starter,
          evaluations: [],
          profile: {
            ...starter.profile,
            displayName: profile.displayName,
            avatarId: profile.avatarId,
            notificationPrefs: profile.notificationPrefs,
            partnerTaskBank: profile.partnerTaskBank ?? [],
          },
        };
        commitLocalSnapshot(resetLocal);
        localStorage.setItem(ONBOARDING_DONE_KEY, 'true');
      }
      resetTodayMissedCount();
      autoEvalAttemptedKeyRef.current = '';
      setDismissedEvalIds([]);
      setQuickTaskGoalId('');
      setQuestWeekOffset(0);
      setSelectedDate(today);
      setPenaltyModalOpen(false);
      showToast(
        'Progress Reset',
        'Returned to Level 1 (E-Rank) with fresh starter quests.',
        'penalty'
      );
    } catch (err) {
      showToast(
        'Reset Failed',
        err instanceof Error ? err.message : 'Unable to reset progress right now.',
        'penalty'
      );
      throw err;
    }
  };

  const handlePublishCard = async (): Promise<string | null> => {
    if (!isCloudMode || !user) return null;
    return publishHunterCard(user.uid, profile);
  };

  const handleQuickPushTest = async () => {
    const remainingCount = todayPendingTasks.length;
    const title = 'End-of-Day Progress Check-In';
    const body =
      remainingCount > 0
        ? `${remainingCount} quest(s) left today. Log your progress before rollover.`
        : 'All quests logged today! Review your streak & rank progress.';
    const res = await dispatchSystemNotification(title, body, 'arise-eod-manual');
    if (res.needsIOSInstall) {
      showToast('iOS Web Push Setup', res.reason || body, 'info');
    }
    setEodModalOpen(true);
  };

  const handleRunMonthlyEvaluationManual = async () => {
    await executeMonthlyEvaluation('manual');
  };

  const handleAcceptEvaluationBossQuest = async (record: SystemEvaluationRecord) => {
    if (record.bossQuestAdded) return;
    const bossTitle = `[BOSS] ${record.aiResult.boss_quest.title}`.slice(0, 160);

    if (isCloudMode && user) {
      await createCloudTask(user.uid, {
        goalId: 'side_quest',
        questType: 'side',
        title: bossTitle,
        difficulty: 'S',
        scheduledDate: todayKey,
        isRecoveryQuest: false,
      });
      await markCloudEvaluationBossAdded(user.uid, record.id);
    } else {
      const bossTask: DailyTask = {
        id: makeId('task'),
        goalId: 'side_quest',
        questType: 'side',
        title: bossTitle,
        difficulty: 'S',
        scheduledDate: todayKey,
        completed: false,
        isRecoveryQuest: false,
      };
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: [bossTask, ...prev.tasks],
        evaluations: (prev.evaluations ?? []).map((ev) =>
          ev.id === record.id ? { ...ev, bossQuestAdded: true } : ev
        ),
      }));
    }

    setTodaySubTab('quests');
    setActiveTab('today');
    setQuestWeekOffset(0);
    setSelectedDate(todayKey);
    notify({
      type: 'title_badge',
      stamp: 'BOSS QUEST',
      title: 'Boss Quest Unlocked',
      body: `"${bossTitle}" added to today's S-Rank Quests.`,
      stats: { countLabel: 'S-Rank Boss' },
    });
  };

  const handlePrepareGoalPlan = async (params: {
    goalTitle: string;
    category: Goal['category'];
    targetDays: number;
    pastedOutlineItems: string[];
    onPhaseChange?: (phase: 'clarify' | 'lookup') => void;
  }): Promise<PreparedGoalPlanPayload> => {
    const pastedOutlineItems = params.pastedOutlineItems ?? [];
    const fallbackQuestions = buildDeterministicClarifyQuestions({
      goalTitle: params.goalTitle,
      mode: detectGoalBreakdownMode(params.goalTitle),
      hasPastedOutline: pastedOutlineItems.length > 0,
    });
    const typedQuantity = extractUserTypedQuantity(params.goalTitle);

    let questions: ClarifyQuestion[] = fallbackQuestions;
    let fallbackQuestionsUsed = true;
    let clarifyDiagnostic: string | undefined;

    let fact: GoalFactAssumption | null = null;
    let sources: GroundedSourceLink[] = [];
    let outlineItems: string[] = [];
    let lookupStatus: PreparedGoalPlanPayload['lookupStatus'] = 'skipped';
    let lookupDiagnostic: string | undefined;
    let provenance: PlanProvenance = 'unit_only';

    if (pastedOutlineItems.length > 0) {
      outlineItems = pastedOutlineItems;
      provenance = 'user_outline';
      lookupStatus = 'user_outline';
      fact = {
        item_name: typedQuantity?.item_name || params.goalTitle.trim(),
        unit_name: typedQuantity?.unit_name || 'sections',
        total_units: typedQuantity?.total_units || pastedOutlineItems.length,
        typical_minutes_per_unit: typedQuantity?.typical_minutes_per_unit || 25,
        source: 'Your pasted outline',
        confidence: 'high',
        status: 'user_outline',
        outline_items: pastedOutlineItems,
      };
    } else if (typedQuantity) {
      fact = typedQuantity;
    }

    if (aiInFlight || aiQuotaReached) {
      return {
        questions,
        fallbackQuestionsUsed: true,
        clarifyDiagnostic: aiQuotaReached ? 'quota_reached' : 'busy',
        fact,
        sources,
        outlineItems,
        lookupStatus,
        lookupDiagnostic,
        provenance,
      };
    }

    setAiInFlight(true);
    try {
      // Run clarify FIRST, then lookup sequentially so server per-user inFlight lock never collides
      params.onPhaseChange?.('clarify');
      try {
        const clarifyRes = await callClientGoalClarify({
          goalTitle: params.goalTitle,
          category: params.category,
          targetDays: params.targetDays,
          hasPastedOutline: pastedOutlineItems.length > 0,
          pastedOutlineCount: pastedOutlineItems.length,
          uid: user?.uid,
        });
        setAiQuota((prev) => ({
          quotaUsed: clarifyRes.quotaUsed ?? prev.quotaUsed,
          quotaRemaining: clarifyRes.quotaRemaining ?? prev.quotaRemaining,
          dailyLimit: clarifyRes.dailyLimit ?? prev.dailyLimit,
          lookupsUsed: clarifyRes.lookupsUsed ?? prev.lookupsUsed,
          lookupsRemaining: clarifyRes.lookupsRemaining ?? prev.lookupsRemaining,
          dailyLookupLimit: clarifyRes.dailyLookupLimit ?? prev.dailyLookupLimit,
        }));
        if (clarifyRes.questions && clarifyRes.questions.length > 0) {
          questions = clarifyRes.questions;
          fallbackQuestionsUsed = false;
        } else {
          clarifyDiagnostic = clarifyRes.diagnostic;
        }
      } catch (err) {
        clarifyDiagnostic = err instanceof Error ? err.message : 'clarify_unavailable';
      }

      if (pastedOutlineItems.length === 0) {
        const verifiedBank = getVerifiedQuestionBankSystems(params.goalTitle);
        const namedBank = extractNamedQuestionBank(params.goalTitle);
        const heuristic = shouldRunGoalFactLookupClient(params.goalTitle);
        if (verifiedBank) {
          outlineItems = verifiedBank.systems;
          lookupStatus = 'verified';
          provenance = 'search_verified';
          const preserveUserCount = Boolean(typedQuantity && typedQuantity.total_units > 0);
          fact = {
            item_name: verifiedBank.bankLabel,
            unit_name: preserveUserCount ? typedQuantity!.unit_name : 'questions',
            total_units: preserveUserCount ? typedQuantity!.total_units : 4000,
            typical_minutes_per_unit: typedQuantity?.typical_minutes_per_unit || 1.5,
            source: preserveUserCount
              ? `Typed count (${typedQuantity!.total_units}) + ${verifiedBank.source}`
              : verifiedBank.source,
            outline_items: verifiedBank.systems,
            confidence: 'high',
            status: 'verified',
          };
        } else if (namedBank || heuristic.shouldLookup) {
          params.onPhaseChange?.('lookup');
          try {
            const lookupQuery = namedBank
              ? `${namedBank} official organ systems categories list filter`
              : params.goalTitle;
            const lookupRes = await callClientGoalLookup({
              goalTitle: lookupQuery,
              uid: user?.uid,
            });
            setAiQuota((prev) => ({
              quotaUsed: lookupRes.quotaUsed ?? prev.quotaUsed,
              quotaRemaining: lookupRes.quotaRemaining ?? prev.quotaRemaining,
              dailyLimit: lookupRes.dailyLimit ?? prev.dailyLimit,
              lookupsUsed: lookupRes.lookupsUsed ?? prev.lookupsUsed,
              lookupsRemaining: lookupRes.lookupsRemaining ?? prev.lookupsRemaining,
              dailyLookupLimit: lookupRes.dailyLookupLimit ?? prev.dailyLookupLimit,
            }));
            lookupDiagnostic = lookupRes.diagnostic;

            const returnedOutline = lookupRes.outline_items ?? lookupRes.fact?.outline_items ?? [];
            if (returnedOutline.length > 0 && lookupRes.sources && lookupRes.sources.length > 0) {
              sources = lookupRes.sources;
              outlineItems = returnedOutline;
            }

            if (lookupRes.status === 'verified' && lookupRes.fact) {
              sources = lookupRes.sources ?? lookupRes.fact.sources ?? sources;
              outlineItems = returnedOutline;
              lookupStatus = 'verified';
              provenance = 'search_verified';
              const preserveUserCount = Boolean(typedQuantity && typedQuantity.total_units > 0);
              fact = {
                item_name: preserveUserCount
                  ? namedBank || lookupRes.fact.item_name
                  : lookupRes.fact.item_name,
                unit_name: preserveUserCount
                  ? typedQuantity!.unit_name
                  : lookupRes.fact.unit_name,
                total_units: preserveUserCount
                  ? typedQuantity!.total_units
                  : lookupRes.fact.total_units,
                typical_minutes_per_unit: lookupRes.fact.typical_minutes_per_unit || typedQuantity?.typical_minutes_per_unit || 2,
                source: preserveUserCount
                  ? `Typed count (${typedQuantity!.total_units}) + ${lookupRes.fact.source}`
                  : lookupRes.fact.source,
                sourceUrl: lookupRes.fact.sourceUrl,
                sources,
                outline_items: outlineItems,
                confidence: lookupRes.fact.confidence,
                status: 'verified',
              };
            } else if (lookupRes.status === 'unavailable') {
              lookupStatus = 'unavailable';
              provenance = 'unit_only';
            } else if (lookupRes.status === 'lookup_cap_reached') {
              lookupStatus = 'lookup_cap_reached';
              provenance = 'unit_only';
            } else {
              lookupStatus = outlineItems.length > 0 ? 'verified' : 'estimated';
              provenance = outlineItems.length > 0 ? 'search_verified' : 'unit_only';
            }
          } catch (err) {
            lookupStatus = 'unavailable';
            lookupDiagnostic = err instanceof Error ? err.message : 'lookup_failed';
            provenance = 'unit_only';
          }
        }
      }

      return {
        questions,
        fallbackQuestionsUsed,
        clarifyDiagnostic,
        fact,
        sources,
        outlineItems,
        lookupStatus,
        lookupDiagnostic,
        provenance,
      };
    } finally {
      setAiInFlight(false);
    }
  };

  const handleLookupQuestionBank = async (params: {
    bankName: string;
    goalTitle: string;
  }): Promise<{
    status: PreparedGoalPlanPayload['lookupStatus'];
    diagnostic?: string;
    fact: GoalFactAssumption | null;
    sources: GroundedSourceLink[];
    outlineItems: string[];
  }> => {
    const cleanBank = params.bankName.trim();
    if (!cleanBank) {
      return { status: 'skipped', fact: null, sources: [], outlineItems: [] };
    }
    const verifiedBank = getVerifiedQuestionBankSystems(cleanBank);
    if (verifiedBank) {
      return {
        status: 'verified',
        sources: [],
        outlineItems: verifiedBank.systems,
        fact: {
          item_name: verifiedBank.bankLabel,
          unit_name: 'questions',
          total_units: 4000,
          typical_minutes_per_unit: 1.5,
          source: verifiedBank.source,
          outline_items: verifiedBank.systems,
          confidence: 'high',
          status: 'verified',
        },
      };
    }
    if (aiInFlight) {
      return { status: 'unavailable', diagnostic: 'busy', fact: null, sources: [], outlineItems: [] };
    }
    if (aiQuotaReached) {
      return { status: 'lookup_cap_reached', diagnostic: 'quota_reached', fact: null, sources: [], outlineItems: [] };
    }
    setAiInFlight(true);
    try {
      const lookupRes = await callClientGoalLookup({
        goalTitle: `${cleanBank} official organ systems categories list filter`,
        uid: user?.uid,
      });
      setAiQuota((prev) => ({
        quotaUsed: lookupRes.quotaUsed ?? prev.quotaUsed,
        quotaRemaining: lookupRes.quotaRemaining ?? prev.quotaRemaining,
        dailyLimit: lookupRes.dailyLimit ?? prev.dailyLimit,
        lookupsUsed: lookupRes.lookupsUsed ?? prev.lookupsUsed,
        lookupsRemaining: lookupRes.lookupsRemaining ?? prev.lookupsRemaining,
        dailyLookupLimit: lookupRes.dailyLookupLimit ?? prev.dailyLookupLimit,
      }));
      if (lookupRes.status === 'verified' && lookupRes.fact) {
        const sources = lookupRes.sources ?? lookupRes.fact.sources ?? [];
        const outlineItems = lookupRes.outline_items ?? lookupRes.fact.outline_items ?? [];
        return {
          status: 'verified',
          diagnostic: lookupRes.diagnostic,
          sources,
          outlineItems,
          fact: {
            item_name: lookupRes.fact.item_name || cleanBank,
            unit_name: lookupRes.fact.unit_name || 'questions',
            total_units: lookupRes.fact.total_units,
            typical_minutes_per_unit: lookupRes.fact.typical_minutes_per_unit || 2,
            source: lookupRes.fact.source,
            sourceUrl: lookupRes.fact.sourceUrl,
            sources,
            outline_items: outlineItems,
            confidence: lookupRes.fact.confidence,
            status: 'verified',
          },
        };
      }
      return {
        status:
          lookupRes.status === 'lookup_cap_reached'
            ? 'lookup_cap_reached'
            : lookupRes.status === 'unavailable'
              ? 'unavailable'
              : 'estimated',
        diagnostic: lookupRes.diagnostic,
        fact: null,
        sources: lookupRes.sources ?? [],
        outlineItems: lookupRes.outline_items ?? [],
      };
    } catch (err) {
      return {
        status: 'unavailable',
        diagnostic: err instanceof Error ? err.message : 'lookup_failed',
        fact: null,
        sources: [],
        outlineItems: [],
      };
    } finally {
      setAiInFlight(false);
    }
  };

  const handleRequestBreakdown = async (params: {
    goalTitle: string;
    category: Goal['category'];
    targetDays: number;
    deadline: string;
    dailyMinutes: number;
    isRegenerate: boolean;
    existingFact?: GoalFactAssumption | null;
    clarificationAnswers?: Record<string, string>;
    outlineItems?: string[];
    planProvenance?: PlanProvenance;
    alreadyCompleted?: number;
    studyDaysPerWeek?: number;
    rotaContext?: string;
    onPhaseChange?: (phase: 'lookup' | 'plan') => void;
  }): Promise<BreakdownResultPayload> => {
    if (aiInFlight) {
      throw new Error('[SYSTEM] Wait for the active AI request to finish.');
    }
    if (aiQuotaReached) {
      notify({
        type: 'warning',
        stamp: 'AI QUOTA',
        title: 'Daily AI Quota Reached',
        body: '[SYSTEM] Daily AI quota reached.',
      });
      throw new Error('[SYSTEM] Daily AI quota reached.');
    }
    setAiInFlight(true);
    try {
      let resolvedFact: GoalFactAssumption | null = params.existingFact ?? null;
      let needsEstimateAssumptions = false;
      const providedOutlineItems = params.outlineItems ?? resolvedFact?.outline_items ?? [];
      let resolvedProvenance: PlanProvenance =
        params.planProvenance ??
        (resolvedFact?.status === 'user_outline'
          ? 'user_outline'
          : resolvedFact?.status === 'verified'
            ? 'search_verified'
            : 'unit_only');

      // CALL 1: LOOKUP (only when needed: no existing fact, no pasted outline, specific real-world item without user quantity)
      if (!resolvedFact && resolvedProvenance !== 'user_outline' && providedOutlineItems.length === 0) {
        const heuristic = shouldRunGoalFactLookupClient(params.goalTitle);
        if (heuristic.shouldLookup) {
          params.onPhaseChange?.('lookup');
          try {
            const lookupRes = await callClientGoalLookup({
              goalTitle: params.goalTitle,
              uid: user?.uid,
            });
            setAiQuota((prev) => ({
              quotaUsed: lookupRes.quotaUsed ?? prev.quotaUsed,
              quotaRemaining: lookupRes.quotaRemaining ?? prev.quotaRemaining,
              dailyLimit: lookupRes.dailyLimit ?? prev.dailyLimit,
              lookupsUsed: lookupRes.lookupsUsed ?? prev.lookupsUsed,
              lookupsRemaining: lookupRes.lookupsRemaining ?? prev.lookupsRemaining,
              dailyLookupLimit: lookupRes.dailyLookupLimit ?? prev.dailyLookupLimit,
            }));

            if (lookupRes.status === 'verified' && lookupRes.fact) {
              const verifiedSources = lookupRes.sources ?? lookupRes.fact.sources ?? [];
              const verifiedOutline = lookupRes.outline_items ?? lookupRes.fact.outline_items ?? [];
              resolvedFact = {
                item_name: lookupRes.fact.item_name,
                unit_name: lookupRes.fact.unit_name,
                total_units: lookupRes.fact.total_units,
                typical_minutes_per_unit: lookupRes.fact.typical_minutes_per_unit,
                source: lookupRes.fact.source,
                sourceUrl: lookupRes.fact.sourceUrl,
                sources: verifiedSources,
                outline_items: verifiedOutline,
                confidence: lookupRes.fact.confidence,
                status: 'verified',
              };
              resolvedProvenance = 'search_verified';
            } else {
              // Lookup failed, low confidence, not found, cap reached, or search unavailable -> unit-based estimate path
              needsEstimateAssumptions = true;
            }
          } catch {
            // Silently fall back to estimate path with no error shown
            needsEstimateAssumptions = true;
          }
        } else {
          const typedQuantity = extractUserTypedQuantity(params.goalTitle);
          if (typedQuantity) {
            resolvedFact = typedQuantity;
          }
        }
      }

      const finalOutlineItems =
        providedOutlineItems.length > 0
          ? providedOutlineItems
          : resolvedFact?.outline_items ?? [];

      // CALL 2: PLAN (no search; receives verified/user facts & clarifying answers as strict grounding)
      params.onPhaseChange?.('plan');
      const context = buildCompactAIContext({
        profile,
        goals,
        tasks,
        overrideGoal: {
          title: params.goalTitle,
          category: params.category,
          targetDays: params.targetDays,
          deadline: params.deadline,
        },
        dailyMinutes: params.dailyMinutes,
      });

      const res = await callClientGoalBreakdown({
        goalTitle: params.goalTitle,
        category: params.category,
        targetDays: params.targetDays,
        deadline: params.deadline,
        dailyMinutes: params.dailyMinutes,
        isRegenerate: params.isRegenerate,
        context,
        goalFact: resolvedFact,
        needsEstimateAssumptions,
        clarificationAnswers: params.clarificationAnswers,
        outlineItems: finalOutlineItems.length > 0 ? finalOutlineItems : undefined,
        planProvenance: resolvedProvenance,
        alreadyCompleted: params.alreadyCompleted,
        studyDaysPerWeek: params.studyDaysPerWeek,
        rotaContext: params.rotaContext,
        uid: user?.uid,
      });

      syncAfterAIResponse(res);

      let finalFact: GoalFactAssumption | null = resolvedFact;
      if (!finalFact && needsEstimateAssumptions) {
        if (res.assumptions) {
          finalFact = {
            item_name: res.assumptions.item_name,
            unit_name: res.assumptions.unit_name,
            total_units: res.assumptions.total_units,
            typical_minutes_per_unit: res.assumptions.typical_minutes_per_unit,
            source: 'Best guess estimate',
            confidence: 'low',
            status: 'estimated',
          };
        } else {
          finalFact = {
            item_name: params.goalTitle.trim(),
            unit_name: 'sessions',
            total_units: params.targetDays,
            typical_minutes_per_unit: params.dailyMinutes,
            source: 'Best guess estimate',
            confidence: 'low',
            status: 'estimated',
          };
        }
      }

      notify({
        type: 'ai_message',
        stamp: 'GOAL BREAKDOWN',
        title: 'Goal Breakdown Ready',
        body:
          res.systemNotice ||
          `[SYSTEM] Compiled ${res.quests.length} daily quests and 1 S-Rank boss milestone for "${params.goalTitle}".`,
      });
      return {
        ...res,
        planProvenance: res.planProvenance ?? resolvedProvenance,
        resolvedFact: finalFact,
      };
    } catch (err) {
      throw handleAIErrorState(err);
    } finally {
      setAiInFlight(false);
    }
  };

  // Instant local End-of-Day Verdict (0ms latency, preserves AI quota for high-leverage actions)
  const handleRequestEvaluation = async (): Promise<EvaluationResultPayload> => {
    const context = buildCompactAIContext({ profile, goals, tasks });
    const evalData = buildLocalEodEvaluation({
      todayTasks: todayAllTasks,
      missedTodayCount: context.missedTodayCount ?? 0,
      streak: profile.currentStreak,
    });
    notify({
      type: 'ai_message',
      stamp: 'END-OF-DAY VERDICT',
      title: 'End-of-Day System Verdict',
      body: evalData.verdict,
    });

    const change = evalData.difficulty_change;
    const alreadyAppliedToday = hasAppliedEodDifficultyToday();
    let appliedShiftedCount = 0;

    if (change !== 0 && !alreadyAppliedToday) {
      const updates: Array<{ taskId: string; difficulty: TaskDifficulty }> = [];
      for (const t of tasks) {
        if (!t.completed && !t.isRecoveryQuest && t.scheduledDate >= todayKey) {
          const shifted = shiftDifficultyRank(t.difficulty, change);
          if (shifted !== t.difficulty) {
            updates.push({ taskId: t.id, difficulty: shifted });
          }
        }
      }

      if (updates.length > 0) {
        const updateMap = new Map(updates.map((u) => [u.taskId, u.difficulty]));
        if (isCloudMode && user) {
          await updateCloudTaskDifficulties(user.uid, updates);
        } else {
          commitLocalSnapshot((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => {
              const nextDiff = updateMap.get(t.id);
              return nextDiff ? { ...t, difficulty: nextDiff } : t;
            }),
          }));
        }
        appliedShiftedCount = updates.length;
      }
      markEodDifficultyAppliedToday();

      if (appliedShiftedCount > 0) {
        showToast(
          change > 0 ? 'Difficulty Scaled Up (+1)' : 'Difficulty Adjusted (-1)',
          `Adjusted ${appliedShiftedCount} upcoming quest(s) by ${change > 0 ? '+1' : '-1'} rank tier.`,
          change > 0 ? 'info' : 'penalty'
        );
      }
    }

    return {
      ...evalData,
      appliedShiftedCount,
      alreadyAppliedToday,
    };
  };

  // Instant local System Briefing (0ms latency, zero AI quota burn)
  const handleRequestBriefing = async () => {
    setBriefingError(null);
    const todayAvail = computeDayAvailability({ dateKey: todayKey, rota });
    const shiftDef = resolveShiftDef(rota.settings, todayAvail.shiftType);
    const briefing = buildLocalBriefing({
      profile,
      todayTasks: todayAllTasks,
      shiftLabel: shiftDef.isUnknown ? undefined : shiftDef.label,
    });
    setSystemBriefing(briefing);
  };

  // Instant local Penalty Directive
  const handleRequestPenaltyDirective = async (): Promise<BriefingResultPayload> => {
    const missedCount = profile.penalty?.missedTasksCount ?? 3;
    const xpAtRisk = Math.min(profile.totalXp, profile.penalty?.pendingPenaltyXp ?? 0);
    return {
      message: buildLocalPenaltyBriefing(missedCount, xpAtRisk),
      focusQuestTitle: null,
    };
  };

  const handleUpdatePartnerTaskBank = async (nextTasks: string[]) => {
    const clean = sanitizePartnerTaskBank(nextTasks);
    if (isCloudMode && user) {
      await updateCloudPartnerTaskBank(user.uid, clean);
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          partnerTaskBank: clean,
        },
      }));
    }
  };

  // Instant local Penalty Dimension Trial Task
  const handleGenerateDimensionSystemTask = async (): Promise<PenaltyTaskResultPayload> => {
    if (profile.penalty?.dimensionSystemTask) {
      return profile.penalty.dimensionSystemTask;
    }
    const trial = buildLocalPenaltyTask(profile.penalty?.missedRanks ?? ['D', 'D', 'C']);
    if (profile.penalty?.mode === 'dimension') {
      const nextProfile: CloudHunterProfile = {
        ...profile,
        penalty: {
          ...profile.penalty,
          dimensionSystemTask: trial,
        },
      };
      if (isCloudMode && user) {
        await updateCloudProgression(user.uid, nextProfile);
      } else {
        commitLocalSnapshot((prev) => ({ ...prev, profile: nextProfile }));
      }
    }
    return trial;
  };

  // Universal Quick-Add Handlers
  const handleQuickAddQuestFromBar = async (title: string, targetDateKey?: string) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const scheduledDate = targetDateKey || selectedDate || todayKey;
    const primaryStat = inferPrimaryStat(cleanTitle, 'Quick Quest', 'side');
    if (isCloudMode && user) {
      await createCloudTask(user.uid, {
        goalId: 'side_quest',
        questType: 'side',
        title: cleanTitle,
        difficulty: 'D',
        scheduledDate,
        isRecoveryQuest: false,
        primaryStat,
      });
    } else {
      const newTask: DailyTask = {
        id: makeId('task'),
        goalId: 'side_quest',
        questType: 'side',
        title: cleanTitle,
        difficulty: 'D',
        scheduledDate,
        completed: false,
        isRecoveryQuest: false,
        primaryStat,
      };
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
    }
    setTodaySubTab('quests');
    showToast(
      'Quest Added',
      `"${cleanTitle}" added to ${scheduledDate === todayKey ? 'Today' : scheduledDate}.`,
      'info'
    );
  };

  const handleQuickAddHabitFromBar = async (title: string) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const newHabit: RecurringHabit = {
      id: makeId('habit'),
      title: cleanTitle,
      questType: 'side',
      goalId: 'side_quest',
      difficulty: 'E',
      primaryStat: inferPrimaryStat(cleanTitle, 'Habit', 'side'),
      estimatedMinutes: 15,
      scheduleMode: 'daily',
      customDays: [0, 1, 2, 3, 4, 5, 6],
      shiftPolicy: 'always',
      timeOfDay: 'anytime',
      paused: false,
      createdAt: new Date().toISOString(),
    };
    await handleSaveHabit(newHabit);
    setTodaySubTab('habits');
    showToast('Habit Added', `"${cleanTitle}" scheduled daily.`, 'info');
  };

  const handleQuickAddGoalFromBar = async (title: string) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    await handleSaveGoal(
      {
        title: cleanTitle,
        category: 'Skill',
        targetDays: 30,
      },
      [
        {
          title: `${cleanTitle} — Day 1 starter session (30m)`,
          difficulty: 'D',
          dayOffset: 0,
          estimatedMinutes: 30,
        },
        {
          title: `${cleanTitle} — Midpoint milestone`,
          difficulty: 'C',
          dayOffset: 14,
          estimatedMinutes: 30,
        },
      ]
    );
  };

  const mapCaptureGoalCategory = (raw: string): Goal['category'] => {
    if (raw === 'Fitness' || raw === 'Health') return 'Fitness';
    if (raw === 'Work') return 'Career';
    if (raw === 'Study' || raw === 'Skill') return 'Skill';
    return 'Skill';
  };

  const mapCaptureShiftType = (
    raw: 'normal_work' | 'call_24h' | 'night' | 'post_call' | 'day_off'
  ): PaintedShiftType => {
    if (raw === 'call_24h') return 'call_24h';
    if (raw === 'night') return 'night';
    if (raw === 'post_call') return 'post_call';
    if (raw === 'day_off') return 'off';
    return 'day';
  };

  const handleApplySmartCapture = async (plan: SmartCapturePayload) => {
    let addedCount = 0;

    // 1. Apply parsed quests
    for (const q of plan.quests) {
      const matchedGoal = q.goalTitle
        ? goals.find((g) => g.title.toLowerCase().includes(q.goalTitle!.toLowerCase()))
        : undefined;
      const goalId = matchedGoal?.id ?? 'side_quest';
      const questType: QuestType = matchedGoal ? 'main' : 'side';
      const primaryStat = inferPrimaryStat(q.title, q.category, questType);

      if (isCloudMode && user) {
        await createCloudTask(user.uid, {
          goalId,
          questType,
          title: q.title,
          difficulty: q.difficulty,
          scheduledDate: q.dateKey,
          isRecoveryQuest: false,
          primaryStat,
        });
      } else {
        const newTask: DailyTask = {
          id: makeId('task'),
          goalId,
          questType,
          title: q.title,
          difficulty: q.difficulty,
          scheduledDate: q.dateKey,
          completed: false,
          isRecoveryQuest: false,
          primaryStat,
          estimatedMinutes: q.minutes,
        };
        commitLocalSnapshot((prev) => ({
          ...prev,
          tasks: [newTask, ...prev.tasks],
        }));
      }
      addedCount += 1;
    }

    // 2. Apply parsed habits
    for (const h of plan.habits) {
      const scheduleMode: HabitScheduleMode =
        h.cadence === 'weekdays' ? 'weekdays' : h.cadence === 'weekends' ? 'custom' : 'daily';
      const customDays =
        h.cadence === 'weekends'
          ? [0, 6]
          : h.cadence === 'weekdays'
            ? [1, 2, 3, 4, 5]
            : [0, 1, 2, 3, 4, 5, 6];
      const newHabit: RecurringHabit = {
        id: makeId('habit'),
        title: h.title,
        questType: 'side',
        goalId: 'side_quest',
        difficulty: h.difficulty,
        primaryStat: inferPrimaryStat(h.title, h.category, 'side'),
        estimatedMinutes: 15,
        scheduleMode,
        customDays,
        shiftPolicy: 'always',
        timeOfDay: 'anytime',
        paused: false,
        createdAt: new Date().toISOString(),
      };
      await handleSaveHabit(newHabit);
      addedCount += 1;
    }

    // 3. Apply parsed shift rota updates
    if (plan.shifts.length > 0) {
      const nextEntries = { ...rota.entries };
      const changedMonthKeys = new Set<string>();
      for (const s of plan.shifts) {
        nextEntries[s.dateKey] = mapCaptureShiftType(s.shiftType);
        changedMonthKeys.add(s.dateKey.slice(0, 7));
        addedCount += 1;
      }
      await handleSaveRota({ ...rota, entries: nextEntries }, Array.from(changedMonthKeys), false);
    }

    // 4. Apply parsed goals
    for (const g of plan.goals) {
      await handleSaveGoal(
        {
          title: g.title,
          category: mapCaptureGoalCategory(g.category),
          targetDays: g.targetDays,
        },
        [
          {
            title: `${g.title} — Day 1 starter (${g.dailyMinutes}m)`,
            difficulty: g.dailyMinutes <= 20 ? 'E' : g.dailyMinutes <= 40 ? 'D' : 'C',
            dayOffset: 0,
            estimatedMinutes: g.dailyMinutes,
          },
        ]
      );
      addedCount += 1;
    }

    // 5. Apply parsed partner shared quests (if paired)
    if (isPaired && partnership && user && plan.partnerTasks.length > 0) {
      for (const p of plan.partnerTasks) {
        await createSharedPartnerItem(partnership, user.uid, {
          kind: 'shared_quest',
          title: p.title,
          difficulty: p.difficulty,
          primaryStat: inferPrimaryStat(p.title, 'Shared Quest', 'side'),
          scheduledDate: p.dateKey,
        });
        addedCount += 1;
      }
    }

    showToast(
      'Smart Capture Applied',
      `Added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} from your note.`,
      'info'
    );
  };

  const handleApplyLightenDay = async (plan: LightenDayPayload) => {
    const deferMap = new Map(plan.deferrals.map((d) => [d.taskId, d]));
    const shrinkMap = new Map(plan.shrinks.map((s) => [s.taskId, s]));

    if (isCloudMode && user) {
      for (const d of plan.deferrals) {
        await updateCloudTaskDetails(user.uid, d.taskId, {
          scheduledDate: d.newDateKey,
          placementReason: d.reason,
        });
      }
      for (const s of plan.shrinks) {
        await updateCloudTaskDetails(user.uid, s.taskId, {
          title: s.newTitle,
          difficulty: s.newDifficulty,
          placementReason: s.reason,
        });
      }
    } else {
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          const def = deferMap.get(t.id);
          if (def) {
            return { ...t, scheduledDate: def.newDateKey, placementReason: def.reason };
          }
          const sh = shrinkMap.get(t.id);
          if (sh) {
            return {
              ...t,
              title: sh.newTitle,
              difficulty: sh.newDifficulty,
              placementReason: sh.reason,
            };
          }
          return t;
        }),
      }));
    }

    showToast(
      'Day Lightened',
      `Kept ${plan.keepIds.length}, shrunk ${plan.shrinks.length}, moved ${plan.deferrals.length} to lighter days.`,
      'info'
    );
  };

  const upcomingDays14: Array<{
    dateKey: string;
    dayLabel: string;
    shiftLabel: string;
    freeMinutes: number;
    existingTaskCount: number;
  }> = [];
  for (let i = 0; i < 14; i += 1) {
    const dk = addDaysToDateKey(todayKey, i);
    const avail = computeDayAvailability({ dateKey: dk, rota });
    const def = resolveShiftDef(rota.settings, avail.shiftType);
    const count = tasks.filter((t) => !t.completed && t.scheduledDate === dk).length;
    upcomingDays14.push({
      dateKey: dk,
      dayLabel: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : formatShortDateLabel(dk, todayKey),
      shiftLabel: def.label,
      freeMinutes: avail.remainingMinutes,
      existingTaskCount: count,
    });
  }

  const coPilotLiveContext: CoPilotLiveContext = (() => {
    const goalTitleMap = new Map(goals.map((g) => [g.id, g.title]));
    const todayAvail = computeDayAvailability({ dateKey: todayKey, rota });
    const todayDef = resolveShiftDef(rota.settings, todayAvail.shiftType);
    const sevenDaysAgo = addDaysToDateKey(todayKey, -7);

    return {
      activeTab,
      todayKey,
      todayShiftLabel: todayDef.label,
      todayFreeMinutes: todayAvail.remainingMinutes,
      tasks: tasks
        .filter((t) => !t.isRecoveryQuest && (!t.completed || t.scheduledDate === todayKey))
        .sort((a, b) => {
          const aPri = a.scheduledDate <= todayKey && !a.completed ? 0 : a.scheduledDate === todayKey ? 1 : 2;
          const bPri = b.scheduledDate <= todayKey && !b.completed ? 0 : b.scheduledDate === todayKey ? 1 : 2;
          if (aPri !== bPri) return aPri - bPri;
          return a.scheduledDate.localeCompare(b.scheduledDate);
        })
        .slice(0, 28)
        .map((t) => ({
          id: t.id,
          title: t.title,
          scheduledDate: t.scheduledDate,
          difficulty: t.difficulty,
          minutes: t.estimatedMinutes ?? 30,
          completed: t.completed,
          isHabit: Boolean(t.habitId),
          goalTitle: t.goalId ? goalTitleMap.get(t.goalId) : undefined,
          timeSlotLabel: t.timeSlotLabel,
        })),
      habits: habits.slice(0, 15).map((h) => {
        const completed7d = tasks.filter(
          (t) => t.habitId === h.id && t.completed && t.scheduledDate >= sevenDaysAgo
        ).length;
        return {
          id: h.id,
          title: h.title,
          difficulty: h.difficulty,
          scheduleLabel: h.scheduleMode,
          shiftPolicy: h.shiftPolicy,
          timeOfDay: h.timeOfDay,
          paused: h.paused,
          completed7d,
        };
      }),
      goals: goals.slice(0, 12).map((g) => {
        const pct = g.totalSteps > 0 ? Math.round((g.completedSteps / g.totalSteps) * 100) : 0;
        return {
          id: g.id,
          title: g.title,
          category: g.category,
          progressPct: Math.min(100, Math.max(0, pct)),
          paused: Boolean(g.paused),
        };
      }),
      upcomingDays: upcomingDays14,
      hasPartner: isPaired,
      partnerName: partnerName ?? undefined,
    };
  })();

  const handleExecuteCoPilotActions = async (
    actions: CoPilotProposedAction[]
  ): Promise<number> => {
    let appliedCount = 0;
    const shiftUpdates: Record<string, PaintedShiftType> = {};
    const changedMonthKeys = new Set<string>();

    for (const act of actions) {
      if (act.type === 'create_task' && act.title) {
        const matchedGoal = act.goalTitle
          ? goals.find((g) => g.title.toLowerCase().includes(act.goalTitle!.toLowerCase()))
          : undefined;
        const goalId = matchedGoal?.id ?? 'side_quest';
        const questType: QuestType = matchedGoal ? 'main' : 'side';
        const dateKey = act.dateKey || todayKey;
        const difficulty: TaskDifficulty = act.difficulty ?? 'D';
        const primaryStat = inferPrimaryStat(act.title, act.category || 'Quest', questType);
        if (isCloudMode && user) {
          await createCloudTask(user.uid, {
            goalId,
            questType,
            title: act.title,
            difficulty,
            scheduledDate: dateKey,
            isRecoveryQuest: false,
            primaryStat,
          });
        } else {
          const newTask: DailyTask = {
            id: makeId('task'),
            goalId,
            questType,
            title: act.title,
            difficulty,
            scheduledDate: dateKey,
            completed: false,
            isRecoveryQuest: false,
            primaryStat,
            estimatedMinutes: act.minutes ?? 30,
            timeSlotLabel: act.timeSlotLabel,
          };
          commitLocalSnapshot((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
        }
        appliedCount += 1;
      } else if (act.type === 'move_task' && act.taskId && act.dateKey) {
        const target = tasks.find((t) => t.id === act.taskId);
        if (target) {
          if (isCloudMode && user) {
            await updateCloudTaskDetails(user.uid, target.id, {
              scheduledDate: act.dateKey,
              ...(act.timeSlotLabel ? { timeSlotLabel: act.timeSlotLabel } : {}),
              ...(act.reason ? { placementReason: act.reason } : {}),
            });
          } else {
            commitLocalSnapshot((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === target.id
                  ? {
                      ...t,
                      scheduledDate: act.dateKey!,
                      ...(act.timeSlotLabel ? { timeSlotLabel: act.timeSlotLabel } : {}),
                      ...(act.reason ? { placementReason: act.reason } : {}),
                    }
                  : t
              ),
            }));
          }
          appliedCount += 1;
        }
      } else if (act.type === 'shrink_task' && act.taskId) {
        const target = tasks.find((t) => t.id === act.taskId);
        if (target) {
          const nextTitle = act.title || target.title;
          const nextDiff: TaskDifficulty = act.difficulty ?? 'E';
          if (isCloudMode && user) {
            await updateCloudTaskDetails(user.uid, target.id, {
              title: nextTitle,
              difficulty: nextDiff,
              ...(act.minutes ? { estimatedMinutes: act.minutes } : {}),
              ...(act.reason ? { placementReason: act.reason } : {}),
            });
          } else {
            commitLocalSnapshot((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === target.id
                  ? {
                      ...t,
                      title: nextTitle,
                      difficulty: nextDiff,
                      ...(act.minutes ? { estimatedMinutes: act.minutes } : {}),
                      ...(act.reason ? { placementReason: act.reason } : {}),
                    }
                  : t
              ),
            }));
          }
          appliedCount += 1;
        }
      } else if (
        act.type === 'split_task' &&
        act.taskId &&
        act.splitParts &&
        act.splitParts.length >= 2
      ) {
        const target = tasks.find((t) => t.id === act.taskId);
        if (target) {
          const parentGoal = goals.find((g) => g.id === target.goalId);
          const [first, ...rest] = act.splitParts;
          if (isCloudMode && user) {
            await splitCloudTask(
              user.uid,
              target,
              {
                title: first.title,
                difficulty: first.difficulty,
                scheduledDate: first.dateKey,
              },
              rest.map((r) => ({
                title: r.title,
                difficulty: r.difficulty,
                scheduledDate: r.dateKey,
              })),
              parentGoal
            );
          } else {
            const extraTasks: DailyTask[] = rest.map((r) => ({
              ...target,
              id: makeId('task'),
              title: r.title,
              difficulty: r.difficulty,
              scheduledDate: r.dateKey,
              completed: false,
            }));
            commitLocalSnapshot((prev) => ({
              ...prev,
              tasks: [
                ...extraTasks,
                ...prev.tasks.map((t) =>
                  t.id === target.id
                    ? {
                        ...t,
                        title: first.title,
                        difficulty: first.difficulty,
                        scheduledDate: first.dateKey,
                      }
                    : t
                ),
              ],
            }));
          }
          appliedCount += 1;
        }
      } else if (act.type === 'delete_task' && act.taskId) {
        const target = tasks.find((t) => t.id === act.taskId);
        if (target) {
          if (isCloudMode && user) {
            await deleteCloudTask(user.uid, target.id);
          } else {
            commitLocalSnapshot((prev) => ({
              ...prev,
              tasks: prev.tasks.filter((t) => t.id !== target.id),
            }));
          }
          appliedCount += 1;
        }
      } else if (act.type === 'create_habit' && act.title) {
        const cadence = act.cadence ?? 'daily';
        const scheduleMode: HabitScheduleMode =
          cadence === 'weekdays' ? 'weekdays' : cadence === 'weekends' ? 'custom' : 'daily';
        const customDays =
          cadence === 'weekends'
            ? [0, 6]
            : cadence === 'weekdays'
              ? [1, 2, 3, 4, 5]
              : [0, 1, 2, 3, 4, 5, 6];
        const newHabit: RecurringHabit = {
          id: makeId('habit'),
          title: act.title,
          questType: 'side',
          goalId: 'side_quest',
          difficulty: act.difficulty ?? 'E',
          primaryStat: inferPrimaryStat(act.title, act.category || 'Habit', 'side'),
          estimatedMinutes: act.minutes ?? 15,
          scheduleMode,
          customDays,
          shiftPolicy: act.shiftPolicy ?? 'always',
          timeOfDay: (act.timeOfDay as HabitTimeOfDay) ?? 'anytime',
          paused: false,
          createdAt: new Date().toISOString(),
        };
        await handleSaveHabit(newHabit);
        appliedCount += 1;
      } else if (act.type === 'update_habit' && act.habitId) {
        const existing = habits.find((h) => h.id === act.habitId);
        if (existing) {
          const updatedHabit: RecurringHabit = {
            ...existing,
            ...(act.title ? { title: act.title } : {}),
            ...(act.difficulty ? { difficulty: act.difficulty } : {}),
            ...(act.shiftPolicy ? { shiftPolicy: act.shiftPolicy } : {}),
            ...(act.timeOfDay ? { timeOfDay: act.timeOfDay as HabitTimeOfDay } : {}),
            ...(typeof act.paused === 'boolean' ? { paused: act.paused } : {}),
          };
          await handleSaveHabit(updatedHabit);
          appliedCount += 1;
        }
      } else if (act.type === 'paint_shift' && act.dateKey && act.shiftType) {
        shiftUpdates[act.dateKey] = mapCaptureShiftType(act.shiftType);
        changedMonthKeys.add(act.dateKey.slice(0, 7));
        appliedCount += 1;
      } else if (act.type === 'create_goal' && act.title) {
        const days = act.targetDays ?? 30;
        const mins = act.minutes ?? 30;
        await handleSaveGoal(
          {
            title: act.title,
            category: mapCaptureGoalCategory(act.category || 'Skill'),
            targetDays: days,
          },
          [
            {
              title: `${act.title} — Day 1 starter (${mins}m)`,
              difficulty: mins <= 20 ? 'E' : mins <= 40 ? 'D' : 'C',
              dayOffset: 0,
              estimatedMinutes: mins,
            },
          ]
        );
        appliedCount += 1;
      } else if (act.type === 'create_partner_task' && act.title && isPaired && partnership && user) {
        await createSharedPartnerItem(partnership, user.uid, {
          kind: 'shared_quest',
          title: act.title,
          difficulty: act.difficulty ?? 'D',
          primaryStat: inferPrimaryStat(act.title, 'Shared Quest', 'side'),
          scheduledDate: act.dateKey || todayKey,
        });
        appliedCount += 1;
      }
    }

    if (Object.keys(shiftUpdates).length > 0) {
      await handleSaveRota(
        { ...rota, entries: { ...rota.entries, ...shiftUpdates } },
        Array.from(changedMonthKeys),
        false
      );
    }

    if (appliedCount > 0) {
      showToast(
        'Co-Pilot Applied',
        `Updated ${appliedCount} ${appliedCount === 1 ? 'item' : 'items'} in your plan.`,
        'info'
      );
    }
    return appliedCount;
  };

  const handleGenerateDailyPlan = async () => {
    if (dailyPlanLoading) return;
    const pending = tasks.filter(
      (t) => !t.completed && !t.isRecoveryQuest && t.scheduledDate <= todayKey
    );
    if (pending.length === 0) {
      showToast('All Clear', 'No pending quests left to schedule today.', 'info');
      return;
    }
    setDailyPlanLoading(true);
    try {
      const todayAvail = computeDayAvailability({ dateKey: todayKey, rota });
      const todayDef = resolveShiftDef(rota.settings, todayAvail.shiftType);
      const goalTitleMap = new Map(goals.map((g) => [g.id, g.title]));
      const habitMap = new Map(habits.map((h) => [h.id, h]));

      const res = await requestDailyPlan({
        todayKey,
        todayShiftLabel: todayDef.label,
        todayFreeMinutes: todayAvail.remainingMinutes,
        sleepStart: rota.settings.sleepStart || '23:00',
        sleepEnd: rota.settings.sleepEnd || '07:00',
        pendingTasks: pending.slice(0, 25).map((t) => ({
          id: t.id,
          title: t.title,
          difficulty: t.difficulty,
          minutes: t.estimatedMinutes ?? 30,
          isHabit: Boolean(t.habitId),
          timeOfDay: t.habitId ? habitMap.get(t.habitId)?.timeOfDay : undefined,
          goalTitle: t.goalId ? goalTitleMap.get(t.goalId) : undefined,
        })),
        upcomingDays: upcomingDays14.slice(1, 8),
        uid: user?.uid,
      });

      setAiQuota((prev) => ({
        ...prev,
        quotaUsed: res.quotaUsed,
        quotaRemaining: res.quotaRemaining,
        dailyLimit: res.dailyLimit,
      }));
      setDailyPlan(res.data);
      setDailyPlanApplied(false);
      try {
        localStorage.setItem(
          'arise_today_ai_plan_v1',
          JSON.stringify({ date: todayKey, plan: res.data })
        );
      } catch {
        // ignore storage errors
      }
    } catch (err) {
      showToast(
        'Daily Planner Unavailable',
        err instanceof Error ? err.message : 'Unable to plan today right now.',
        'penalty'
      );
    } finally {
      setDailyPlanLoading(false);
    }
  };

  const handleApplyDailyPlan = async () => {
    if (!dailyPlan) return;
    const slotUpdates: Array<{
      taskId: string;
      scheduledDate: string;
      timeSlotLabel?: string;
      placementReason?: string;
    }> = [];

    for (const block of dailyPlan.blocks) {
      const task = tasks.find((t) => t.id === block.taskId);
      if (task) {
        slotUpdates.push({
          taskId: task.id,
          scheduledDate: todayKey,
          timeSlotLabel: block.timeSlotLabel,
          placementReason: block.reason,
        });
      }
    }
    for (const def of dailyPlan.deferrals) {
      const task = tasks.find((t) => t.id === def.taskId);
      if (task) {
        slotUpdates.push({
          taskId: task.id,
          scheduledDate: def.newDateKey,
          placementReason: def.reason,
        });
      }
    }

    if (slotUpdates.length === 0) return;

    if (isCloudMode && user) {
      await rescheduleCloudTasksWithSlots(user.uid, slotUpdates);
    } else {
      const map = new Map(slotUpdates.map((u) => [u.taskId, u]));
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          const u = map.get(t.id);
          return u
            ? {
                ...t,
                scheduledDate: u.scheduledDate,
                ...(u.timeSlotLabel ? { timeSlotLabel: u.timeSlotLabel } : {}),
                ...(u.placementReason ? { placementReason: u.placementReason } : {}),
              }
            : t;
        }),
      }));
    }

    setDailyPlanApplied(true);
    showToast(
      'Daily Plan Applied',
      `Scheduled ${dailyPlan.blocks.length} blocks${dailyPlan.deferrals.length > 0 ? ` and deferred ${dailyPlan.deferrals.length}` : ''}.`,
      'info'
    );
  };

  const handleApplyAutoScheduleMoves = async (moves: AutoScheduleMove[]) => {
    const updates = moves.map((m) => ({
      taskId: m.taskId,
      scheduledDate: m.toDate,
      timeSlotLabel: m.timeSlotLabel,
      placementReason: m.reason,
    }));
    if (updates.length === 0) return;

    if (isCloudMode && user) {
      await rescheduleCloudTasksWithSlots(user.uid, updates);
    } else {
      const map = new Map(updates.map((u) => [u.taskId, u]));
      commitLocalSnapshot((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          const u = map.get(t.id);
          return u
            ? {
                ...t,
                scheduledDate: u.scheduledDate,
                timeSlotLabel: u.timeSlotLabel,
                placementReason: u.placementReason,
              }
            : t;
        }),
      }));
    }

    showToast(
      'Schedule Optimized',
      `Updated ${updates.length} upcoming ${updates.length === 1 ? 'quest' : 'quests'} around your shifts.`,
      'info'
    );
  };

  const handleRefreshCoachInsights = async () => {
    if (coachLoading) return;
    setCoachLoading(true);
    try {
      const historyEntries = Object.entries(profile.dailyHistory || {})
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14);
      let completed14 = 0;
      let total14 = 0;
      for (const [, entry] of historyEntries) {
        completed14 += entry.completed ?? 0;
        total14 += entry.total ?? 0;
      }
      const completionRate14d = total14 > 0 ? Math.round((completed14 / total14) * 100) : 100;
      const missedCount14d = Math.max(0, total14 - completed14);
      const sevenDaysAgo = addDaysToDateKey(todayKey, -7);

      const habitPayload = habits.slice(0, 18).map((h) => {
        const done7 = tasks.filter(
          (t) => t.habitId === h.id && t.completed && t.scheduledDate >= sevenDaysAgo
        ).length;
        const missed7 = Math.max(0, 7 - done7);
        return {
          id: h.id,
          title: h.title,
          difficulty: h.difficulty,
          shiftPolicy: h.shiftPolicy,
          timeOfDay: h.timeOfDay,
          completed7d: done7,
          missed7d: h.paused ? 0 : missed7,
          paused: h.paused,
        };
      });

      const overdueTasks = tasks
        .filter((t) => !t.completed && !t.isRecoveryQuest && t.scheduledDate < todayKey)
        .slice(0, 12)
        .map((t) => ({
          id: t.id,
          title: t.title,
          scheduledDate: t.scheduledDate,
          difficulty: t.difficulty,
        }));

      const upcomingCallDays = upcomingDays14
        .filter((d) => {
          const st = rota.entries[d.dateKey];
          return st === 'call_24h' || st === 'night' || st === 'post_call';
        })
        .map((d) => `${d.dateKey} (${d.shiftLabel})`);

      const res = await requestCoachInsights({
        todayKey,
        completionRate14d,
        streak: profile.currentStreak,
        missedCount14d,
        habits: habitPayload,
        overdueTasks,
        upcomingCallDays,
        uid: user?.uid,
      });

      setAiQuota((prev) => ({
        ...prev,
        quotaUsed: res.quotaUsed,
        quotaRemaining: res.quotaRemaining,
        dailyLimit: res.dailyLimit,
      }));
      setCoachInsights(res.data.insights);
      try {
        localStorage.setItem(
          'arise_coach_insights_v1',
          JSON.stringify({ date: todayKey, insights: res.data.insights })
        );
      } catch {
        // ignore storage errors
      }
    } catch (err) {
      showToast(
        'Coach Unavailable',
        err instanceof Error ? err.message : 'Unable to analyze habits right now.',
        'penalty'
      );
    } finally {
      setCoachLoading(false);
    }
  };

  const handleApplyCoachInsight = async (insight: CoachInsightItem) => {
    if (!insight.fixAction) return;
    const count = await handleExecuteCoPilotActions([insight.fixAction]);
    if (count > 0) {
      setAppliedCoachInsightIds((prev) =>
        prev.includes(insight.id) ? prev : [...prev, insight.id]
      );
    }
  };

  const isDay1Starter = profile.tasksCompleted < 3 && goals.length <= 1;
  const effectiveSimpleDayView = simpleDayViewPref ?? isDay1Starter;
  const handleToggleSimpleDayView = () => {
    const next = !effectiveSimpleDayView;
    setSimpleDayViewPref(next);
    try {
      localStorage.setItem(SIMPLE_DAY_VIEW_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const todayMainPending = todayPendingTasks.filter((t) => getTaskQuestType(t) === 'main');
  const todaySidePending = todayPendingTasks.filter((t) => getTaskQuestType(t) === 'side');
  const todayAvailability = computeDayAvailability({ dateKey: todayKey, rota });
  const weeklyBossState = computeWeeklyBossState(profile, tasks, todayKey);
  const activeHabitsCount = habits.filter((h) => !h.paused).length;
  const hasPenaltyAlert =
    profile.penalty?.mode === 'choice' ||
    profile.penalty?.mode === 'dimension' ||
    profile.penalty?.mode === 'warning' ||
    Boolean(profile.penalty?.active);

  const penaltyIndicatorVisible = isMissedQuestIndicatorVisible(profile.penalty);
  const calendarDesktopTopRightClearance: 'none' | 'ring' | 'timer' = !penaltyIndicatorVisible
    ? 'none'
    : profile.penalty?.mode === 'dimension'
      ? 'timer'
      : 'ring';

  const tabEnterTransition = { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const };
  const tabExitTransition = { duration: 0.16, ease: [0.4, 0, 1, 1] as const };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-[100dvh] system-backdrop text-slate-100 ${
          mobileNavStyle === 'bottom-bar' ? 'pb-safe-page' : 'pb-safe-floating'
        }`}
      >
        <CommandNavigation
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenNewGoal={() => setPlannerOpen(true)}
          hunterName={profile.displayName}
          hunterRank={getRankFromXp(profile.totalXp).rank}
          hunterLevel={getLevelProgress(profile.totalXp).level}
          activeHabitsCount={activeHabitsCount}
          pendingTodayCount={todayPendingTasks.length}
          hasPenaltyAlert={hasPenaltyAlert}
          partnerInPenalty={partnerInPenalty}
          autoCollapse={sidebarAutoCollapse}
          onToggleAutoCollapse={toggleSidebarAutoCollapse}
          onExpandedChange={setSidebarExpanded}
          mobileNavStyle={mobileNavStyle}
          floatingOpen={mobileNavOpen}
          onFloatingOpenChange={setMobileNavOpen}
          mobileTopBarRight={
            <MissedQuestRingIndicator
              variant="mobile-header"
              penalty={profile.penalty}
              totalXp={profile.totalXp}
              streakShields={profile.streakShields}
              dimensionSecondsLeft={dimensionSecondsLeft}
              activeTab={activeTab}
              onOpenPenaltyModal={() => setPenaltyModalOpen(true)}
              onAbandonDimension={handleAbandonDimension}
            />
          }
        />

        <MissedQuestRingIndicator
          variant="desktop-fixed"
          penalty={profile.penalty}
          totalXp={profile.totalXp}
          streakShields={profile.streakShields}
          dimensionSecondsLeft={dimensionSecondsLeft}
          activeTab={activeTab}
          onOpenPenaltyModal={() => setPenaltyModalOpen(true)}
          onAbandonDimension={handleAbandonDimension}
        />

        <motion.div
          initial={false}
          animate={{
            paddingLeft: isDesktopViewport ? (sidebarExpanded ? 240 : 72) : 0,
          }}
          transition={SIDEBAR_SPRING}
          className="min-h-[100dvh]"
        >
          <main className="w-full">
            <AnimatePresence
              mode="wait"
              initial={false}
              onExitComplete={() => {
                if (typeof window !== 'undefined' && window.scrollY > 0) {
                  window.scrollTo(0, 0);
                }
              }}
            >
              {/* TAB 1: CLEAN PHONE-FIRST TODAY HUB (Compact XP Strip + AI Daily Plan + Quests/Habits) */}
              {activeTab === 'today' && (() => {
                const levelProg = getLevelProgress(profile.totalXp);
                const rankInfo = getRankFromXp(profile.totalXp);
                const selectedAvail = computeDayAvailability({ dateKey: selectedDate, rota });
                const shiftDef = resolveShiftDef(rota.settings, selectedAvail.shiftType);
                const activeCoachNudge =
                  dismissedCoachDate === todayKey
                    ? null
                    : coachInsights.find((ins) => !appliedCoachInsightIds.includes(ins.id)) ?? null;

                return (
                  <motion.div
                    key="tab-today"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: tabEnterTransition }}
                    exit={{ opacity: 0, y: -6, transition: tabExitTransition }}
                    className="max-w-[1320px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-36 md:pb-24 space-y-4"
                  >
                    {/* Compact Today Header */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h1 className="font-display text-2xl font-bold text-slate-50 tracking-tight leading-tight">
                          Today
                        </h1>
                        <p className="text-xs text-slate-400 truncate mt-0.5 tabular-nums">
                          {shiftDef.isUnknown
                            ? `${todayCompletedCount}/${todayAllTasks.length} completed · ${profile.currentStreak}d streak`
                            : `${shiftDef.label} · ${Math.round((selectedAvail.remainingMinutes / 60) * 10) / 10}h free`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleGenerateDailyPlan()}
                          disabled={dailyPlanLoading}
                          className="min-h-[40px] px-3 rounded-xl border border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/20 disabled:opacity-50 text-sky-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {dailyPlanLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          ) : (
                            <CalendarClock className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          )}
                          <span>{dailyPlanLoading ? 'Planning...' : 'Plan Today'}</span>
                        </button>

                        {todayPendingTasks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setLightenDayOpen(true)}
                            title="Lighten today for tired or post-call days"
                            className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              todayAvailability.isPostCall ||
                              todayAvailability.shiftType === 'call_24h' ||
                              todayAvailability.shiftType === 'night'
                                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/22'
                                : 'border-slate-800 bg-slate-900/80 text-slate-200 hover:border-sky-400/45'
                            }`}
                          >
                            <Feather className="w-3.5 h-3.5 shrink-0" />
                            <span className="hidden sm:inline">Lighten</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Single Compact XP & Streak Strip (taps through to Profile Status) */}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileHubTab('status');
                        setActiveTab('profile');
                      }}
                      className="w-full text-left rounded-xl border border-slate-800/85 bg-[#080e1c] hover:border-sky-400/35 px-3.5 py-2.5 transition-colors cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-sky-300">
                            Lv. {levelProg.level}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="font-medium text-slate-200 truncate">
                            {rankInfo.rank}-Rank
                          </span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-300 font-mono">
                            <Flame className="w-3 h-3" />
                            {profile.currentStreak}d
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400 shrink-0">
                          <span className="font-mono text-[11px]">
                            {todayCompletedCount}/{todayAllTasks.length} done
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-400 transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(4, levelProg.progressPercent))}%` }}
                        />
                      </div>
                    </button>

                    {/* Optional Single Subtle Proactive AI Coach Nudge */}
                    {activeCoachNudge && (
                      <div className="rounded-xl border border-violet-500/30 bg-violet-500/8 px-3.5 py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                            <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                            <span className="truncate">{activeCoachNudge.title}</span>
                          </div>
                          <p className="text-xs text-slate-300 leading-snug">
                            {activeCoachNudge.observation}
                          </p>
                          <div className="flex items-center gap-2 pt-1">
                            {activeCoachNudge.fixAction ? (
                              <button
                                type="button"
                                onClick={() => void handleApplyCoachInsight(activeCoachNudge)}
                                className="min-h-[34px] px-3 rounded-lg bg-violet-400 hover:bg-violet-300 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                {activeCoachNudge.fixAction.label || 'Apply Fix'}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => {
                                setCoPilotInitialMode('coach');
                                setCoPilotOpen(true);
                              }}
                              className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-violet-200 hover:text-white transition-colors cursor-pointer"
                            >
                              View Coach
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label="Dismiss coach nudge"
                          onClick={() => {
                            setDismissedCoachDate(todayKey);
                            try {
                              localStorage.setItem('arise_coach_nudge_dismissed_v1', todayKey);
                            } catch {
                              // ignore
                            }
                          }}
                          className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-100 shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Mobile AI Daily Plan Card (when generated) */}
                    {dailyPlan && (
                      <div className="lg:hidden">
                        <TodayAiPlanCard
                          plan={dailyPlan}
                          tasks={tasks}
                          applied={dailyPlanApplied}
                          loading={dailyPlanLoading}
                          onApplyPlan={handleApplyDailyPlan}
                          onRegenerate={handleGenerateDailyPlan}
                          onDismiss={() => {
                            setDailyPlan(null);
                            try {
                              localStorage.removeItem('arise_today_ai_plan_v1');
                            } catch {
                              // ignore
                            }
                          }}
                        />
                      </div>
                    )}

                    {/* Main 2-Column Balanced Workspace (Desktop 8/4, Mobile pure single stack) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      <div className="lg:col-span-8 space-y-4 min-w-0">
                        {/* Quests vs Habits Sub-Tab Switcher inside Today */}
                        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800/80 pb-2">
                          <div role="tablist" aria-label="Today view mode" className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              role="tab"
                              aria-selected={todaySubTab === 'quests'}
                              onClick={() => setTodaySubTab('quests')}
                              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                todaySubTab === 'quests'
                                  ? 'bg-sky-500/18 text-sky-100 border border-sky-400/35'
                                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
                              }`}
                            >
                              Quests ({pendingMainQuests.length + pendingSideQuests.length})
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={todaySubTab === 'habits'}
                              onClick={() => setTodaySubTab('habits')}
                              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                todaySubTab === 'habits'
                                  ? 'bg-sky-500/18 text-sky-100 border border-sky-400/35'
                                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
                              }`}
                            >
                              Habits ({activeHabitsCount})
                            </button>
                          </div>

                          {todaySubTab === 'quests' && (
                            <div className="flex items-center gap-1.5 overflow-x-auto ios-scroll-strip max-w-full">
                              {dateTabs.map((dt) => {
                                const active = selectedDate === dt.key;
                                const count = tasks.filter(
                                  (t) => t.scheduledDate === dt.key && !t.completed
                                ).length;
                                return (
                                  <motion.button
                                    key={dt.key}
                                    type="button"
                                    whileTap={{ scale: 0.96 }}
                                    onClick={() => setSelectedDate(dt.key)}
                                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                                      active
                                        ? 'system-btn-primary font-semibold'
                                        : 'border border-slate-800/90 bg-[#080f1f]/90 text-slate-300 hover:border-sky-400/40'
                                    }`}
                                  >
                                    <span>
                                      {dt.dayShort}{' '}
                                      {dt.isToday
                                        ? ''
                                        : activeQuestWeekOffset > 0
                                          ? `${dt.monthShort} ${dt.dayNum}`
                                          : dt.dayNum}
                                    </span>
                                    {count > 0 && (
                                      <span
                                        className={`font-mono tabular-nums ${
                                          active ? 'text-slate-950 font-bold' : 'text-sky-300'
                                        }`}
                                      >
                                        {count}
                                      </span>
                                    )}
                                  </motion.button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {todaySubTab === 'quests' ? (
                          <QuestBoardSection
                            layoutIdPrefix="today-quests"
                            hideInlineAdd
                            profile={profile}
                            goals={goals}
                            pendingMainQuests={pendingMainQuests}
                            pendingSideQuests={pendingSideQuests}
                            completedTasks={completedSelectedTasks}
                            selectedDate={selectedDate}
                            todayKey={todayKey}
                            addQuestOpen={false}
                            onToggleAddQuest={() => setQuickAddOpen(true)}
                            quickQuestType={quickQuestType}
                            onChangeQuickQuestType={setQuickQuestType}
                            quickTaskTitle={quickTaskTitle}
                            onChangeQuickTaskTitle={setQuickTaskTitle}
                            quickTaskGoalId={quickTaskGoalId}
                            onChangeQuickTaskGoalId={setQuickTaskGoalId}
                            quickTaskDifficulty={quickTaskDifficulty}
                            onChangeQuickTaskDifficulty={setQuickTaskDifficulty}
                            quickTaskStat={quickTaskStat}
                            onChangeQuickTaskStat={setQuickTaskStat}
                            onSubmitQuickAdd={(e) => void handleQuickAddTask(e, selectedDate)}
                            onCompleteTask={handleCompleteTask}
                            onTogglePinTask={(t) => void handleTogglePinTask(t)}
                            onOpenSplitTask={(t) => setSplitTargetTask(t)}
                            onMarkTaskMissed={handleMarkTaskMissed}
                            onRescheduleTomorrow={(task) => {
                              const tomorrowKey = addDaysToDateKey(todayKey, 1);
                              if (isCloudMode && user) {
                                void rescheduleCloudTasks(user.uid, [
                                  { taskId: task.id, scheduledDate: tomorrowKey },
                                ]);
                              } else {
                                commitLocalSnapshot((prev) => ({
                                  ...prev,
                                  tasks: prev.tasks.map((t) =>
                                    t.id === task.id ? { ...t, scheduledDate: tomorrowKey } : t
                                  ),
                                }));
                              }
                              showToast('Rescheduled', `Moved "${task.title}" to tomorrow.`, 'info');
                            }}
                            onDeleteTask={handleDeleteTask}
                            onOpenPlanner={() => setPlannerOpen(true)}
                            getTaskQuestType={getTaskQuestType}
                            isPaired={isPaired}
                            partnerName={partnerName}
                            currentUid={user?.uid ?? null}
                            partnerUid={partnerUid}
                            quickQuestScope={quickQuestScope}
                            onChangeQuickQuestScope={setQuickQuestScope}
                            sharedQuestsForDate={sharedItems.filter(
                              (item) =>
                                (item.kind === 'shared_quest' ||
                                  (item.kind === 'assigned_quest' && item.assigneeUid === user?.uid)) &&
                                (!item.scheduledDate || item.scheduledDate === selectedDate)
                            )}
                            onCompleteSharedQuest={(item) => void handleCompleteSharedQuest(item)}
                            onDeleteSharedQuest={(itemId) => void handleDeleteSharedPartnerItem(itemId)}
                          />
                        ) : (
                          <RecurringHabitsModal
                            open
                            embedded
                            onClose={() => {}}
                            habits={habits}
                            tasks={tasks}
                            goals={goals}
                            rota={rota}
                            selectedDate={selectedDate}
                            todayKey={todayKey}
                            onSaveHabit={handleSaveHabit}
                            onDeleteHabit={handleDeleteHabit}
                            onCompleteHabitToday={handleCompleteHabitToday}
                            isPaired={isPaired}
                            partnerName={partnerName}
                            currentUid={user?.uid ?? null}
                            partnerUid={partnerUid}
                            sharedHabits={sharedItems.filter((item) => item.kind === 'shared_habit')}
                            onCreateSharedHabit={handleCreateSharedHabit}
                            onCompleteSharedHabitToday={handleCompleteSharedHabitToday}
                            onDeleteSharedHabit={handleDeleteSharedPartnerItem}
                          />
                        )}
                      </div>

                      {/* Desktop Clean Right Rail: AI Daily Plan & Quick AI Workflows */}
                      <aside className="hidden lg:block lg:col-span-4 space-y-4 sticky top-6">
                        {dailyPlan ? (
                          <TodayAiPlanCard
                            plan={dailyPlan}
                            tasks={tasks}
                            applied={dailyPlanApplied}
                            loading={dailyPlanLoading}
                            onApplyPlan={handleApplyDailyPlan}
                            onRegenerate={handleGenerateDailyPlan}
                            onDismiss={() => {
                              setDailyPlan(null);
                              try {
                                localStorage.removeItem('arise_today_ai_plan_v1');
                              } catch {
                                // ignore
                              }
                            }}
                          />
                        ) : (
                          <div className="rounded-2xl border border-slate-800/90 bg-[#080e1c] p-4 space-y-3">
                            <div className="flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-sky-300" />
                              <h2 className="text-sm font-semibold text-slate-100">
                                AI Assistant
                              </h2>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">
                              Schedule today around your shifts, optimize the next 2 weeks, or ask Co-Pilot to edit your quests and habits.
                            </p>
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() => void handleGenerateDailyPlan()}
                                disabled={dailyPlanLoading}
                                className="w-full min-h-[42px] px-3.5 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                              >
                                {dailyPlanLoading ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CalendarClock className="w-4 h-4" />
                                )}
                                <span>Plan Today Around Shift</span>
                              </button>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setAutoScheduleOpen(true)}
                                  className="min-h-[40px] px-3 rounded-xl border border-violet-400/35 bg-violet-500/10 hover:bg-violet-500/18 text-violet-100 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <Wand2 className="w-3.5 h-3.5 text-violet-300" />
                                  <span>Auto-Schedule</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCoPilotInitialMode('coach');
                                    setCoPilotOpen(true);
                                  }}
                                  className="min-h-[40px] px-3 rounded-xl border border-slate-700 bg-[#0b1222] hover:border-sky-400/40 text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                                  <span>Habit Coach</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Compact Next 3 Days Shift Capacity */}
                        <div className="rounded-2xl border border-slate-800/85 bg-[#080e1c] p-4 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-semibold text-slate-200">
                              Upcoming Capacity
                            </h3>
                            <button
                              type="button"
                              onClick={() => setActiveTab('calendar')}
                              className="text-[11px] font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                            >
                              Calendar
                            </button>
                          </div>
                          <div className="space-y-1.5">
                            {upcomingDays14.slice(0, 3).map((d) => (
                              <div
                                key={d.dateKey}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/75 bg-[#050912] px-3 py-2 text-xs tabular-nums"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-200 truncate">
                                    {d.dayLabel} · <span className="text-slate-400">{d.shiftLabel}</span>
                                  </p>
                                </div>
                                <span className="text-[11px] font-mono text-sky-300 shrink-0">
                                  {Math.round((d.freeMinutes / 60) * 10) / 10}h · {d.existingTaskCount}q
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </aside>
                    </div>
                  </motion.div>
                );
              })()}

        {/* TAB 2: DEDICATED FULL-VIEWPORT CALENDAR PAGE */}
        {activeTab === 'calendar' && (
          <motion.section
            key="tab-calendar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: tabEnterTransition }}
            exit={{ opacity: 0, transition: tabExitTransition }}
            className="w-full min-h-[calc(100dvh-76px)] md:min-h-[100dvh]"
          >
            <ShiftCalendarModal
              open
              embedded
              desktopTopRightClearance={calendarDesktopTopRightClearance}
              onClose={() => {}}
              todayKey={todayKey}
              rota={rota}
              selfName={profile.displayName}
              selfAvatarId={normalizeAvatarId(profile.avatarId)}
              partnerRota={partnerRota}
              partnerName={partnerName}
              partnerAvatarId={partnerMember?.avatarId}
              sharedQuests={sharedItems.filter(
                (item) =>
                  item.kind === 'shared_quest' ||
                  (item.kind === 'assigned_quest' && item.assigneeUid === user?.uid)
              )}
              currentUid={user?.uid ?? null}
              tasks={tasks}
              initialFocusDateKey={selectedDate}
              onOpenDayQuests={openDayQuestsFromCalendar}
              onOpenAutoSchedule={() => setAutoScheduleOpen(true)}
              onSaveRota={handleSaveRota}
            />
          </motion.section>
        )}

        {/* TAB 4: GOALS & PROGRESS BARS */}
        {activeTab === 'goals' && (
          <motion.section
            key="tab-goals"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: tabEnterTransition }}
            exit={{ opacity: 0, y: -6, transition: tabExitTransition }}
            className="max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-8 space-y-4 sm:space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-50 tracking-tight">
                  Goals
                </h1>
                <p className="text-sm text-slate-400 mt-0.5">
                  Track long-term goal completion bars and log real units done across broken-down daily quests.
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setPlannerOpen(true)}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl system-btn-primary font-semibold text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create Goal</span>
              </motion.button>
            </div>

            {isPaired && user && partnerUid && partnerName && (
              <SharedGoalsSection
                partnerName={partnerName}
                currentUid={user.uid}
                partnerUid={partnerUid}
                sharedGoals={sharedItems.filter((item) => item.kind === 'shared_goal')}
                onCreateSharedGoal={handleCreateSharedGoal}
                onLogSharedGoalProgress={handleLogSharedGoalProgress}
                onDeleteSharedGoal={handleDeleteSharedPartnerItem}
              />
            )}

            {goals.length === 0 ? (
              <div className="system-panel rounded-2xl p-10 text-center space-y-4">
                <Target className="w-8 h-8 text-purple-400 mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-slate-100">No Goals Active</h3>
                  <p className="text-sm text-slate-400 max-w-md mx-auto">
                    Add your desired goal and let the planner break it down into easy daily quests with XP rewards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPlannerOpen(true)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl system-btn-primary font-semibold text-sm transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create First Goal</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {goals.map((goal) => {
                  const goalTasks = [...tasks.filter((t) => t.goalId === goal.id)].sort((a, b) =>
                    a.scheduledDate.localeCompare(b.scheduledDate)
                  );
                  const totalCount = Math.max(goal.totalSteps, goalTasks.length, 1);
                  const doneCount = Math.max(
                    goal.completedSteps,
                    goalTasks.filter((t) => t.completed).length
                  );
                  const pct = Math.min(100, Math.round((doneCount / totalCount) * 100));
                  const upcomingTasks = goalTasks.filter((t) => !t.completed);
                  const immediateSteps = upcomingTasks.slice(0, 2);
                  const isScheduleExpanded = expandedGoalScheduleIds.includes(goal.id);

                  const formatGoalStepDate = (dateKey: string): string => {
                    if (dateKey === todayKey) return 'Today';
                    const dToday = new Date(`${todayKey}T00:00:00`);
                    const dTask = new Date(`${dateKey}T00:00:00`);
                    if (Number.isNaN(dTask.getTime())) return dateKey;
                    const diff = Math.round(
                      (dTask.getTime() - dToday.getTime()) / (1000 * 60 * 60 * 24)
                    );
                    if (diff === 1) return 'Tomorrow';
                    return dTask.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                  };

                  const groupedScheduleWeeks = (() => {
                    if (!isScheduleExpanded) return [];
                    const dToday = new Date(`${todayKey}T00:00:00`);
                    const groups = new Map<string, DailyTask[]>();
                    for (const st of upcomingTasks) {
                      const dTask = new Date(`${st.scheduledDate}T00:00:00`);
                      const diff = Number.isNaN(dTask.getTime())
                        ? 0
                        : Math.max(
                            0,
                            Math.round((dTask.getTime() - dToday.getTime()) / (1000 * 60 * 60 * 24))
                          );
                      const weekIdx = Math.floor(diff / 7) + 1;
                      const label = `Week ${weekIdx}`;
                      const arr = groups.get(label) ?? [];
                      arr.push(st);
                      groups.set(label, arr);
                    }
                    return Array.from(groups.entries());
                  })();

                  return (
                    <div
                      key={goal.id}
                      className={`system-panel rounded-2xl p-5 space-y-4 transition-opacity ${
                        goal.paused ? 'opacity-80 border-slate-700/80' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <p className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                            <span className="text-purple-300">{goal.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{goal.targetDays}d horizon</span>
                            {goal.paused && (
                              <span className="px-1.5 py-0.5 rounded border border-amber-400/40 bg-amber-950/40 text-[10px] font-mono uppercase text-amber-200">
                                Paused
                              </span>
                            )}
                          </p>
                          <h3 className="text-lg font-semibold text-slate-100">{goal.title}</h3>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleGoalPaused(goal)}
                            aria-label={goal.paused ? `Resume goal ${goal.title}` : `Pause goal ${goal.title}`}
                            title={goal.paused ? 'Resume goal' : 'Pause goal without losing history'}
                            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                              goal.paused
                                ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-300 hover:bg-emerald-900/45'
                                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-amber-300 hover:border-amber-500/40'
                            }`}
                          >
                            {goal.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGoal(goal.id)}
                            aria-label={`Delete goal ${goal.title}`}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">Step Completion</span>
                          <span className="font-mono tabular-nums text-sky-300 font-semibold">
                            {doneCount}/{totalCount} steps · {pct}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                          <div
                            className="h-full system-gradient-bar transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <GoalUnitProgressSection
                        goal={goal}
                        onUpdateUnits={handleUpdateGoalUnits}
                      />

                      {goal.paused ? (
                        <div className="rounded-xl border border-slate-700/80 bg-slate-950/55 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-300">
                            Paused — excluded from missed-quest warnings &amp; rebalancing. Completed history preserved.
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleToggleGoalPaused(goal)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-emerald-400/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-100 font-semibold transition-colors cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>Resume</span>
                          </button>
                        </div>
                      ) : (
                        goalTasks.some((t) => !t.completed && t.scheduledDate < todayKey) && (
                          <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-amber-200">
                              {goalTasks.filter((t) => !t.completed && t.scheduledDate < todayKey).length} missed step(s) delaying progress
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleRestructureGoalNow(goal.id)}
                              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100 font-semibold transition-colors cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Rebalance Plan</span>
                            </button>
                          </div>
                        )
                      )}

                      {upcomingTasks.length > 0 ? (
                        <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-slate-400">
                              {isScheduleExpanded ? 'Full Upcoming Schedule' : 'Next Up'}
                            </p>
                            {upcomingTasks.length > 2 && (
                              <button
                                type="button"
                                aria-expanded={isScheduleExpanded}
                                onClick={() =>
                                  setExpandedGoalScheduleIds((prev) =>
                                    prev.includes(goal.id)
                                      ? prev.filter((id) => id !== goal.id)
                                      : [...prev, goal.id]
                                  )
                                }
                                className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] px-2 -my-2 text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                              >
                                <span>
                                  {isScheduleExpanded
                                    ? 'Collapse schedule'
                                    : `View schedule (${upcomingTasks.length})`}
                                </span>
                                {isScheduleExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>

                          {!isScheduleExpanded ? (
                            <ul className="space-y-1.5">
                              {immediateSteps.map((st) => (
                                <li
                                  key={st.id}
                                  className="flex items-center justify-between gap-2 text-sm text-slate-200"
                                >
                                  <span className="truncate">{st.title}</span>
                                  <span className="font-mono tabular-nums text-xs text-purple-300 shrink-0">
                                    {formatGoalStepDate(st.scheduledDate)} · {st.difficulty}-Rank
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <div className="max-h-60 overflow-y-auto pr-1 space-y-3">
                              {groupedScheduleWeeks.map(([weekLabel, weekItems]) => (
                                <div key={weekLabel} className="space-y-1.5">
                                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                                    {weekLabel} · {weekItems.length}{' '}
                                    {weekItems.length === 1 ? 'quest' : 'quests'}
                                  </p>
                                  <ul className="space-y-1 border-l border-slate-800 pl-2.5">
                                    {weekItems.map((st) => (
                                      <li
                                        key={st.id}
                                        className="flex items-center justify-between gap-2 text-xs text-slate-200"
                                      >
                                        <span
                                          className={`truncate ${
                                            st.difficulty === 'S'
                                              ? 'text-purple-200 font-medium'
                                              : ''
                                          }`}
                                        >
                                          {st.title}
                                        </span>
                                        <span className="font-mono tabular-nums text-slate-400 shrink-0">
                                          {formatGoalStepDate(st.scheduledDate)} · {st.difficulty}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-sky-300 pt-2 border-t border-slate-800/80">
                          All scheduled steps completed.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>
        )}

        {/* TAB 5: REWARD SHOP */}
        {/* TAB: PARTNER HUB */}
        {activeTab === 'partner' && (
          <motion.section
            key="tab-partner"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: tabEnterTransition }}
            exit={{ opacity: 0, y: -6, transition: tabExitTransition }}
            className="max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-8"
          >
            <PartnerHubView
              isCloudSignedIn={isCloudMode}
              isAnonymousSession={isAnonymousSession}
              onStartLocally={handleStartLocallyInApp}
              onSignInWithGoogle={handleLoginGateGoogleSignIn}
              onSignInWithEmail={handleSignInWithEmail}
              onSignUpWithEmail={handleSignUpWithEmail}
              onLinkWithEmail={handleLinkWithEmail}
              onLinkWithGoogle={handleLinkWithGoogle}
              currentUid={user?.uid ?? null}
              partnership={partnership}
              partnerUid={partnerUid}
              partnerMember={partnerMember}
              sharedItems={sharedItems}
              activeInvite={activePartnerInvite}
              onGenerateInvite={handleGeneratePartnerInvite}
              onRevokeInvite={handleRevokePartnerInvite}
              onClaimInvite={handleClaimPartnerInvite}
              onEndPartnership={handleEndPartnership}
              onAssignQuestToPartner={handleAssignQuestToPartner}
              onDeleteSharedItem={handleDeleteSharedPartnerItem}
              onSavePartnerPenaltyBank={handleSavePartnerPenaltyBank}
              onSendLivePenaltyTask={handleSendLivePartnerPenaltyTask}
              onClearLivePenaltyTask={handleClearLivePartnerPenaltyTask}
              onNavigateTab={setActiveTab}
              myRota={rota}
              partnerRota={partnerRota}
            />
          </motion.section>
        )}

        {/* TAB 5: UNIFIED PROFILE HUB (Status, Rewards, Progression, Account, App Options) */}
        {activeTab === 'profile' && (
          <motion.div
            key="tab-profile"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: tabEnterTransition }}
            exit={{ opacity: 0, y: -6, transition: tabExitTransition }}
            className="max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-8 space-y-6"
          >
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-slate-50 tracking-tight">
                  Profile
                </h1>
                <p className="text-sm text-slate-400 mt-0.5">
                  Status, reward shop, progression records, account sync, and app options.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Profile Sections"
                className="flex items-center gap-1 sm:gap-2 overflow-x-auto ios-scroll-strip border-b border-slate-800/80 -mx-1 px-1"
              >
                {(
                  [
                    { id: 'status', label: 'Status' },
                    { id: 'rewards', label: 'Rewards' },
                    { id: 'progression', label: 'Progression' },
                    { id: 'account', label: 'Account' },
                    { id: 'options', label: 'App Options' },
                  ] as const
                ).map((tab) => {
                  const active = profileHubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setProfileHubTab(tab.id)}
                      className={`min-h-[42px] px-3 sm:px-4 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                        active
                          ? 'text-slate-50 font-semibold border-sky-400'
                          : 'text-slate-400 border-transparent hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {profileHubTab === 'status' && (
              <div className="space-y-6 pb-20 md:pb-8">
                <FullHunterCard
                  profile={profile}
                  tasks={tasks}
                  goals={goals}
                  todayCompletedCount={todayCompletedCount}
                  todayTotalCount={todayAllTasks.length}
                  isCloudMode={isCloudMode}
                  authReady={authReady}
                  aiInFlight={aiInFlight}
                  aiQuotaReached={aiQuotaReached}
                  pulsedStat={pulsedStat}
                  onOpenProfile={() => setProfileHubTab('account')}
                  onRequestBriefing={handleRequestBriefing}
                  onOpenEodCheckIn={handleQuickPushTest}
                  onRunMonthlyEvaluation={() => void handleRunMonthlyEvaluationManual()}
                  onSignIn={handleSignIn}
                  onOpenShare={() => setShareOpen(true)}
                  onEquipTitle={(newTitle) =>
                    void handleUpdateSettings({
                      displayName: profile.displayName,
                      equippedTitle: newTitle,
                      avatarId: normalizeAvatarId(profile.avatarId),
                      notificationPrefs: profile.notificationPrefs,
                    })
                  }
                  onOpenPenaltyModal={() => setPenaltyModalOpen(true)}
                />

                {/* Full RPG Dashboard consolidated cleanly inside Profile → Status */}
                <div className="space-y-5 pt-2 border-t border-slate-800/80">
                  <HunterCommandBanner
                    profile={profile}
                    aiInFlight={aiInFlight}
                    aiQuotaReached={aiQuotaReached}
                    onRequestBriefing={handleRequestBriefing}
                    onOpenNewGoal={() => setPlannerOpen(true)}
                    onOpenShare={() => setShareOpen(true)}
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
                    <div className="lg:col-span-7 space-y-4 sm:space-y-5">
                      <WeeklyBossCard
                        bossState={weeklyBossState}
                        onClaimReward={handleClaimWeeklyBossReward}
                      />

                      {isPaired && partnerName && (
                        <DuoBossCard
                          partnerName={partnerName}
                          selfName={profile.displayName}
                          selfDamage={weeklyBossState.damageDealt}
                          partnerStreak={partnerMember?.currentStreak ?? 0}
                          selfStreak={profile.currentStreak}
                          sharedCompletedCount={
                            sharedItems.filter(
                              (i) => user?.uid && i.memberProgress?.[user.uid]?.completed
                            ).length
                          }
                          sharedTotalCount={sharedItems.length}
                          onOpenPartnerHub={() => setActiveTab('partner')}
                        />
                      )}
                    </div>

                    <div className="lg:col-span-5 space-y-4 sm:space-y-5">
                      <DailyProgressPanel
                        completedCount={todayCompletedCount}
                        totalCount={todayAllTasks.length}
                        mainPendingCount={todayMainPending.length}
                        sidePendingCount={todaySidePending.length}
                        profile={profile}
                        todayAvailability={todayAvailability}
                        rotaSettings={rota.settings}
                        activeHabitsCount={activeHabitsCount}
                        onOpenCalendar={() => setActiveTab('calendar')}
                        onOpenHabits={() => {
                          setTodaySubTab('habits');
                          setActiveTab('today');
                        }}
                      />

                      <WeeklyActivityCard
                        profile={profile}
                        tasks={tasks}
                        todayKey={todayKey}
                      />
                    </div>
                  </div>

                  <CompactAttributesSummary
                    profile={profile}
                    pulsedStat={pulsedStat}
                    onOpenFullBreakdown={() => setProfileHubTab('progression')}
                  />

                  {(systemBriefing || briefingError) && (
                    <div
                      className={`rounded-2xl border px-4 py-3.5 flex items-start justify-between gap-3 text-sm ${
                        briefingError
                          ? 'border-rose-500/40 bg-rose-950/30 text-rose-100'
                          : 'border-sky-400/35 bg-sky-950/25 text-sky-50'
                      }`}
                    >
                      <div className="space-y-1 leading-relaxed">
                        <p>{briefingError || systemBriefing?.message}</p>
                        {systemBriefing?.focusQuestTitle && !briefingError && (
                          <p className="text-violet-300">
                            Target Quest:{' '}
                            <span className="text-slate-100">{systemBriefing.focusQuestTitle}</span>
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label="Dismiss System directive"
                        onClick={() => {
                          setSystemBriefing(null);
                          setBriefingError(null);
                        }}
                        className="min-w-[40px] min-h-[40px] -m-1.5 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {evaluations
                    .filter(
                      (ev) => ev.generatedDate === todayKey && !dismissedEvalIds.includes(ev.id)
                    )
                    .map((ev) =>
                      ev.type === 'monthly' ? (
                        <MonthlyStatusWindowCard
                          key={ev.id}
                          record={ev}
                          onAcceptBossQuest={handleAcceptEvaluationBossQuest}
                          onDismiss={() => setDismissedEvalIds((prev) => [...prev, ev.id])}
                        />
                      ) : (
                        <WeeklyEvaluationCard
                          key={ev.id}
                          record={ev}
                          onAcceptBossQuest={handleAcceptEvaluationBossQuest}
                          onDismiss={() => setDismissedEvalIds((prev) => [...prev, ev.id])}
                        />
                      )
                    )}
                </div>
              </div>
            )}

            {profileHubTab === 'rewards' && (
              <RewardShopView
                rewardPoints={profile.rewardPoints}
                streakShields={profile.streakShields}
                rewards={rewards}
                onRedeem={handleRedeemReward}
                onCreateReward={handleCreateReward}
                onDeleteReward={handleDeleteReward}
              />
            )}

            {profileHubTab !== 'status' && profileHubTab !== 'rewards' && (
              <ProfileBadgesView
                hideCategorySwitcher
                controlledCategory={
                  profileHubTab === 'progression'
                    ? 'progression'
                    : profileHubTab === 'account'
                      ? 'profile'
                      : 'settings'
                }
                mobileNavStyle={mobileNavStyle}
                onChangeMobileNavStyle={handleChangeMobileNavStyle}
                accentPalette={accentPalette}
                onChangeAccentPalette={handleChangeAccentPalette}
                sidebarAutoCollapse={sidebarAutoCollapse}
                onToggleSidebarAutoCollapse={toggleSidebarAutoCollapse}
                simpleDayView={effectiveSimpleDayView}
                onToggleSimpleDayView={handleToggleSimpleDayView}
                profile={profile}
                notificationPrefs={profile.notificationPrefs}
                pushSchedule={webPushSchedule}
                isCloudSignedIn={isCloudMode}
                isAnonymousSession={isAnonymousSession}
                userEmail={authUserEmail}
                onSignIn={handleSignIn}
                onStartLocally={handleStartLocallyInApp}
                onSignInWithEmail={handleSignInWithEmail}
                onSignUpWithEmail={handleSignUpWithEmail}
                onLinkWithEmail={handleLinkWithEmail}
                onLinkWithGoogle={handleLinkWithGoogle}
                onSignOut={handleSignOut}
                onUpdateSettings={handleUpdateSettings}
                onTriggerTestAlert={(t, d) => showToast(t, d, 'info')}
                onTriggerEodCheckIn={() => setEodModalOpen(true)}
                onResetProgress={handleResetProgress}
                onUpdatePartnerTaskBank={handleUpdatePartnerTaskBank}
                evaluations={evaluations}
                onRunMonthlyEvaluation={handleRunMonthlyEvaluationManual}
                onAcceptEvaluationBossQuest={handleAcceptEvaluationBossQuest}
                aiBusy={aiInFlight}
                lastAIProvider={lastAIProvider}
                aiQuota={aiQuota}
              />
            )}
          </motion.div>
        )}
            </AnimatePresence>
          </main>
        </motion.div>

      <GoalPlannerModal
        open={plannerOpen}
        onClose={() => setPlannerOpen(false)}
        aiBusy={aiInFlight}
        aiQuotaReached={aiQuotaReached}
        onPreparePlan={handlePrepareGoalPlan}
        onLookupQuestionBank={handleLookupQuestionBank}
        rota={rota}
        existingTasks={tasks}
        onOpenShiftCalendar={() => setShiftCalendarOpen(true)}
        onRequestBreakdown={handleRequestBreakdown}
        onSaveGoal={handleSaveGoal}
      />

      <ShiftCalendarModal
        open={shiftCalendarOpen}
        onClose={() => setShiftCalendarOpen(false)}
        todayKey={todayKey}
        rota={rota}
        selfName={profile.displayName}
        selfAvatarId={normalizeAvatarId(profile.avatarId)}
        partnerRota={partnerRota}
        partnerName={partnerName}
        partnerAvatarId={partnerMember?.avatarId}
        sharedQuests={sharedItems.filter(
          (item) =>
            item.kind === 'shared_quest' ||
            (item.kind === 'assigned_quest' && item.assigneeUid === user?.uid)
        )}
        currentUid={user?.uid ?? null}
        tasks={tasks}
        initialFocusDateKey={selectedDate}
        onOpenDayQuests={openDayQuestsFromCalendar}
        onOpenAutoSchedule={() => setAutoScheduleOpen(true)}
        onSaveRota={handleSaveRota}
      />

      <RecurringHabitsModal
        open={habitsModalOpen}
        onClose={() => setHabitsModalOpen(false)}
        habits={habits}
        tasks={tasks}
        goals={goals}
        rota={rota}
        selectedDate={selectedDate}
        todayKey={todayKey}
        onSaveHabit={handleSaveHabit}
        onDeleteHabit={handleDeleteHabit}
        onCompleteHabitToday={handleCompleteHabitToday}
        isPaired={isPaired}
        partnerName={partnerName}
        currentUid={user?.uid ?? null}
        partnerUid={partnerUid}
        sharedHabits={sharedItems.filter((item) => item.kind === 'shared_habit')}
        onCreateSharedHabit={handleCreateSharedHabit}
        onCompleteSharedHabitToday={handleCompleteSharedHabitToday}
        onDeleteSharedHabit={handleDeleteSharedPartnerItem}
      />

      <RebalanceProposalModal
        open={Boolean(rebalanceProposal)}
        proposal={rebalanceProposal}
        todayKey={todayKey}
        rotaSettings={rota.settings}
        onClose={() => setRebalanceProposal(null)}
        onApply={handleApplyRebalanceProposal}
      />

      <SocialShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        profile={profile}
        isCloudSignedIn={isCloudMode}
        onPublishCard={handlePublishCard}
      />

      <EndOfDayCheckInModal
        open={eodModalOpen}
        onClose={() => setEodModalOpen(false)}
        todayKey={todayKey}
        todayTasks={todayAllTasks}
        overdueGoalTasks={getOverdueGoalTasks(tasks, goals, todayKey)}
        goals={goals}
        currentStreak={profile.currentStreak}
        streakShields={profile.streakShields}
        isPenaltyActive={Boolean(profile.penalty?.active)}
        aiBusy={aiInFlight}
        aiQuotaReached={aiQuotaReached}
        onRequestEvaluation={handleRequestEvaluation}
        onCompleteTask={handleCompleteTask}
        onShiftTask={handleShiftTask}
        onShiftTasksBulk={handleShiftTasksBulk}
        onOpenSplitTask={(t) => setSplitTargetTask(t)}
      />

      <SplitOrExtendTaskModal
        task={splitTargetTask}
        parentGoal={
          splitTargetTask ? goals.find((g) => g.id === splitTargetTask.goalId) : undefined
        }
        todayKey={todayKey}
        currentStreak={profile.currentStreak}
        isPenaltyActive={Boolean(profile.penalty?.active)}
        onClose={() => setSplitTargetTask(null)}
        onSplitTask={handleSplitTask}
        onExtendTask={handleExtendTask}
      />

      <PenaltyModal
        open={penaltyModalOpen}
        penalty={profile.penalty}
        currentXp={profile.totalXp}
        partnerTaskBank={effectivePenaltyPartnerBank}
        partnerName={partnerName}
        livePartnerTask={livePartnerPenaltyTask}
        isPartnerCuratedBank={isPaired && partnerCuratedPenaltyBank.length > 0}
        dimensionSecondsLeft={dimensionSecondsLeft}
        aiBusy={aiInFlight}
        aiQuotaReached={aiQuotaReached}
        onRequestPenaltyDirective={handleRequestPenaltyDirective}
        onGenerateSystemTask={handleGenerateDimensionSystemTask}
        onDrawPartnerTask={handleDrawPartnerTask}
        onClose={() => setPenaltyModalOpen(false)}
        onChooseDeductXp={handleChooseDeductXp}
        onChoosePenaltyDimension={handleChoosePenaltyDimension}
        onCompleteDimensionTask={handleCompleteDimensionTask}
        onAbandonDimension={handleAbandonDimension}
      />

      <LightenDayModal
        open={lightenDayOpen}
        onClose={() => setLightenDayOpen(false)}
        todayKey={todayKey}
        pendingTasks={todayPendingTasks}
        allTasks={tasks}
        rota={rota}
        defaultEnergy={
          todayAvailability.isPostCall || todayAvailability.shiftType === 'call_24h'
            ? 'post_call'
            : 'exhausted'
        }
        uid={user?.uid}
        onApplyPlan={handleApplyLightenDay}
        onQuotaUpdated={(snap) =>
          setAiQuota((prev) => ({
            ...prev,
            quotaUsed: snap.quotaUsed,
            quotaRemaining: snap.quotaRemaining,
            dailyLimit: snap.dailyLimit,
          }))
        }
      />

      {/* Global Thumb-Zone Floating AI Co-Pilot & Quick-Add Controls */}
      {!quickAddOpen &&
        !coPilotOpen &&
        !plannerOpen &&
        !lightenDayOpen &&
        !autoScheduleOpen &&
        !shiftCalendarOpen &&
        !eodModalOpen &&
        !penaltyModalOpen && (
          <>
            {/* Mobile Floating Orb / Capsule mode: stay hidden until the orb is pressed, then slide out from its left side */}
            {(mobileNavStyle === 'floating-orb' || mobileNavStyle === 'floating-capsule') && (
              <AnimatePresence>
                {mobileNavOpen && (
                  <motion.div
                    key="orb-side-actions"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className={`md:hidden fixed z-50 flex items-center gap-2.5 ${
                      mobileNavStyle === 'floating-orb' ? 'h-[58px]' : 'h-11'
                    }`}
                    style={{
                      right: mobileNavStyle === 'floating-orb' ? '86px' : '124px',
                      bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
                    }}
                  >
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, x: 56, scale: 0.72 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 42, scale: 0.76 }}
                      transition={{ type: 'spring', stiffness: 440, damping: 32, delay: 0.05 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        setMobileNavOpen(false);
                        setCoPilotInitialMode('chat');
                        setCoPilotOpen(true);
                      }}
                      aria-label="Open AI Co-Pilot"
                      className="min-h-[48px] px-3.5 rounded-2xl border border-violet-400/45 bg-[#0c1226]/95 backdrop-blur-md hover:border-violet-300/70 text-violet-100 shadow-[0_12px_30px_rgba(0,0,0,0.6)] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-violet-300" />
                      <span>AI</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      initial={{ opacity: 0, x: 34, scale: 0.72 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 26, scale: 0.76 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 32, delay: 0.01 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        setMobileNavOpen(false);
                        setQuickAddOpen(true);
                      }}
                      aria-label="Quick add quest, habit, or goal"
                      className="w-[52px] h-[52px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 shadow-[0_12px_30px_rgba(56,189,248,0.38)] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-6 h-6 stroke-[2.5]" />
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {/* Desktop (and Mobile Bottom-Bar mode without orb): keep corner controls visible */}
            <div
              className={`${
                mobileNavStyle === 'bottom-bar' ? 'flex' : 'hidden md:flex'
              } fixed bottom-[78px] right-3.5 md:bottom-6 md:right-6 z-40 items-center gap-2.5`}
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  setCoPilotInitialMode('chat');
                  setCoPilotOpen(true);
                }}
                aria-label="Open AI Co-Pilot"
                className="min-h-[48px] px-3.5 rounded-2xl border border-violet-400/45 bg-[#0c1226]/95 backdrop-blur-md hover:border-violet-300/70 text-violet-100 shadow-[0_12px_30px_rgba(0,0,0,0.6)] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-violet-300" />
                <span>AI</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setQuickAddOpen(true)}
                aria-label="Quick add quest, habit, or goal"
                className="w-[52px] h-[52px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 shadow-[0_12px_30px_rgba(56,189,248,0.38)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="w-6 h-6 stroke-[2.5]" />
              </motion.button>
            </div>
          </>
        )}

      <QuickAddSheet
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        todayKey={todayKey}
        selectedDate={selectedDate}
        activeGoalTitles={goals.filter((g) => !g.paused && !g.completedAt).map((g) => g.title)}
        hasPartner={isPaired}
        partnerName={partnerName}
        uid={user?.uid}
        onQuickAddQuest={handleQuickAddQuestFromBar}
        onQuickAddHabit={handleQuickAddHabitFromBar}
        onQuickAddGoal={handleQuickAddGoalFromBar}
        onApplySmartCapture={handleApplySmartCapture}
        onQuotaUpdated={(snap) =>
          setAiQuota((prev) => ({
            ...prev,
            quotaUsed: snap.quotaUsed,
            quotaRemaining: snap.quotaRemaining,
            dailyLimit: snap.dailyLimit,
          }))
        }
      />

      <AICoPilotDrawer
        open={coPilotOpen}
        onClose={() => setCoPilotOpen(false)}
        context={coPilotLiveContext}
        uid={user?.uid}
        initialMode={coPilotInitialMode}
        initialPrompt={coPilotInitialPrompt}
        onConsumeInitialPrompt={() => setCoPilotInitialPrompt(null)}
        onExecuteActions={handleExecuteCoPilotActions}
        onTriggerDailyPlan={() => {
          setActiveTab('today');
          void handleGenerateDailyPlan();
        }}
        onTriggerAutoSchedule={() => setAutoScheduleOpen(true)}
        onTriggerLightenDay={() => setLightenDayOpen(true)}
        coachInsights={coachInsights}
        coachLoading={coachLoading}
        onRefreshCoachInsights={handleRefreshCoachInsights}
        onApplyCoachInsight={handleApplyCoachInsight}
        appliedInsightIds={appliedCoachInsightIds}
        onQuotaUpdated={(snap) =>
          setAiQuota((prev) => ({
            ...prev,
            quotaUsed: snap.quotaUsed,
            quotaRemaining: snap.quotaRemaining,
            dailyLimit: snap.dailyLimit,
          }))
        }
      />

      <AIAutoScheduleModal
        open={autoScheduleOpen}
        onClose={() => setAutoScheduleOpen(false)}
        todayKey={todayKey}
        tasks={tasks}
        goals={goals}
        upcomingDays={upcomingDays14}
        uid={user?.uid}
        onApplyMoves={handleApplyAutoScheduleMoves}
        onQuotaUpdated={(snap) =>
          setAiQuota((prev) => ({
            ...prev,
            quotaUsed: snap.quotaUsed,
            quotaRemaining: snap.quotaRemaining,
            dailyLimit: snap.dailyLimit,
          }))
        }
      />

      <OfflineIndicator />
      <SystemNotificationHost />
      </div>
    </MotionConfig>
  );
}
