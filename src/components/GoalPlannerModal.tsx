import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { drawerSpring, gentleFade } from '../lib/motionPresets';
import { IconActionButton, TactileButton } from './MotionPrimitives';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  DailyTask,
  DIFFICULTY_TABLE,
  getLocalDateKey,
  Goal,
  TaskDifficulty,
} from '../lib/systemEngine';
import {
  buildRotaSummaryForAI,
  createDefaultShiftRotaState,
  scheduleGoalTasksWithRota,
  getShiftAccentStyles,
  resolveShiftDef,
  SHIFT_META,
  ShiftRotaState,
} from '../lib/shiftRotaEngine';
import { formatShortDateLabel } from '../lib/goalRescheduleUtils';
import {
  BreakdownResultPayload,
  getGoalRegenRemaining,
} from '../lib/aiClient';
import {
  buildDeterministicClarifyQuestions,
  buildUnitBasedPlan,
  ClarifyQuestion,
  computeGoalPaceMath,
  computePhaseTimelineInfo,
  computeSolveDaysCount,
  detectGoalBreakdownMode,
  expandPhasesToFullTimeline,
  extractNamedQuestionBank,
  extractUserTypedQuantity,
  formatPhaseSpanLabel,
  GoalFactAssumption,
  GroundedSourceLink,
  parsePastedOutline,
  parseStudyDaysFromAnswers,
  PlanProvenance,
  POPULAR_QUESTION_BANKS,
  QuestionBankApproach,
  recalculateQuestsFromMath,
  singularizeUnit,
} from '../lib/goalPlannerUtils';

export interface PlannedStep {
  id: string;
  title: string;
  dailyActions?: string[];
  minutes: number;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A';
  dayOffset: number;
}

export interface PlannedBossMilestone {
  title: string;
  minutes: number;
  dayOffset: number;
}

export interface PreparedGoalPlanPayload {
  questions: ClarifyQuestion[];
  fallbackQuestionsUsed: boolean;
  clarifyDiagnostic?: string;
  fact: GoalFactAssumption | null;
  sources: GroundedSourceLink[];
  outlineItems: string[];
  lookupStatus: 'verified' | 'user_outline' | 'estimated' | 'unavailable' | 'skipped' | 'lookup_cap_reached';
  lookupDiagnostic?: string;
  provenance: PlanProvenance;
}

interface GoalPlannerModalProps {
  open: boolean;
  onClose: () => void;
  aiBusy: boolean;
  aiQuotaReached: boolean;
  onPreparePlan: (params: {
    goalTitle: string;
    category: Goal['category'];
    targetDays: number;
    pastedOutlineItems: string[];
    onPhaseChange?: (phase: 'clarify' | 'lookup') => void;
  }) => Promise<PreparedGoalPlanPayload>;
  onLookupQuestionBank?: (params: {
    bankName: string;
    goalTitle: string;
  }) => Promise<{
    status: PreparedGoalPlanPayload['lookupStatus'];
    diagnostic?: string;
    fact: GoalFactAssumption | null;
    sources: GroundedSourceLink[];
    outlineItems: string[];
  }>;
  rota?: ShiftRotaState;
  existingTasks?: DailyTask[];
  onOpenShiftCalendar?: () => void;
  onRequestBreakdown: (params: {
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
  }) => Promise<BreakdownResultPayload>;
  onSaveGoal: (
    goal: {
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
  ) => Promise<void>;
}

const CATEGORIES: Goal['category'][] = [
  'Fitness',
  'Career',
  'Skill',
  'Mindset',
  'Finance',
  'Creative',
];

const REGULAR_RANKS: Array<'E' | 'D' | 'C' | 'B' | 'A'> = ['E', 'D', 'C', 'B', 'A'];
const DAILY_MINUTE_OPTIONS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180];
const DEADLINE_PRESETS = [14, 30, 60, 90, 120];
const STUDY_DAYS_OPTIONS = [3, 4, 5, 6, 7];

function getDefaultDeadlineKey(daysAhead = 14): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return getLocalDateKey(d);
}

function getMinDeadlineKey(): string {
  return getDefaultDeadlineKey(1);
}

function computeDaysUntilDeadline(deadlineKey: string): number {
  const today = new Date(`${getLocalDateKey()}T00:00:00`);
  const target = new Date(`${deadlineKey}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 14;
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.min(365, Math.max(1, diffDays));
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function formatDayOptionLabel(offset: number): string {
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  return `Day ${offset + 1}`;
}

export const GoalPlannerModal: React.FC<GoalPlannerModalProps> = ({
  open,
  onClose,
  aiBusy,
  aiQuotaReached,
  onPreparePlan,
  onLookupQuestionBank,
  rota,
  existingTasks,
  onOpenShiftCalendar,
  onRequestBreakdown,
  onSaveGoal,
}) => {
  const [plannerMode, setPlannerMode] = useState<'fast' | 'study'>('fast');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [appliedTweaks, setAppliedTweaks] = useState<string[]>([]);

  // Step 1 fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Goal['category']>('Skill');
  const [deadline, setDeadline] = useState<string>(() => getDefaultDeadlineKey(30));
  const [dailyMinutes, setDailyMinutes] = useState<number>(30);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedOutlineRaw, setPastedOutlineRaw] = useState('');

  // Step 2 tailoring state
  const [clarifyQuestions, setClarifyQuestions] = useState<ClarifyQuestion[]>([]);
  const [clarifyAnswers, setClarifyAnswers] = useState<Record<string, string>>({});
  const [clarifyNote, setClarifyNote] = useState<string | null>(null);
  const [lookupStatus, setLookupStatus] = useState<PreparedGoalPlanPayload['lookupStatus'] | null>(null);
  const [lookupDiagnostic, setLookupDiagnostic] = useState<string | null>(null);
  const [verifiedSources, setVerifiedSources] = useState<GroundedSourceLink[]>([]);
  const [outlineItems, setOutlineItems] = useState<string[]>([]);
  const [showOutlinePreview, setShowOutlinePreview] = useState(false);
  const [showInlinePaste, setShowInlinePaste] = useState(false);
  const [planProvenance, setPlanProvenance] = useState<PlanProvenance>('unit_only');
  const [usedBackupProvider, setUsedBackupProvider] = useState(false);

  // Question bank & daily split state
  const [questionBankName, setQuestionBankName] = useState<string>('');
  const [qbankBankConfirmed, setQbankBankConfirmed] = useState<boolean>(false);
  const [qbankLookupLoading, setQbankLookupLoading] = useState<boolean>(false);
  const [qbankCustomInput, setQbankCustomInput] = useState<string>('');
  const [qbankApproach, setQbankApproach] = useState<QuestionBankApproach>('randomized');
  const [selectedSystems, setSelectedSystems] = useState<Array<{ name: string; included: boolean }>>([]);
  const [newSystemInput, setNewSystemInput] = useState<string>('');
  const [dailySessionsPerDay, setDailySessionsPerDay] = useState<number>(1);

  // Scope numbers
  const [factAssumption, setFactAssumption] = useState<GoalFactAssumption | null>(null);
  const [factForGoal, setFactForGoal] = useState<string | null>(null);
  const [unitsInput, setUnitsInput] = useState<string>('');
  const [completedInput, setCompletedInput] = useState<string>('0');
  const [minsPerUnitInput, setMinsPerUnitInput] = useState<string>('');
  const [alreadyCompleted, setAlreadyCompleted] = useState<number>(0);
  const [studyDaysPerWeek, setStudyDaysPerWeek] = useState<number>(7);
  const [baselineEffortMinutes, setBaselineEffortMinutes] = useState<number | null>(null);

  // Step 3 preview state
  const [steps, setSteps] = useState<PlannedStep[]>([]);
  const [bossMilestone, setBossMilestone] = useState<PlannedBossMilestone | null>(null);
  const [generatedForGoal, setGeneratedForGoal] = useState<string | null>(null);
  const [regenRemainingOverride, setRegenRemainingOverride] = useState<number | null>(null);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [expandAllDays, setExpandAllDays] = useState(true);
  const [expandedPhaseIds, setExpandedPhaseIds] = useState<string[]>([]);

  // Status state
  const [generationPhase, setGenerationPhase] = useState<'idle' | 'clarify' | 'lookup' | 'plan'>('idle');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const targetDays = useMemo(() => computeDaysUntilDeadline(deadline), [deadline]);
  const normalizedTitle = title.trim().toLowerCase();
  const parsedPastedOutline = useMemo(
    () => parsePastedOutline(pastedOutlineRaw),
    [pastedOutlineRaw]
  );

  const rawGoalMode = useMemo(
    () => detectGoalBreakdownMode(title, factForGoal === normalizedTitle ? factAssumption : null),
    [title, factAssumption, factForGoal, normalizedTitle]
  );

  const includedSystems = useMemo(
    () => selectedSystems.filter((s) => s.included).map((s) => s.name),
    [selectedSystems]
  );

  const effectiveOutlineItems = useMemo(() => {
    if (rawGoalMode === 'question_bank') {
      if (qbankApproach === 'randomized') return [];
      if (includedSystems.length > 0) return includedSystems;
      if (parsedPastedOutline.length > 0) return parsedPastedOutline;
      return outlineItems;
    }
    if (parsedPastedOutline.length > 0) return parsedPastedOutline;
    return outlineItems;
  }, [rawGoalMode, qbankApproach, includedSystems, parsedPastedOutline, outlineItems]);

  const activeFact = useMemo(() => {
    if (!factAssumption || factForGoal !== normalizedTitle) return null;
    return {
      ...factAssumption,
      already_completed: alreadyCompleted,
      study_days_per_week: studyDaysPerWeek,
      ...(effectiveOutlineItems.length > 0 ? { outline_items: effectiveOutlineItems } : {}),
    };
  }, [factAssumption, factForGoal, normalizedTitle, alreadyCompleted, studyDaysPerWeek, effectiveOutlineItems]);

  const hasGeneratedCurrentGoal =
    Boolean(normalizedTitle) && generatedForGoal === normalizedTitle && steps.length > 0;

  const storedRegenRemaining = normalizedTitle ? getGoalRegenRemaining(normalizedTitle) : 1;
  const regenRemaining =
    regenRemainingOverride !== null && generatedForGoal === normalizedTitle
      ? Math.min(storedRegenRemaining, regenRemainingOverride)
      : storedRegenRemaining;

  const paceMath = useMemo(() => {
    if (!activeFact) return null;
    return computeGoalPaceMath({
      totalUnits: activeFact.total_units,
      minutesPerUnit: activeFact.typical_minutes_per_unit,
      dailyMinutes,
      targetDays,
      alreadyCompleted,
      studyDaysPerWeek,
    });
  }, [activeFact, dailyMinutes, targetDays, alreadyCompleted, studyDaysPerWeek]);

  const goalMode = useMemo(
    () => detectGoalBreakdownMode(title, activeFact),
    [title, activeFact]
  );

  const effectiveDailyUnits = useMemo(() => {
    if (!paceMath) return 0;
    if (goalMode === 'question_bank' && paceMath.activeDays >= 10) {
      return Math.max(
        1,
        Math.round(paceMath.remainingUnits / computeSolveDaysCount(paceMath.activeDays, goalMode))
      );
    }
    return Math.max(1, Math.round(paceMath.requiredUnitsPerDay));
  }, [paceMath, goalMode]);

  const effectiveDailyMinutes = useMemo(() => {
    if (!activeFact || !paceMath) return 0;
    return Math.max(1, Math.ceil(effectiveDailyUnits * activeFact.typical_minutes_per_unit));
  }, [activeFact, paceMath, effectiveDailyUnits]);

  const isHeavyDailyLoad = Boolean(
    activeFact &&
      paceMath &&
      (effectiveDailyMinutes > dailyMinutes ||
        (goalMode === 'question_bank' && effectiveDailyUnits >= 50))
  );

  const recommendedDailyMinutes = useMemo(() => {
    if (!effectiveDailyMinutes) return dailyMinutes;
    const match = DAILY_MINUTE_OPTIONS.find((m) => m >= effectiveDailyMinutes);
    return match ?? Math.min(180, Math.ceil(effectiveDailyMinutes / 15) * 15);
  }, [effectiveDailyMinutes, dailyMinutes]);

  const phaseRanges = useMemo(
    () => computePhaseTimelineInfo(steps.length, targetDays, activeFact, title),
    [steps.length, targetDays, activeFact, title]
  );

  const expandedSchedule = useMemo(
    () =>
      expandPhasesToFullTimeline({
        goalTitle: title,
        phases: steps,
        bossMilestone,
        targetDays,
        fact: activeFact,
        expandAllDays,
        outlineItems: effectiveOutlineItems,
        sessionsPerDay: dailySessionsPerDay,
        qbankApproach: goalMode === 'question_bank' ? qbankApproach : undefined,
      }),
    [
      title,
      steps,
      bossMilestone,
      targetDays,
      activeFact,
      expandAllDays,
      effectiveOutlineItems,
      dailySessionsPerDay,
      goalMode,
      qbankApproach,
    ]
  );

  const activeRota = useMemo(() => rota ?? createDefaultShiftRotaState(), [rota]);
  const todayKeyLocal = getLocalDateKey();

  const rotaPreviewSchedule = useMemo(() => {
    // Estimate realistic doing + review minutes per task (adds ~25% review buffer for non-light/non-reading tasks)
    const inputs = expandedSchedule.map((q, idx) => {
      const baseMin = Math.max(10, Math.round(q.minutes || dailyMinutes || 30));
      const isLight = !q.isBoss && (q.difficulty === 'E' || q.difficulty === 'D');
      const reviewFraction = q.isBoss ? 0.2 : isLight ? 0.15 : 0.25;
      const doingMinutes = Math.max(5, Math.round(baseMin * (1 - reviewFraction)));
      const reviewMinutes = Math.max(0, baseMin - doingMinutes);
      return {
        id: `preview_${idx}_${q.phaseIndex}`,
        title: q.title,
        difficulty: q.difficulty,
        doingMinutes,
        reviewMinutes,
        canSplit: !q.isBoss,
        isLightReview: isLight || /^review/i.test(q.title),
        isBoss: Boolean(q.isBoss),
        orderIndex: idx,
        phaseIndex: q.phaseIndex,
      };
    });

    return scheduleGoalTasksWithRota({
      tasks: inputs,
      startDateKey: todayKeyLocal,
      targetDays,
      rota: activeRota,
      existingTasks: existingTasks ?? [],
    });
  }, [expandedSchedule, dailyMinutes, todayKeyLocal, targetDays, activeRota, existingTasks]);

  const rotaHorizonSummary = useMemo(() => {
    const emptyCheck = scheduleGoalTasksWithRota({
      tasks: [],
      startDateKey: todayKeyLocal,
      targetDays,
      rota: activeRota,
      existingTasks: existingTasks ?? [],
    });
    const estRequiredMin = activeFact && paceMath
      ? Math.round(paceMath.remainingUnits * activeFact.typical_minutes_per_unit * 1.2)
      : targetDays * dailyMinutes;
    return {
      shiftCounts: emptyCheck.shiftCounts,
      totalAvailableMinutes: emptyCheck.totalAvailableMinutes,
      estRequiredMin,
    };
  }, [todayKeyLocal, targetDays, activeRota, existingTasks, activeFact, paceMath, dailyMinutes]);

  const visibleClarifyQuestions = useMemo(() => {
    if (goalMode !== 'question_bank') return clarifyQuestions;
    // Avoid duplicating randomized vs system-by-system inside the generic quick-tap card
    return clarifyQuestions.filter(
      (q) => !/\b(?:random(?:ized|ly)?|system[- ]by[- ]system|topic[- ]by[- ]topic)\b/i.test(
        `${q.question} ${q.options.join(' ')}`
      )
    );
  }, [goalMode, clarifyQuestions]);

  const dayOptions = useMemo(() => {
    const maxNeeded = Math.max(
      targetDays - 1,
      bossMilestone?.dayOffset ?? 0,
      ...steps.map((s) => s.dayOffset)
    );
    const capped = Math.min(365, Math.max(6, maxNeeded));
    const list: number[] = [];
    for (let i = 0; i <= Math.min(capped, 60); i++) {
      list.push(i);
    }
    if (targetDays - 1 > 60 && !list.includes(targetDays - 1)) {
      list.push(targetDays - 1);
    }
    if (bossMilestone && bossMilestone.dayOffset > 60 && !list.includes(bossMilestone.dayOffset)) {
      list.push(bossMilestone.dayOffset);
    }
    for (const s of steps) {
      if (s.dayOffset > 60 && !list.includes(s.dayOffset)) {
        list.push(s.dayOffset);
      }
    }
    return list.sort((a, b) => a - b);
  }, [targetDays, bossMilestone, steps]);

  if (!open) return null;

  const isDisabled = isGenerating || aiBusy;
  const isRegenBlocked = hasGeneratedCurrentGoal && regenRemaining <= 0;

  const resetAllState = () => {
    setWizardStep(1);
    setTitle('');
    setCategory('Skill');
    setDeadline(getDefaultDeadlineKey(30));
    setDailyMinutes(30);
    setShowPasteBox(false);
    setPastedOutlineRaw('');
    setClarifyQuestions([]);
    setClarifyAnswers({});
    setClarifyNote(null);
    setLookupStatus(null);
    setLookupDiagnostic(null);
    setVerifiedSources([]);
    setOutlineItems([]);
    setShowOutlinePreview(false);
    setShowInlinePaste(false);
    setPlanProvenance('unit_only');
    setUsedBackupProvider(false);
    setQuestionBankName('');
    setQbankBankConfirmed(false);
    setQbankLookupLoading(false);
    setQbankCustomInput('');
    setQbankApproach('randomized');
    setSelectedSystems([]);
    setNewSystemInput('');
    setDailySessionsPerDay(1);
    setFactAssumption(null);
    setFactForGoal(null);
    setUnitsInput('');
    setCompletedInput('0');
    setMinsPerUnitInput('');
    setAlreadyCompleted(0);
    setStudyDaysPerWeek(7);
    setBaselineEffortMinutes(null);
    setSteps([]);
    setBossMilestone(null);
    setExpandAllDays(true);
    setExpandedPhaseIds([]);
    setGeneratedForGoal(null);
    setRegenRemainingOverride(null);
    setSystemNotice(null);
    setGenerationPhase('idle');
    setErrorMsg(null);
  };

  const handleClose = () => {
    onClose();
  };

  const syncFactInputs = (fact: GoalFactAssumption, forGoalTitle: string) => {
    setFactAssumption(fact);
    setFactForGoal(forGoalTitle.toLowerCase());
    setUnitsInput(String(fact.total_units));
    setMinsPerUnitInput(String(fact.typical_minutes_per_unit));
    const initialDone = fact.already_completed ?? 0;
    setAlreadyCompleted(initialDone);
    setCompletedInput(String(initialDone));
    if (fact.study_days_per_week) {
      setStudyDaysPerWeek(fact.study_days_per_week);
    }
    setBaselineEffortMinutes(
      Math.max(1, Math.max(0.1, fact.total_units - initialDone) * fact.typical_minutes_per_unit)
    );
  };

  const applyCodeMathRecalculation = (opts: {
    nextTargetDays: number;
    nextDailyMinutes: number;
    prevDailyMinutes?: number;
    nextTotalUnits?: number;
    nextMinsPerUnit?: number;
    nextCompleted?: number;
  }) => {
    if (steps.length === 0) return;
    let effortRatio = 1;
    if (
      baselineEffortMinutes &&
      baselineEffortMinutes > 0 &&
      typeof opts.nextTotalUnits === 'number' &&
      typeof opts.nextMinsPerUnit === 'number'
    ) {
      const rem = Math.max(0.1, opts.nextTotalUnits - (opts.nextCompleted ?? alreadyCompleted));
      const nextEffort = Math.max(1, rem * opts.nextMinsPerUnit);
      effortRatio = Math.min(2.5, Math.max(0.4, nextEffort / baselineEffortMinutes));
    }
    const recalculated = recalculateQuestsFromMath({
      steps,
      bossMilestone,
      targetDays: opts.nextTargetDays,
      dailyMinutes: opts.nextDailyMinutes,
      prevDailyMinutes: opts.prevDailyMinutes,
      effortRatio,
    });
    setSteps(recalculated.steps);
    setBossMilestone(recalculated.bossMilestone);
  };

  const handleDeadlineChange = (nextDeadline: string) => {
    const resolved = nextDeadline || getDefaultDeadlineKey(14);
    setDeadline(resolved);
    const nextDays = computeDaysUntilDeadline(resolved);
    applyCodeMathRecalculation({
      nextTargetDays: nextDays,
      nextDailyMinutes: dailyMinutes,
      nextTotalUnits: activeFact?.total_units,
      nextMinsPerUnit: activeFact?.typical_minutes_per_unit,
    });
  };

  const handleDailyMinutesChange = (nextDaily: number) => {
    const prevDaily = dailyMinutes;
    setDailyMinutes(nextDaily);
    applyCodeMathRecalculation({
      nextTargetDays: targetDays,
      nextDailyMinutes: nextDaily,
      prevDailyMinutes: prevDaily,
      nextTotalUnits: activeFact?.total_units,
      nextMinsPerUnit: activeFact?.typical_minutes_per_unit,
    });
  };

  const handleUpdateFactNumber = (
    field: 'total_units' | 'typical_minutes_per_unit' | 'already_completed',
    rawValue: string
  ) => {
    if (field === 'total_units') {
      setUnitsInput(rawValue);
    } else if (field === 'typical_minutes_per_unit') {
      setMinsPerUnitInput(rawValue);
    } else {
      setCompletedInput(rawValue);
    }
    if (rawValue.trim() === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;

    if (field === 'already_completed') {
      if (parsed < 0) return;
      const maxDone = activeFact ? Math.max(0, activeFact.total_units - 0.1) : 49999;
      const clampedDone = Math.min(maxDone, Math.round(parsed * 100) / 100);
      setAlreadyCompleted(clampedDone);
      applyCodeMathRecalculation({
        nextTargetDays: targetDays,
        nextDailyMinutes: dailyMinutes,
        nextTotalUnits: activeFact?.total_units,
        nextMinsPerUnit: activeFact?.typical_minutes_per_unit,
        nextCompleted: clampedDone,
      });
      return;
    }

    if (!activeFact || parsed <= 0) return;
    const clamped =
      field === 'total_units'
        ? Math.min(50000, Math.max(0.1, Math.round(parsed * 100) / 100))
        : Math.min(240, Math.max(0.1, Math.round(parsed * 100) / 100));

    const nextFact: GoalFactAssumption = {
      ...activeFact,
      [field]: clamped,
    };
    setFactAssumption(nextFact);

    applyCodeMathRecalculation({
      nextTargetDays: targetDays,
      nextDailyMinutes: dailyMinutes,
      nextTotalUnits: nextFact.total_units,
      nextMinsPerUnit: nextFact.typical_minutes_per_unit,
    });
  };

  // STEP 1 -> STEP 2: Clarify + Grounded Outline Lookup
  const handleProceedToTailor = async () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setErrorMsg('Enter a goal title first so we can tailor your plan.');
      return;
    }

    setErrorMsg(null);
    setClarifyNote(null);
    setLookupDiagnostic(null);
    setIsGenerating(true);
    setGenerationPhase('clarify');

    const localTyped = extractUserTypedQuantity(trimmed);
    const localMode = detectGoalBreakdownMode(trimmed, localTyped);
    const fallbackQs = buildDeterministicClarifyQuestions({
      goalTitle: trimmed,
      mode: localMode,
      hasPastedOutline: parsedPastedOutline.length > 0,
    });

    try {
      const prepared = await onPreparePlan({
        goalTitle: trimmed,
        category,
        targetDays,
        pastedOutlineItems: parsedPastedOutline,
        onPhaseChange: (phase) => setGenerationPhase(phase),
      });

      const resolvedQs = prepared.questions.length >= 2 ? prepared.questions : fallbackQs;
      setClarifyQuestions(resolvedQs);
      const defaults: Record<string, string> = {};
      resolvedQs.forEach((q) => {
        defaults[q.id] = q.defaultOption;
      });
      setClarifyAnswers(defaults);
      const detectedDays = parseStudyDaysFromAnswers(defaults);
      if (detectedDays) setStudyDaysPerWeek(detectedDays);

      if (prepared.fallbackQuestionsUsed) {
        setClarifyNote('Using smart quick-tap defaults (AI questions unavailable).');
      }

      setLookupStatus(prepared.lookupStatus);
      setLookupDiagnostic(prepared.lookupDiagnostic ?? null);
      setVerifiedSources(prepared.sources);
      setOutlineItems(prepared.outlineItems);
      setPlanProvenance(prepared.provenance);

      const detectedBank = extractNamedQuestionBank(trimmed);
      setQuestionBankName(detectedBank ?? '');
      setQbankCustomInput(detectedBank ?? '');
      setQbankBankConfirmed(Boolean(detectedBank));
      const initialSystems =
        parsedPastedOutline.length > 0 ? parsedPastedOutline : prepared.outlineItems;
      setSelectedSystems(initialSystems.map((name) => ({ name, included: true })));
      if (localMode === 'question_bank') {
        setQbankApproach(initialSystems.length > 0 && parsedPastedOutline.length > 0 ? 'system_by_system' : 'randomized');
      }

      if (prepared.fact) {
        syncFactInputs(prepared.fact, trimmed);
      } else if (parsedPastedOutline.length > 0) {
        const unitLabel = localMode === 'reading' ? 'chapters' : 'modules';
        syncFactInputs(
          {
            item_name: trimmed,
            unit_name: unitLabel,
            total_units: parsedPastedOutline.length,
            typical_minutes_per_unit: localMode === 'reading' ? 25 : 30,
            source: 'Pasted outline',
            status: 'user_outline',
            outline_items: parsedPastedOutline,
          },
          trimmed
        );
      } else if (localTyped) {
        syncFactInputs(localTyped, trimmed);
      } else {
        // Clean honest unit-based starter so user always has editable numbers
        const defaultUnit =
          localMode === 'reading' ? 'pages' : localMode === 'question_bank' ? 'questions' : 'sessions';
        const defaultTotal =
          localMode === 'reading' ? 250 : localMode === 'question_bank' ? 500 : targetDays;
        const defaultMins =
          localMode === 'reading' ? 2 : localMode === 'question_bank' ? 2 : dailyMinutes;
        syncFactInputs(
          {
            item_name: trimmed,
            unit_name: defaultUnit,
            total_units: defaultTotal,
            typical_minutes_per_unit: defaultMins,
            source: 'Editable unit estimate',
            confidence: 'low',
            status: 'estimated',
          },
          trimmed
        );
      }

      setWizardStep(2);
    } catch (err) {
      // Never block Step 2 even if prepare endpoint fails completely
      setClarifyQuestions(fallbackQs);
      const defaults: Record<string, string> = {};
      fallbackQs.forEach((q) => {
        defaults[q.id] = q.defaultOption;
      });
      setClarifyAnswers(defaults);
      setClarifyNote(
        err instanceof Error ? err.message : 'Using quick-tap defaults while search is unavailable.'
      );
      setLookupStatus(parsedPastedOutline.length > 0 ? 'user_outline' : 'unavailable');
      setPlanProvenance(parsedPastedOutline.length > 0 ? 'user_outline' : 'unit_only');
      if (parsedPastedOutline.length > 0) {
        syncFactInputs(
          {
            item_name: trimmed,
            unit_name: localMode === 'reading' ? 'chapters' : 'modules',
            total_units: parsedPastedOutline.length,
            typical_minutes_per_unit: 30,
            source: 'Pasted outline',
            status: 'user_outline',
            outline_items: parsedPastedOutline,
          },
          trimmed
        );
      } else if (localTyped) {
        syncFactInputs(localTyped, trimmed);
      } else {
        syncFactInputs(
          {
            item_name: trimmed,
            unit_name: localMode === 'reading' ? 'pages' : localMode === 'question_bank' ? 'questions' : 'sessions',
            total_units: localMode === 'reading' ? 250 : localMode === 'question_bank' ? 500 : targetDays,
            typical_minutes_per_unit: localMode === 'reading' || localMode === 'question_bank' ? 2 : dailyMinutes,
            source: 'Editable unit estimate',
            confidence: 'low',
            status: 'estimated',
          },
          trimmed
        );
      }
      setWizardStep(2);
    } finally {
      setIsGenerating(false);
      setGenerationPhase('idle');
    }
  };

  const handleSelectAndLookupBank = async (rawBankName: string) => {
    const cleanBank = rawBankName.trim();
    if (!cleanBank) return;
    setQuestionBankName(cleanBank);
    setQbankCustomInput(cleanBank);
    setQbankBankConfirmed(true);
    setErrorMsg(null);

    if (!onLookupQuestionBank) {
      return;
    }

    setQbankLookupLoading(true);
    setLookupDiagnostic(null);
    try {
      const res = await onLookupQuestionBank({
        bankName: cleanBank,
        goalTitle: title.trim(),
      });
      setLookupStatus(res.status);
      setLookupDiagnostic(res.diagnostic ?? null);
      if (res.sources.length > 0) {
        setVerifiedSources(res.sources);
      }
      if (res.outlineItems.length > 0) {
        setOutlineItems(res.outlineItems);
        setSelectedSystems(res.outlineItems.map((name) => ({ name, included: true })));
        setPlanProvenance('search_verified');
      }
      // Preserve user-typed question count if already entered/in title; otherwise seed from verified fact
      const localTyped = extractUserTypedQuantity(title.trim());
      if (res.fact) {
        const keepUserTotal =
          Boolean(localTyped && localTyped.total_units > 0) ||
          (activeFact && activeFact.status === 'user_provided');
        syncFactInputs(
          {
            ...res.fact,
            item_name: cleanBank,
            unit_name: keepUserTotal ? (activeFact?.unit_name ?? localTyped!.unit_name) : res.fact.unit_name,
            total_units: keepUserTotal ? (activeFact?.total_units ?? localTyped!.total_units) : res.fact.total_units,
            typical_minutes_per_unit: res.fact.typical_minutes_per_unit || activeFact?.typical_minutes_per_unit || 2,
            sources: res.sources.length > 0 ? res.sources : verifiedSources,
            outline_items: res.outlineItems,
            status: 'verified',
          },
          title.trim()
        );
      }
    } catch (err) {
      setLookupDiagnostic(err instanceof Error ? err.message : 'lookup_failed');
      setLookupStatus('unavailable');
    } finally {
      setQbankLookupLoading(false);
    }
  };

  const handleToggleSystem = (index: number) => {
    setSelectedSystems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, included: !item.included } : item))
    );
  };

  const handleMoveSystem = (index: number, delta: -1 | 1) => {
    setSelectedSystems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleAddCustomSystem = () => {
    const clean = newSystemInput.trim();
    if (!clean) return;
    setSelectedSystems((prev) => {
      if (prev.some((s) => s.name.toLowerCase() === clean.toLowerCase())) return prev;
      return [...prev, { name: clean, included: true }];
    });
    setNewSystemInput('');
  };

  const handleRemoveSystem = (index: number) => {
    setSelectedSystems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSelectAnswer = (questionId: string, option: string) => {
    setClarifyAnswers((prev) => {
      const next = { ...prev, [questionId]: option };
      const parsedDays = parseStudyDaysFromAnswers({ [questionId]: option });
      if (parsedDays) {
        setStudyDaysPerWeek(parsedDays);
      }
      return next;
    });
  };

  const handleBuildUnitBasedFallback = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setErrorMsg(null);
    const localPlan = buildUnitBasedPlan({
      goalTitle: trimmed,
      targetDays,
      dailyMinutes,
      fact: activeFact,
      outlineItems: effectiveOutlineItems,
    });
    setSteps(localPlan.steps);
    setBossMilestone(localPlan.bossMilestone);
    setSystemNotice(localPlan.systemNotice);
    setPlanProvenance(
      goalMode === 'question_bank' && qbankApproach === 'randomized'
        ? 'unit_only'
        : localPlan.provenance
    );
    setUsedBackupProvider(false);
    setExpandAllDays(true);
    setExpandedPhaseIds([]);
    setGeneratedForGoal(trimmed.toLowerCase());
    setWizardStep(3);
  };

  // STEP 2 -> STEP 3: Generate Grounded Breakdown
  const runBreakdown = async (isRegenerate: boolean) => {
    const trimmed = title.trim();
    if (!trimmed) {
      setErrorMsg('Enter a goal title first.');
      return;
    }
    if (aiQuotaReached) {
      setErrorMsg('[SYSTEM] Daily AI quota reached. You can still build a clean unit-based plan below.');
      return;
    }
    if (isRegenerate && regenRemaining <= 0) {
      setErrorMsg('[SYSTEM] Max 1 regenerate per goal per day reached.');
      return;
    }

    const isRandomizedBank = goalMode === 'question_bank' && qbankApproach === 'randomized';
    const activeProvenance: PlanProvenance = isRandomizedBank
      ? 'unit_only'
      : parsedPastedOutline.length > 0
        ? 'user_outline'
        : effectiveOutlineItems.length > 0 && lookupStatus === 'verified'
          ? 'search_verified'
          : 'unit_only';

    const mergedClarifyAnswers: Record<string, string> = {
      ...clarifyAnswers,
      ...(goalMode === 'question_bank'
        ? {
            qbank_name: questionBankName || 'Not specified',
            qbank_approach:
              qbankApproach === 'randomized'
                ? 'Randomized (split question count evenly per day, no organ system categories)'
                : 'System by system (follow selected ordered categories)',
          }
        : {}),
    };

    setErrorMsg(null);
    setSystemNotice(null);
    setIsGenerating(true);
    setGenerationPhase('plan');

    try {
      const data = await onRequestBreakdown({
        goalTitle: trimmed,
        category,
        targetDays,
        deadline,
        dailyMinutes,
        isRegenerate,
        existingFact: activeFact,
        clarificationAnswers: mergedClarifyAnswers,
        outlineItems: effectiveOutlineItems,
        planProvenance: activeProvenance,
        alreadyCompleted,
        studyDaysPerWeek,
        rotaContext: buildRotaSummaryForAI(activeRota, todayKeyLocal, targetDays),
        onPhaseChange: (phase) => setGenerationPhase(phase),
      });

      setSystemNotice(data.systemNotice || null);
      setUsedBackupProvider(Boolean(data.fallbackUsed));
      setPlanProvenance(data.planProvenance ?? activeProvenance);

      if (data.resolvedFact) {
        syncFactInputs(
          {
            ...data.resolvedFact,
            already_completed: alreadyCompleted,
            study_days_per_week: studyDaysPerWeek,
            ...(effectiveOutlineItems.length > 0 ? { outline_items: effectiveOutlineItems } : {}),
            ...(verifiedSources.length > 0 ? { sources: verifiedSources } : {}),
          },
          trimmed
        );
      }

      setSteps(
        data.quests.map((q, idx) => ({
          id: `quest_${Date.now()}_${idx}`,
          title: q.title,
          dailyActions: q.daily_actions,
          minutes: q.minutes,
          difficulty: q.rank,
          dayOffset: Math.min(Math.max(0, targetDays - 1), Math.max(0, q.dayOffset)),
        }))
      );
      setBossMilestone({
        title: data.boss_milestone.title,
        minutes: data.boss_milestone.minutes,
        dayOffset: Math.min(365, Math.max(0, targetDays - 1)),
      });
      setExpandAllDays(true);
      setExpandedPhaseIds([]);
      setGeneratedForGoal(trimmed.toLowerCase());
      setRegenRemainingOverride(data.regeneratesRemaining);
      setWizardStep(3);
    } catch (err) {
      const message = err instanceof Error ? err.message : '[SYSTEM] Failed to generate goal breakdown.';
      setErrorMsg(message);
      if (message.includes('Max 1 regenerate')) {
        setRegenRemainingOverride(0);
      }
    } finally {
      setIsGenerating(false);
      setGenerationPhase('idle');
    }
  };

  const handleQuickCreateFastGoal = async () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setErrorMsg('Enter a goal title first.');
      return;
    }
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const rankForMinutes: TaskDifficulty =
        dailyMinutes <= 15 ? 'E' : dailyMinutes <= 30 ? 'D' : dailyMinutes <= 45 ? 'C' : 'B';
      await onSaveGoal(
        {
          title: trimmed,
          category,
          targetDays,
        },
        [
          {
            title: `${trimmed} — Day 1 starter session (${dailyMinutes}m)`,
            difficulty: rankForMinutes,
            dayOffset: 0,
            estimatedMinutes: dailyMinutes,
          },
          {
            title: `${trimmed} — Milestone checkpoint`,
            difficulty: 'C',
            dayOffset: Math.max(1, Math.min(targetDays - 1, Math.round(targetDays / 2))),
            estimatedMinutes: dailyMinutes,
          },
        ]
      );
      resetAllState();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyLighterPace = () => {
    const stepDown: Record<'E' | 'D' | 'C' | 'B' | 'A', 'E' | 'D' | 'C' | 'B' | 'A'> = {
      A: 'B',
      B: 'C',
      C: 'D',
      D: 'E',
      E: 'E',
    };
    setDailyMinutes((prev) => Math.max(15, Math.round((prev * 0.75) / 5) * 5));
    setSteps((prev) =>
      prev.map((s) => ({
        ...s,
        minutes: Math.max(10, Math.round((s.minutes * 0.75) / 5) * 5),
        difficulty: stepDown[s.difficulty],
      }))
    );
    setAppliedTweaks((prev) => (prev.includes('lighter') ? prev : [...prev, 'lighter']));
  };

  const handleApplySkipCallDays = () => {
    setStudyDaysPerWeek((prev) => Math.min(prev, 5));
    setExpandAllDays(true);
    setSteps((prev) =>
      prev.map((s) => {
        const key = getLocalDateKey(
          new Date(Date.now() + s.dayOffset * 24 * 60 * 60 * 1000)
        );
        const shift = activeRota.entries[key];
        if (shift === 'call_24h' || shift === 'night' || shift === 'post_call') {
          return {
            ...s,
            dayOffset: Math.min(Math.max(0, targetDays - 1), s.dayOffset + 1),
          };
        }
        return s;
      })
    );
    setAppliedTweaks((prev) => (prev.includes('skip_call') ? prev : [...prev, 'skip_call']));
  };

  const handleApplySplitSessions = () => {
    if (activeFact) {
      setDailySessionsPerDay((prev) => Math.min(4, prev + 1));
    }
    setSteps((prev) => {
      const next: PlannedStep[] = [];
      for (const s of prev) {
        if (s.minutes >= 30 && next.length < 12) {
          const half = Math.max(10, Math.round(s.minutes / 2));
          next.push({
            ...s,
            title: `${s.title} (Part 1)`,
            minutes: half,
            difficulty: s.difficulty === 'A' ? 'B' : s.difficulty === 'B' ? 'C' : 'D',
          });
          next.push({
            ...s,
            id: `${s.id}_b`,
            title: `${s.title} (Part 2)`,
            minutes: half,
            difficulty: s.difficulty === 'A' ? 'B' : s.difficulty === 'B' ? 'C' : 'D',
            dayOffset: Math.min(Math.max(0, targetDays - 1), s.dayOffset + 1),
          });
        } else {
          next.push(s);
        }
      }
      return next;
    });
    setAppliedTweaks((prev) => (prev.includes('split') ? prev : [...prev, 'split']));
  };

  const handleAddManualStep = () => {
    setWizardStep(3);
    setSteps((prev) => {
      if (prev.length === 0) {
        setExpandAllDays(false);
      }
      return [
        ...prev,
        {
          id: `manual_${Date.now()}_${prev.length}`,
          title: '',
          minutes: dailyMinutes,
          difficulty: 'D',
          dayOffset: 0,
        },
      ];
    });
  };

  const handleUpdateStep = (id: string, patch: Partial<PlannedStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleRemoveStep = (id: string) => {
    setSteps((prev) => prev.filter((s) => s.id !== id));
    setExpandedPhaseIds((prev) => prev.filter((item) => item !== id));
  };

  const togglePhaseExpand = (id: string) => {
    setExpandedPhaseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const totalXpPreview = rotaPreviewSchedule.scheduled.reduce(
    (acc, q) => acc + DIFFICULTY_TABLE[q.difficulty].baseXp,
    0
  );
  const totalMissPreview = rotaPreviewSchedule.scheduled.reduce(
    (acc, q) => acc + DIFFICULTY_TABLE[q.difficulty].penaltyXpLoss,
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Please enter a goal title.');
      return;
    }

    // Save ONLY the deterministically verified scheduled items (overflow stays unscheduled, never forced over shifts/sleep/recovery)
    const validSteps: Array<{
      title: string;
      difficulty: TaskDifficulty;
      dayOffset: number;
      estimatedMinutes?: number;
      timeSlotLabel?: string;
      placementReason?: string;
    }> = rotaPreviewSchedule.scheduled.map((q) => ({
      title: q.title,
      difficulty: q.difficulty as TaskDifficulty,
      dayOffset: q.dayOffset,
      estimatedMinutes: q.estimatedMinutes,
      ...(q.timeSlotLabel ? { timeSlotLabel: q.timeSlotLabel } : {}),
      placementReason: q.placementReason,
    }));

    if (validSteps.length === 0) {
      setErrorMsg(
        rotaPreviewSchedule.unscheduled.length > 0
          ? 'No quests fit your saved shifts, sleep, and recovery before the deadline. Extend the deadline or edit your Shift Calendar first.'
          : 'Generate or add at least one quest before saving.'
      );
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onSaveGoal(
        {
          title: trimmedTitle,
          category,
          targetDays,
          ...(activeFact && activeFact.total_units > 0
            ? {
                unitLabel: activeFact.unit_name?.trim().slice(0, 32) || 'units',
                targetUnits: Math.min(100000, Math.max(1, Math.round(activeFact.total_units * 100) / 100)),
                completedUnits: Math.min(
                  activeFact.total_units,
                  Math.max(0, Math.round((alreadyCompleted || 0) * 100) / 100)
                ),
              }
            : {}),
        },
        validSteps
      );
      resetAllState();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setIsSaving(false);
    }
  };

  const closestOptionMinutes = paceMath
    ? DAILY_MINUTE_OPTIONS.find((m) => m >= paceMath.requiredMinutesPerDay) ?? recommendedDailyMinutes
    : 30;

  const renderHeavyLoadCard = () => {
    if (!activeFact || !paceMath || !isHeavyDailyLoad) return null;
    const perSessionUnits = Math.max(1, Math.round(effectiveDailyUnits / dailySessionsPerDay));
    const perSessionMins = Math.max(10, Math.round(effectiveDailyMinutes / dailySessionsPerDay));
    return (
      <div className="rounded-xl border border-amber-400/45 bg-amber-950/25 p-3.5 space-y-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-amber-200">
              Heavy daily load: ~{effectiveDailyUnits} {activeFact.unit_name}/day (~{effectiveDailyMinutes}m)
            </p>
            <p className="text-slate-300 leading-relaxed">
              {effectiveDailyMinutes > dailyMinutes
                ? `Exceeds your ${dailyMinutes}m single-session budget. Split each day into multiple shorter quests or increase your daily time before saving.`
                : `Large daily volume. Split into multiple focused quests or adjust your daily time budget before saving.`}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-[11px] font-mono uppercase tracking-wider text-slate-400">
            Split each day into separate quests
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((count) => {
              const active = dailySessionsPerDay === count;
              const splitUnits = Math.max(1, Math.round(effectiveDailyUnits / count));
              const splitMins = Math.max(10, Math.round(effectiveDailyMinutes / count));
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => setDailySessionsPerDay(count)}
                  className={`min-h-[44px] rounded-lg border px-2 py-1.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                      : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs font-semibold font-mono">{count}×/day</div>
                  <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                    ~{splitUnits} · ~{splitMins}m
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-amber-500/20 text-xs">
          <span className="text-slate-300 font-mono tabular-nums">
            Current: {dailySessionsPerDay} {dailySessionsPerDay === 1 ? 'quest' : 'quests'} × ~{perSessionUnits} {activeFact.unit_name} (~{perSessionMins}m each)
          </span>
          {recommendedDailyMinutes > dailyMinutes && (
            <button
              type="button"
              onClick={() => {
                handleDailyMinutesChange(recommendedDailyMinutes);
                setDailySessionsPerDay(1);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 text-amber-200 text-xs font-semibold hover:bg-amber-500/25 cursor-pointer"
            >
              Increase to {recommendedDailyMinutes}m/day
            </button>
          )}
        </div>
      </div>
    );
  };

  const provenanceBadge =
    goalMode === 'question_bank' && qbankApproach === 'randomized'
      ? {
          label: 'Randomized Split',
          classes: 'border-sky-400/40 bg-sky-950/45 text-sky-200',
          icon: <Shuffle className="w-3.5 h-3.5 text-sky-300 shrink-0" />,
        }
      : parsedPastedOutline.length > 0 || planProvenance === 'user_outline'
        ? {
            label: 'Your Pasted Outline',
            classes: 'border-sky-400/40 bg-sky-950/45 text-sky-200',
            icon: <FileText className="w-3.5 h-3.5 text-sky-300 shrink-0" />,
          }
        : lookupStatus === 'verified' && outlineItems.length > 0
          ? {
              label: 'Verified Outline',
              classes: 'border-emerald-400/40 bg-emerald-950/40 text-emerald-200',
              icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />,
            }
          : {
              label: 'Unit-Based Estimate',
              classes: 'border-amber-400/40 bg-amber-950/40 text-amber-200',
              icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />,
            };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={gentleFade}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 32, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={drawerSpring}
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain system-panel-active rounded-t-3xl md:rounded-2xl p-5 sm:p-6 pb-safe-sheet space-y-5"
      >
        <div
          className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-1.5 mb-1"
          aria-hidden="true"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-slate-100">Create New Goal</h2>
            <p className="text-xs text-slate-400">
              {plannerMode === 'fast' && wizardStep === 1
                ? 'Fast Goal — enter a title and launch immediately or generate a 1-shot AI plan'
                : wizardStep === 1
                  ? 'Step 1 · Define Objective & Timeline'
                  : wizardStep === 2
                    ? 'Step 2 · Tailor Scope & Verify Facts'
                    : 'Preview & Tweak Quests'}
            </p>
          </div>
          <IconActionButton
            kick="spin"
            onClick={handleClose}
            aria-label="Close goal modal"
            className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/60"
          >
            <X className="w-5 h-5" />
          </IconActionButton>
        </div>

        {/* Fast Goal vs Exam & Study Planner Switcher */}
        <div
          role="tablist"
          aria-label="Goal planner mode"
          className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={plannerMode === 'fast'}
            onClick={() => {
              setPlannerMode('fast');
              if (wizardStep === 2) setWizardStep(1);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              plannerMode === 'fast'
                ? 'bg-sky-500/20 text-sky-100 border border-sky-400/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Fast Goal
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={plannerMode === 'study'}
            onClick={() => setPlannerMode('study')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              plannerMode === 'study'
                ? 'bg-sky-500/20 text-sky-100 border border-sky-400/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Exam &amp; Study Planner
          </button>
        </div>

        {/* 3-Step Progress Bar (shown in Study mode or when reviewing draft) */}
        {(plannerMode === 'study' || wizardStep > 1) && (
          <div className="grid grid-cols-3 gap-2">
            {[
              { num: 1 as const, label: '1 Goal' },
              { num: 2 as const, label: '2 Tailor' },
              { num: 3 as const, label: '3 Preview' },
            ].map((s) => {
              const isActive = wizardStep === s.num;
              const isComplete = wizardStep > s.num;
              const canClick =
                s.num === 1 ||
                (s.num === 2 && clarifyQuestions.length > 0) ||
                (s.num === 3 && steps.length > 0);
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setWizardStep(s.num)}
                  className={`min-h-[34px] rounded-lg border px-2 py-1 text-[11px] font-mono uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'border-sky-400/70 bg-sky-500/15 text-sky-200 font-semibold'
                      : isComplete
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300 cursor-pointer'
                        : canClick
                          ? 'border-slate-700 bg-slate-900/60 text-slate-300 cursor-pointer'
                          : 'border-slate-800 bg-slate-950/40 text-slate-500 cursor-default'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* ==================== FAST GOAL 1-FIELD MODE ==================== */}
          {plannerMode === 'fast' && wizardStep === 1 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="fast-goal-title" className="block text-sm font-medium text-slate-200">
                  What do you want to finish?
                </label>
                <input
                  id="fast-goal-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Run a 5K, Read Atomic Habits, Ship portfolio redesign"
                  className="w-full min-h-[46px] rounded-xl border border-sky-500/30 bg-slate-950/75 px-4 py-2.5 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <span className="block text-[11px] text-slate-400">Horizon</span>
                  <select
                    value={targetDays}
                    onChange={(e) => setDeadline(getDefaultDeadlineKey(Number(e.target.value)))}
                    className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
                  >
                    {DEADLINE_PRESETS.map((d) => (
                      <option key={d} value={d}>
                        {d} days
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] text-slate-400">Daily pace</span>
                  <select
                    value={dailyMinutes}
                    onChange={(e) => setDailyMinutes(Number(e.target.value))}
                    className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
                  >
                    {[15, 20, 30, 45, 60, 90].map((m) => (
                      <option key={m} value={m}>
                        {m} min/day
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] text-slate-400">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Goal['category'])}
                    className="w-full min-h-[40px] rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <TactileButton
                  type="button"
                  disabled={!title.trim() || isGenerating || isSaving || aiBusy || aiQuotaReached}
                  onClick={() => void runBreakdown(false)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl system-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wand2 className="w-4 h-4" />
                  )}
                  <span>{isGenerating ? 'Drafting 1-shot plan...' : '1-Shot AI Plan'}</span>
                </TactileButton>

                <button
                  type="button"
                  disabled={!title.trim() || isGenerating || isSaving}
                  onClick={() => void handleQuickCreateFastGoal()}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-700 bg-slate-900/80 hover:border-sky-400/50 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>Create Instantly</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500">
                Preparing for UWorld, USMLE, a textbook, or a syllabus? Switch to{' '}
                <button
                  type="button"
                  onClick={() => setPlannerMode('study')}
                  className="text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer"
                >
                  Exam &amp; Study Planner
                </button>{' '}
                for verified outlines and question-bank pacing.
              </p>
            </div>
          )}

          {/* ==================== STEP 1: DEFINE GOAL (EXAM & STUDY MODE) ==================== */}
          {plannerMode === 'study' && wizardStep === 1 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="goal-title-input" className="block text-sm font-medium text-slate-200">
                  Goal Objective
                </label>
                <input
                  id="goal-title-input"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Read Atomic Habits, Solve 4000 UWorld questions, Finish CS50"
                  className="w-full min-h-[44px] rounded-xl border border-sky-500/20 bg-slate-950/70 px-4 py-2.5 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="goal-category-select" className="block text-sm font-medium text-slate-200">
                    Category
                  </label>
                  <select
                    id="goal-category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Goal['category'])}
                    className="w-full min-h-[44px] rounded-xl border border-sky-500/20 bg-slate-950/70 px-3 py-2.5 text-base sm:text-sm text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="goal-minutes-select" className="block text-sm font-medium text-slate-200">
                    Daily Commitment
                  </label>
                  <select
                    id="goal-minutes-select"
                    value={dailyMinutes}
                    onChange={(e) => handleDailyMinutesChange(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-sky-500/20 bg-slate-950/70 px-3 py-2.5 text-base sm:text-sm text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    {DAILY_MINUTE_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m} min / day
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="goal-deadline-input" className="block text-sm font-medium text-slate-200">
                    Target Deadline
                  </label>
                  <span className="text-[11px] font-mono text-sky-300 tabular-nums">
                    {targetDays} days from today
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DEADLINE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleDeadlineChange(getDefaultDeadlineKey(preset))}
                      className={`min-h-[40px] px-3 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                        Math.abs(targetDays - preset) <= 1
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                          : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-sky-500/40'
                      }`}
                    >
                      {preset}d
                    </button>
                  ))}
                  <input
                    id="goal-deadline-input"
                    type="date"
                    min={getMinDeadlineKey()}
                    value={deadline}
                    onChange={(e) => handleDeadlineChange(e.target.value)}
                    className="flex-1 min-w-[140px] min-h-[40px] rounded-lg border border-sky-500/20 bg-slate-950/70 px-3 py-1.5 text-base sm:text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Optional Paste Outline / Chapters */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowPasteBox((prev) => !prev)}
                  className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-medium text-slate-300 hover:text-sky-200 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <FileText className="w-4 h-4 text-sky-400/80" />
                    <span>Paste outline / chapters (optional)</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    {parsedPastedOutline.length > 0 && (
                      <span className="font-mono text-sky-300 tabular-nums">
                        {parsedPastedOutline.length} items
                      </span>
                    )}
                    {showPasteBox ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </span>
                </button>
                {showPasteBox && (
                  <div className="px-4 pb-4 space-y-2 border-t border-slate-800/70 pt-3">
                    <textarea
                      rows={4}
                      value={pastedOutlineRaw}
                      onChange={(e) => setPastedOutlineRaw(e.target.value)}
                      placeholder={'Paste one chapter, lecture, or topic per line:\nCh. 1: The Surprising Power of Atomic Habits\nCh. 2: How Your Habits Shape Your Identity\nCh. 3: How to Build Better Habits in 4 Simple Steps'}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-y"
                    />
                    <p className="text-[11px] text-slate-400">
                      {parsedPastedOutline.length > 0
                        ? `Detected ${parsedPastedOutline.length} outline items — web search will be skipped and your exact list will be used.`
                        : 'Optional: If pasted, your exact chapters/topics replace web search so zero titles are invented.'}
                    </p>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleAddManualStep}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-purple-500/30 bg-slate-900/70 text-slate-200 text-sm font-medium hover:border-purple-400/60 hover:text-purple-200 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Manual Quest</span>
                </button>

                <button
                  type="button"
                  disabled={isDisabled}
                  onClick={handleProceedToTailor}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-xl system-btn-primary font-semibold text-sm disabled:opacity-60 transition-all cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {generationPhase === 'lookup'
                          ? 'Checking real outline...'
                          : 'Tailoring questions...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>Next: Tailor Plan</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ==================== STEP 2: TAILOR & VERIFY ==================== */}
          {wizardStep === 2 && (
            <div className="space-y-4">
              {/* Question Bank Picker & Approach (Step 2 dedicated flow) */}
              {goalMode === 'question_bank' && (
                <div className="space-y-3.5 rounded-xl border border-purple-500/35 bg-slate-950/70 p-4">
                  {!qbankBankConfirmed ? (
                    <div className="space-y-3">
                      <div className="flex items-start gap-2.5">
                        <Search className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <h3 className="text-sm font-semibold text-slate-100">
                            Which question bank are you completing?
                          </h3>
                          <p className="text-xs text-slate-400">
                            Select or type it so we can search its real categories/systems before building your plan.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {POPULAR_QUESTION_BANKS.map((bank) => (
                          <button
                            key={bank}
                            type="button"
                            disabled={qbankLookupLoading || isDisabled}
                            onClick={() => handleSelectAndLookupBank(bank)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/80 text-xs font-medium text-slate-200 hover:border-sky-400/70 hover:text-sky-100 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {bank}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={80}
                          value={qbankCustomInput}
                          onChange={(e) => setQbankCustomInput(e.target.value)}
                          placeholder="Or enter a specific bank (e.g., UWorld Step 2 CK, Passmedicine)..."
                          className="flex-1 min-h-[42px] rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                        />
                        <button
                          type="button"
                          disabled={!qbankCustomInput.trim() || qbankLookupLoading || isDisabled}
                          onClick={() => handleSelectAndLookupBank(qbankCustomInput)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-lg border border-sky-400/60 bg-sky-500/20 text-sky-100 text-xs font-semibold hover:bg-sky-500/30 disabled:opacity-50 cursor-pointer"
                        >
                          {qbankLookupLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Search className="w-3.5 h-3.5" />
                          )}
                          <span>Look Up Categories</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setQbankBankConfirmed(true);
                          setQbankApproach('randomized');
                        }}
                        className="text-[11px] font-mono text-slate-400 hover:text-slate-200 underline underline-offset-2 cursor-pointer"
                      >
                        Skip — just split question numbers evenly per day
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono uppercase tracking-wider text-purple-300 font-semibold">
                            Question Bank
                          </span>
                          <span className="text-slate-200 font-medium">
                            {questionBankName || 'Unspecified (numbers only)'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setQbankBankConfirmed(false)}
                          className="text-[11px] font-mono text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer"
                        >
                          Change bank
                        </button>
                      </div>

                      {qbankLookupLoading && (
                        <div className="flex items-center gap-2 text-xs font-mono text-sky-300">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Searching {questionBankName} categories &amp; organ systems...</span>
                        </div>
                      )}

                      <div className="space-y-2">
                        <p className="text-sm font-medium text-slate-100">
                          How do you want to approach these questions?
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setQbankApproach('randomized')}
                            className={`min-h-[54px] rounded-xl border p-3 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                              qbankApproach === 'randomized'
                                ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                                : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <Shuffle className="w-4 h-4 shrink-0 mt-0.5 text-sky-300" />
                            <div>
                              <div className="text-xs font-semibold">Randomized</div>
                              <div className="text-[11px] text-slate-400">
                                Split question count evenly per day (plus weekly reviews)
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => setQbankApproach('system_by_system')}
                            className={`min-h-[54px] rounded-xl border p-3 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                              qbankApproach === 'system_by_system'
                                ? 'border-purple-400/70 bg-purple-500/15 text-purple-100'
                                : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <Layers className="w-4 h-4 shrink-0 mt-0.5 text-purple-300" />
                            <div>
                              <div className="text-xs font-semibold">System by system</div>
                              <div className="text-[11px] text-slate-400">
                                Choose &amp; order which systems/categories to study
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>

                      {qbankApproach === 'randomized' && (
                        <p className="text-[11px] text-slate-400 font-mono">
                          Randomized mode: no organ systems or categories will be forced — your plan simply divides total questions evenly across active study days.
                        </p>
                      )}

                      {qbankApproach === 'system_by_system' && (
                        <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono uppercase tracking-wider text-purple-200">
                              Study Order ({includedSystems.length} selected)
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => setShowInlinePaste(true)}
                                className="text-[11px] font-mono text-purple-300 hover:text-purple-200 underline underline-offset-2 cursor-pointer"
                              >
                                Paste list
                              </button>
                              {questionBankName && onLookupQuestionBank && (
                                <button
                                  type="button"
                                  disabled={qbankLookupLoading || isDisabled}
                                  onClick={() => handleSelectAndLookupBank(questionBankName)}
                                  className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-300 hover:text-sky-200 cursor-pointer disabled:opacity-50"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Re-search</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {selectedSystems.length === 0 ? (
                            <div className="space-y-2 text-xs text-slate-400">
                              <p>
                                No categories loaded yet. Add systems below, paste your bank&apos;s category list, or re-run search.
                              </p>
                              <button
                                type="button"
                                onClick={() => setShowInlinePaste(true)}
                                className="text-purple-300 hover:text-purple-200 font-mono underline underline-offset-2 cursor-pointer"
                              >
                                Paste categories list
                              </button>
                            </div>
                          ) : (
                            <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/70 rounded-lg border border-slate-800/80 bg-slate-950/55">
                              {selectedSystems.map((sys, idx) => (
                                <div
                                  key={`${sys.name}_${idx}`}
                                  className="px-2.5 py-1.5 flex items-center gap-2 text-xs"
                                >
                                  <input
                                    type="checkbox"
                                    checked={sys.included}
                                    onChange={() => handleToggleSystem(idx)}
                                    className="w-4 h-4 accent-purple-400 cursor-pointer shrink-0"
                                  />
                                  <span
                                    className={`flex-1 truncate ${
                                      sys.included ? 'text-slate-100' : 'text-slate-500 line-through'
                                    }`}
                                  >
                                    {sys.name}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveSystem(idx, -1)}
                                      aria-label={`Move ${sys.name} up`}
                                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-300 hover:border-sky-400/50 disabled:opacity-30 cursor-pointer"
                                    >
                                      <ChevronUp className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === selectedSystems.length - 1}
                                      onClick={() => handleMoveSystem(idx, 1)}
                                      aria-label={`Move ${sys.name} down`}
                                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-300 hover:border-sky-400/50 disabled:opacity-30 cursor-pointer"
                                    >
                                      <ChevronDown className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveSystem(idx)}
                                      aria-label={`Remove ${sys.name}`}
                                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-500 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex gap-2">
                            <input
                              type="text"
                              maxLength={80}
                              value={newSystemInput}
                              onChange={(e) => setNewSystemInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddCustomSystem();
                                }
                              }}
                              placeholder="+ Add custom system / category..."
                              className="flex-1 min-h-[40px] rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-purple-400"
                            />
                            <button
                              type="button"
                              onClick={handleAddCustomSystem}
                              disabled={!newSystemInput.trim()}
                              className="min-h-[40px] px-3 rounded-lg border border-purple-400/50 bg-purple-500/20 text-purple-100 text-xs font-semibold hover:bg-purple-500/30 disabled:opacity-40 cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Clarifying Questions */}
              {visibleClarifyQuestions.length > 0 && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/55 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono uppercase tracking-wider text-sky-300 font-semibold">
                      Quick-Tap Clarification
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Tap to adjust defaults
                    </span>
                  </div>

                  {clarifyNote && (
                    <p className="text-[11px] font-mono text-amber-300/90">{clarifyNote}</p>
                  )}

                  <div className="space-y-3.5">
                    {visibleClarifyQuestions.map((q) => {
                      const selected = clarifyAnswers[q.id] ?? q.defaultOption;
                      return (
                        <div key={q.id} className="space-y-2">
                          <p className="text-sm text-slate-100 font-medium">{q.question}</p>
                          <div className="flex flex-wrap gap-2">
                            {q.options.map((opt) => {
                              const active = selected === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => handleSelectAnswer(q.id, opt)}
                                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                                    active
                                      ? 'border-sky-400 bg-sky-500/20 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.22)]'
                                      : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Verified Scope & Editable Numbers Card */}
              {activeFact && paceMath && (
                <div className="rounded-xl border border-sky-500/25 bg-slate-950/65 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-mono uppercase tracking-wider ${provenanceBadge.classes}`}
                    >
                      {provenanceBadge.icon}
                      <span>{provenanceBadge.label}</span>
                    </span>
                    <span className="text-xs text-slate-400 truncate max-w-[260px]">
                      {activeFact.item_name}
                    </span>
                  </div>

                  {lookupDiagnostic && lookupStatus !== 'verified' && parsedPastedOutline.length === 0 && (
                    <p className="text-[11px] font-mono text-amber-300/90">
                      Search could not verify an exact outline ({lookupDiagnostic}). No chapter names will be invented — edit your numbers below or paste an outline.
                    </p>
                  )}

                  {/* Clickable grounded citations */}
                  {verifiedSources.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-slate-400 font-mono">Sources:</span>
                      {verifiedSources.slice(0, 4).map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 underline underline-offset-2 max-w-[200px] truncate"
                        >
                          <span className="truncate">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Outline preview toggle + inline paste override */}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {effectiveOutlineItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowOutlinePreview((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-mono cursor-pointer"
                      >
                        <span>
                          {showOutlinePreview
                            ? 'Hide outline'
                            : `View ${effectiveOutlineItems.length} ${
                                parsedPastedOutline.length > 0 ? 'pasted' : 'verified'
                              } items`}
                        </span>
                        {showOutlinePreview ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowInlinePaste((prev) => !prev)}
                      className="text-purple-300 hover:text-purple-200 font-mono underline underline-offset-2 cursor-pointer"
                    >
                      {showInlinePaste
                        ? 'Done editing outline'
                        : parsedPastedOutline.length > 0
                          ? 'Edit pasted outline'
                          : 'Paste outline instead'}
                    </button>
                  </div>

                  {showOutlinePreview && effectiveOutlineItems.length > 0 && (
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/70 px-3 py-1.5 text-xs text-slate-300">
                      {effectiveOutlineItems.map((item, idx) => (
                        <div key={`${item}_${idx}`} className="py-1 flex items-center gap-2">
                          <span className="text-slate-500 font-mono tabular-nums w-5 shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="truncate">{item}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {showInlinePaste && (
                    <textarea
                      rows={3}
                      value={pastedOutlineRaw}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setPastedOutlineRaw(raw);
                        if (goalMode === 'question_bank') {
                          const parsed = parsePastedOutline(raw);
                          if (parsed.length > 0) {
                            setSelectedSystems(parsed.map((name) => ({ name, included: true })));
                            setQbankApproach('system_by_system');
                          }
                        }
                      }}
                      placeholder="Paste one real chapter, module, system, or topic per line..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  )}

                  {/* Editable numeric scope fields */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div className="space-y-1">
                      <label htmlFor="fact-total-units" className="block text-[11px] font-medium text-slate-400">
                        Total {activeFact.unit_name}
                      </label>
                      <input
                        id="fact-total-units"
                        type="number"
                        inputMode="decimal"
                        min={0.1}
                        max={50000}
                        step="any"
                        value={unitsInput}
                        onBlur={() => setUnitsInput(String(activeFact.total_units))}
                        onChange={(e) => handleUpdateFactNumber('total_units', e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="fact-already-done" className="block text-[11px] font-medium text-slate-400">
                        Already done
                      </label>
                      <input
                        id="fact-already-done"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={Math.max(0, activeFact.total_units - 0.1)}
                        step="any"
                        value={completedInput}
                        onBlur={() => setCompletedInput(String(alreadyCompleted))}
                        onChange={(e) => handleUpdateFactNumber('already_completed', e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="fact-mins-per-unit" className="block text-[11px] font-medium text-slate-400">
                        Min / {singularizeUnit(activeFact.unit_name)}
                      </label>
                      <input
                        id="fact-mins-per-unit"
                        type="number"
                        inputMode="decimal"
                        min={0.1}
                        max={240}
                        step="any"
                        value={minsPerUnitInput}
                        onBlur={() => setMinsPerUnitInput(String(activeFact.typical_minutes_per_unit))}
                        onChange={(e) =>
                          handleUpdateFactNumber('typical_minutes_per_unit', e.target.value)
                        }
                        className="w-full min-h-[42px] rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="fact-study-days" className="block text-[11px] font-medium text-slate-400">
                        Active days/wk
                      </label>
                      <select
                        id="fact-study-days"
                        value={studyDaysPerWeek}
                        onChange={(e) => setStudyDaysPerWeek(Number(e.target.value))}
                        className="w-full min-h-[42px] rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-base sm:text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-400"
                      >
                        {STUDY_DAYS_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            {d} days / wk
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Live Pace Readout */}
                  <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 font-mono tabular-nums">
                    <span>
                      Remaining: {paceMath.remainingUnits} {activeFact.unit_name} ·{' '}
                      {paceMath.activeDays} active days · Est. {paceMath.totalHoursLabel}
                    </span>
                    <span className="text-sky-300">
                      {goalMode === 'question_bank' && paceMath.activeDays >= 10
                        ? `~${Math.max(
                            1,
                            Math.round(
                              paceMath.remainingUnits /
                                computeSolveDaysCount(paceMath.activeDays, goalMode)
                            )
                          )} ${activeFact.unit_name}/solve day + weekly review`
                        : `${paceMath.requiredUnitsPerDay} ${activeFact.unit_name}/day (${paceMath.requiredMinutesPerDay}m)`}
                    </span>
                  </div>

                  {paceMath.isOverDeadline && !isHeavyDailyLoad && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-amber-300">
                      <span>
                        {dailyMinutes}m/day needs ~{paceMath.estimatedDaysAtBudget} days (+
                        {paceMath.daysDelta}d past deadline).
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {recommendedDailyMinutes > dailyMinutes && (
                          <button
                            type="button"
                            onClick={() => handleDailyMinutesChange(closestOptionMinutes)}
                            className="min-h-[36px] px-3 py-1 rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-200 font-medium hover:bg-amber-500/25 cursor-pointer"
                          >
                            Use {closestOptionMinutes}m/day
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleDeadlineChange(getDefaultDeadlineKey(paceMath.estimatedDaysAtBudget))
                          }
                          className="min-h-[36px] px-3 py-1 rounded-lg border border-sky-400/40 bg-sky-500/15 text-sky-200 font-medium hover:bg-sky-500/25 cursor-pointer"
                        >
                          Extend to {paceMath.estimatedDaysAtBudget}d
                        </button>
                      </div>
                    </div>
                  )}

                  {renderHeavyLoadCard()}
                </div>
              )}

              {/* Compact Shift Rota Availability Summary */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/65 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono">
                    <CalendarDays className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="text-slate-200 font-semibold">Saved Rota ({targetDays}d):</span>
                    <span className="text-emerald-300">
                      {rotaHorizonSummary.shiftCounts.off + rotaHorizonSummary.shiftCounts.leave} off
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-rose-300">
                      {rotaHorizonSummary.shiftCounts.call_24h + rotaHorizonSummary.shiftCounts.night} call/night
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300">
                      {rotaHorizonSummary.shiftCounts.post_call} post
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">
                      {rotaHorizonSummary.shiftCounts.unknown} unknown
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-400">
                    Available: <strong className="text-sky-200">{Math.round(rotaHorizonSummary.totalAvailableMinutes)}m</strong> vs Est. Needed (incl. review):{' '}
                    <strong className={rotaHorizonSummary.estRequiredMin > rotaHorizonSummary.totalAvailableMinutes ? 'text-amber-300' : 'text-emerald-300'}>
                      {rotaHorizonSummary.estRequiredMin}m
                    </strong>
                    {rotaHorizonSummary.shiftCounts.unknown > 0 && ' · Blank days are NOT treated as off'}
                  </p>
                </div>
                {onOpenShiftCalendar && (
                  <button
                    type="button"
                    onClick={onOpenShiftCalendar}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-sky-500/40 bg-sky-950/35 text-sky-200 text-xs font-medium hover:bg-sky-900/45 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>Shift Calendar</span>
                  </button>
                )}
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200 space-y-2.5">
                  <p>{errorMsg}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {!aiQuotaReached && (
                      <button
                        type="button"
                        disabled={isDisabled}
                        onClick={() => runBreakdown(false)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-rose-400/50 bg-rose-500/20 text-rose-100 text-xs font-semibold hover:bg-rose-500/30 cursor-pointer disabled:opacity-60"
                      >
                        Retry AI Build
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleBuildUnitBasedFallback}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-200 text-xs font-semibold hover:bg-amber-500/25 cursor-pointer"
                    >
                      Continue with Unit-Based Plan
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setWizardStep(1);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-900/70 text-slate-200 text-sm hover:border-slate-500 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBuildUnitBasedFallback}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-900/70 text-slate-200 text-xs font-medium hover:border-amber-400/50 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    Instant Unit-Based
                  </button>

                  <button
                    type="button"
                    disabled={isDisabled || aiQuotaReached}
                    onClick={() => runBreakdown(false)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-xl system-btn-primary font-semibold text-sm disabled:opacity-60 transition-all cursor-pointer"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Building Plan...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>Build Plan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== STEP 3: PREVIEW & SAVE ==================== */}
          {wizardStep === 3 && (
            <div className="space-y-4">
              {/* Plan Source Banner */}
              <div
                className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                  planProvenance === 'user_outline'
                    ? 'border-sky-400/40 bg-sky-950/35 text-sky-200'
                    : planProvenance === 'search_verified'
                      ? 'border-emerald-400/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-amber-400/35 bg-amber-950/30 text-amber-200'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  {planProvenance === 'user_outline' ? (
                    <FileText className="w-4 h-4 shrink-0" />
                  ) : planProvenance === 'search_verified' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {planProvenance === 'user_outline'
                      ? 'Built from Your Outline'
                      : planProvenance === 'search_verified'
                        ? 'Grounded via Search'
                        : 'Unit-Based Schedule — Editable'}
                  </span>
                  {usedBackupProvider && (
                    <span className="text-slate-300">· Backup AI used</span>
                  )}
                </div>

                {verifiedSources.length > 0 && planProvenance === 'search_verified' && (
                  <a
                    href={verifiedSources[0].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {systemNotice && (
                <div className="rounded-xl border border-sky-400/30 bg-sky-950/30 px-4 py-2.5 text-xs font-mono text-sky-200 leading-relaxed">
                  {systemNotice}
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200 space-y-2">
                  <p>{errorMsg}</p>
                  <div className="flex flex-wrap gap-2">
                    {!aiQuotaReached && !isRegenBlocked && (
                      <button
                        type="button"
                        disabled={isDisabled}
                        onClick={() => runBreakdown(true)}
                        className="min-h-[36px] px-3 py-1 rounded-lg border border-rose-400/50 bg-rose-500/20 text-rose-100 text-xs font-semibold cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleBuildUnitBasedFallback}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-200 text-xs font-semibold cursor-pointer"
                    >
                      Use Unit-Based Plan
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {clarifyQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setWizardStep(2)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/70 text-slate-200 text-xs font-medium hover:border-sky-400/50 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Edit Scope / Answers</span>
                  </button>
                )}

                {hasGeneratedCurrentGoal && (
                  <button
                    type="button"
                    onClick={() => runBreakdown(true)}
                    disabled={isDisabled || aiQuotaReached || isRegenBlocked}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-sky-500/35 bg-sky-950/35 text-sky-200 text-xs font-medium hover:border-sky-400/60 disabled:opacity-50 cursor-pointer"
                  >
                    {isGenerating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {regenRemaining > 0
                        ? `Regenerate (${regenRemaining} left)`
                        : 'Regen Used'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAddManualStep}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-purple-500/30 bg-slate-900/70 text-slate-200 text-xs font-medium hover:border-purple-400/60 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Quest</span>
                </button>
              </div>

              {/* One-Tap Pace Tweak Chips */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 p-2.5">
                <span className="text-[11px] font-mono text-slate-400 px-1">Quick tweaks:</span>
                <button
                  type="button"
                  onClick={handleApplyLighterPace}
                  className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    appliedTweaks.includes('lighter')
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-sky-400/45'
                  }`}
                >
                  Lighter pace
                </button>
                <button
                  type="button"
                  onClick={handleApplySkipCallDays}
                  className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    appliedTweaks.includes('skip_call')
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-sky-400/45'
                  }`}
                >
                  Skip call days
                </button>
                <button
                  type="button"
                  onClick={handleApplySplitSessions}
                  className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    appliedTweaks.includes('split')
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-sky-400/45'
                  }`}
                >
                  Split sessions
                </button>
              </div>

              {renderHeavyLoadCard()}

              {/* Deterministic Rota Fit Summary (Required vs Available + Visible Unscheduled Overflow) */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono">
                    <CalendarDays className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="text-slate-100 font-semibold">Rota Fit Check</span>
                    <span className="text-slate-400">
                      Req <strong className="text-slate-100">{rotaPreviewSchedule.totalRequiredMinutes}m</strong> vs Avail{' '}
                      <strong className={rotaPreviewSchedule.totalRequiredMinutes > rotaPreviewSchedule.totalAvailableMinutes ? 'text-amber-300' : 'text-emerald-300'}>
                        {rotaPreviewSchedule.totalAvailableMinutes}m
                      </strong>
                    </span>
                  </div>
                  {onOpenShiftCalendar && (
                    <button
                      type="button"
                      onClick={onOpenShiftCalendar}
                      className="min-h-[32px] px-2.5 rounded-lg border border-slate-700 bg-slate-900/80 text-sky-300 hover:border-sky-400/50 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CalendarDays className="w-3 h-3" />
                      <span>Edit Rota</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-slate-400">
                  <span className="text-emerald-300">
                    {rotaPreviewSchedule.shiftCounts.off + rotaPreviewSchedule.shiftCounts.leave} off/leave
                  </span>
                  <span>·</span>
                  <span className="text-rose-300">
                    {rotaPreviewSchedule.shiftCounts.call_24h} 24h-call
                  </span>
                  <span>·</span>
                  <span className="text-amber-300">
                    {rotaPreviewSchedule.shiftCounts.post_call} post-call
                  </span>
                  <span>·</span>
                  <span className="text-slate-400">
                    {rotaPreviewSchedule.shiftCounts.unknown} unknown (conservative)
                  </span>
                </div>

                {rotaPreviewSchedule.unscheduled.length > 0 && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 p-3 space-y-2">
                    <div className="flex items-start gap-2 text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          {rotaPreviewSchedule.unscheduled.length} quest(s) left unscheduled ({rotaPreviewSchedule.overflowMinutes}m overflow)
                        </p>
                        <p className="text-[11px] text-rose-200/85 mt-0.5">
                          Nothing was scheduled over shifts, sleep, or recovery. Extend your deadline or paint confirmed Off days to fit overflow.
                        </p>
                      </div>
                    </div>
                    <div className="max-h-28 overflow-y-auto divide-y divide-rose-900/50 text-[11px]">
                      {rotaPreviewSchedule.unscheduled.map((item, idx) => (
                        <div key={`overflow_${idx}`} className="py-1 flex items-center justify-between gap-2">
                          <span className="text-rose-100 truncate">{item.title}</span>
                          <span className="font-mono text-rose-300 shrink-0">
                            {item.estimatedMinutes}m · {item.difficulty}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {steps.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-200">
                        {expandAllDays
                          ? `${targetDays}-Day Schedule (${rotaPreviewSchedule.scheduled.length} scheduled${rotaPreviewSchedule.unscheduled.length > 0 ? ` · ${rotaPreviewSchedule.unscheduled.length} overflow` : ''})`
                          : `Quest Sequence (${rotaPreviewSchedule.scheduled.length} scheduled)`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandAllDays((prev) => !prev)}
                        className="text-[11px] font-mono text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer"
                      >
                        {expandAllDays ? 'Milestones only' : 'Schedule active days'}
                      </button>
                    </div>
                    <span className="font-mono tabular-nums">
                      +{totalXpPreview} XP ·{' '}
                      <span className="text-rose-400">Miss: -{totalMissPreview} XP</span>
                    </span>
                  </div>

                  <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-950/50">
                    {steps.map((step, phaseIdx) => {
                      const words = countWords(step.title);
                      const range = phaseRanges[phaseIdx];
                      const isExpanded = expandedPhaseIds.includes(step.id);
                      const phaseDailyItems = expandAllDays
                        ? rotaPreviewSchedule.scheduled.filter((q) => !q.isBoss && q.phaseIndex === phaseIdx)
                        : [];

                      return (
                        <div key={step.id} className="p-3 space-y-2.5">
                          {expandAllDays && range && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex flex-wrap items-center gap-x-1.5 text-slate-400 font-mono tabular-nums">
                                <span className="text-sky-300 font-semibold">
                                  Phase {phaseIdx + 1}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{formatPhaseSpanLabel(range)}</span>
                                {activeFact &&
                                  range.unitStart !== undefined &&
                                  range.unitEnd !== undefined && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-slate-300">
                                        {activeFact.unit_name}{' '}
                                        {range.unitStart === range.unitEnd
                                          ? range.unitStart
                                          : `${range.unitStart}–${range.unitEnd}`}
                                      </span>
                                    </>
                                  )}
                              </div>

                              {phaseDailyItems.length > 0 && (
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() => togglePhaseExpand(step.id)}
                                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-medium text-purple-300 hover:text-sky-300 hover:bg-slate-900/80 transition-colors cursor-pointer"
                                >
                                  <span>
                                    {isExpanded
                                      ? 'Hide days'
                                      : `View ${phaseDailyItems.length} ${
                                          phaseDailyItems.length === 1 ? 'day' : 'days'
                                        }`}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <div className="flex-1 relative">
                              <input
                                type="text"
                                maxLength={120}
                                value={step.title}
                                onChange={(e) => handleUpdateStep(step.id, { title: e.target.value })}
                                placeholder="Quest title (max 10 words)"
                                className="w-full min-h-[42px] sm:min-h-[38px] rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 pr-14 text-base sm:text-sm text-slate-100 focus:outline-none focus:border-sky-400"
                              />
                              <span
                                className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono ${
                                  words > 10 ? 'text-amber-300' : 'text-slate-500'
                                }`}
                              >
                                {words}/10w
                              </span>
                            </div>

                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                              <select
                                aria-label="Quest minutes"
                                value={step.minutes}
                                onChange={(e) =>
                                  handleUpdateStep(step.id, { minutes: Number(e.target.value) })
                                }
                                className="min-h-[42px] sm:min-h-[38px] rounded-lg border border-slate-800 bg-slate-900/80 px-2 py-1.5 text-base sm:text-xs font-mono text-slate-200 focus:outline-none focus:border-sky-400"
                              >
                                {[15, 20, 25, 30, 40, 45, 50, 60].map((m) => (
                                  <option key={m} value={m}>
                                    {m}m
                                  </option>
                                ))}
                                {![15, 20, 25, 30, 40, 45, 50, 60].includes(step.minutes) && (
                                  <option value={step.minutes}>{step.minutes}m</option>
                                )}
                              </select>

                              <select
                                aria-label="Quest rank"
                                value={step.difficulty}
                                onChange={(e) =>
                                  handleUpdateStep(step.id, {
                                    difficulty: e.target.value as PlannedStep['difficulty'],
                                  })
                                }
                                className="min-h-[42px] sm:min-h-[38px] rounded-lg border border-slate-800 bg-slate-900/80 px-2 py-1.5 text-base sm:text-xs font-mono text-sky-300 focus:outline-none focus:border-sky-400"
                              >
                                {REGULAR_RANKS.map((d) => (
                                  <option key={d} value={d}>
                                    {d}-Rank (+{DIFFICULTY_TABLE[d].baseXp} XP)
                                  </option>
                                ))}
                              </select>

                              {!expandAllDays && (
                                <select
                                  aria-label="Scheduled day"
                                  value={step.dayOffset}
                                  onChange={(e) =>
                                    handleUpdateStep(step.id, { dayOffset: Number(e.target.value) })
                                  }
                                  className="min-h-[42px] sm:min-h-[38px] rounded-lg border border-slate-800 bg-slate-900/80 px-2 py-1.5 text-base sm:text-xs text-slate-300 focus:outline-none focus:border-sky-400"
                                >
                                  {dayOptions.map((offset) => (
                                    <option key={offset} value={offset}>
                                      {formatDayOptionLabel(offset)}
                                    </option>
                                  ))}
                                </select>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRemoveStep(step.id)}
                                aria-label="Remove quest"
                                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {expandAllDays && isExpanded && phaseDailyItems.length > 0 && (
                            <div className="rounded-lg border border-slate-800/80 bg-slate-900/55 divide-y divide-slate-800/60 max-h-60 overflow-y-auto">
                              {phaseDailyItems.map((daily, idx) => {
                                const shiftDef = resolveShiftDef(activeRota.settings, daily.shiftType);
                                const shiftAccent = getShiftAccentStyles(shiftDef.color);
                                return (
                                  <div
                                    key={`${step.id}_day_${daily.dayOffset}_${idx}`}
                                    className="px-3 py-2 space-y-1 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="text-slate-100 truncate min-w-0 flex-1">
                                        {daily.title}
                                      </span>
                                      <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
                                        <span
                                          className="px-1.5 py-0.5 rounded border"
                                          style={shiftAccent.badgeStyle}
                                        >
                                          {shiftDef.shortLabel}
                                        </span>
                                        <span className="text-slate-300 tabular-nums">
                                          {formatShortDateLabel(daily.scheduledDate, todayKeyLocal)}
                                        </span>
                                        {daily.timeSlotLabel && (
                                          <span className="inline-flex items-center gap-0.5 text-sky-300">
                                            <Clock className="w-2.5 h-2.5" />
                                            {daily.timeSlotLabel}
                                          </span>
                                        )}
                                        <span className="text-slate-400">
                                          {daily.estimatedMinutes}m · {daily.difficulty}
                                        </span>
                                      </div>
                                    </div>
                                    <p className="text-[10px] text-slate-400 leading-snug">
                                      {daily.placementReason}
                                      {daily.reviewMinutes > 0
                                        ? ` (${daily.doingMinutes}m doing + ${daily.reviewMinutes}m review)`
                                        : ''}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {bossMilestone && (
                <div className="rounded-xl border border-purple-500/45 bg-purple-950/25 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Crown className="w-4 h-4 text-purple-300" />
                      <span className="text-xs font-mono uppercase tracking-wider text-purple-200 font-semibold">
                        Boss Milestone · S-Rank (+{DIFFICULTY_TABLE.S.baseXp} XP / -
                        {DIFFICULTY_TABLE.S.penaltyXpLoss} XP miss)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBossMilestone(null)}
                      aria-label="Remove boss milestone"
                      className="text-xs text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex-1 relative">
                      <input
                        type="text"
                        maxLength={120}
                        value={bossMilestone.title}
                        onChange={(e) =>
                          setBossMilestone((prev) =>
                            prev ? { ...prev, title: e.target.value } : prev
                          )
                        }
                        placeholder="Boss milestone title (max 10 words)"
                        className="w-full min-h-[42px] sm:min-h-[38px] rounded-lg border border-purple-500/35 bg-slate-950/80 px-3 py-1.5 pr-14 text-base sm:text-sm text-slate-100 focus:outline-none focus:border-purple-400"
                      />
                      <span
                        className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono ${
                          countWords(bossMilestone.title) > 10 ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        {countWords(bossMilestone.title)}/10w
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label="Boss milestone minutes"
                        value={bossMilestone.minutes}
                        onChange={(e) =>
                          setBossMilestone((prev) =>
                            prev ? { ...prev, minutes: Number(e.target.value) } : prev
                          )
                        }
                        className="min-h-[42px] sm:min-h-[38px] rounded-lg border border-purple-500/35 bg-slate-950/80 px-2 py-1.5 text-base sm:text-xs font-mono text-purple-200 focus:outline-none focus:border-purple-400"
                      >
                        {[15, 30, 45, 60].map((m) => (
                          <option key={m} value={m}>
                            {m}m
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Boss milestone day"
                        value={bossMilestone.dayOffset}
                        onChange={(e) =>
                          setBossMilestone((prev) =>
                            prev ? { ...prev, dayOffset: Number(e.target.value) } : prev
                          )
                        }
                        className="min-h-[42px] sm:min-h-[38px] rounded-lg border border-purple-500/35 bg-slate-950/80 px-2 py-1.5 text-base sm:text-xs text-purple-200 focus:outline-none focus:border-purple-400"
                      >
                        {dayOptions.map((offset) => (
                          <option key={offset} value={offset}>
                            {formatDayOptionLabel(offset)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="text-[11px] font-mono text-slate-400">
                  {rotaPreviewSchedule.unscheduled.length > 0 ? (
                    <span className="text-amber-300">
                      {rotaPreviewSchedule.scheduled.length} scheduled · {rotaPreviewSchedule.unscheduled.length} overflow left unscheduled
                    </span>
                  ) : (
                    <span>{rotaPreviewSchedule.scheduled.length} quest(s) fit your rota</span>
                  )}
                </div>
                <div className="flex items-center gap-3 ml-auto">
                  <TactileButton
                    onClick={handleClose}
                    className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-slate-100 cursor-pointer"
                  >
                    Cancel
                  </TactileButton>
                  <TactileButton
                    lift
                    type="submit"
                    disabled={isSaving || rotaPreviewSchedule.scheduled.length === 0}
                    className="min-h-[44px] px-5 py-2 rounded-xl system-btn-primary font-semibold text-sm disabled:opacity-60 transition-all cursor-pointer"
                  >
                    {isSaving
                      ? 'Saving...'
                      : rotaPreviewSchedule.unscheduled.length > 0
                        ? `Save ${rotaPreviewSchedule.scheduled.length} Scheduled`
                        : 'Save Goal & Quests'}
                  </TactileButton>
                </div>
              </div>
            </div>
          )}
        </form>
      </motion.div>
    </motion.div>
  );
};
