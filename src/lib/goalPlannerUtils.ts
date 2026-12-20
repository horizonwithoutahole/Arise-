export type GoalFactStatus = 'verified' | 'user_outline' | 'estimated' | 'user_provided';
export type PlanProvenance = 'user_outline' | 'search_verified' | 'unit_only';

export interface GroundedSourceLink {
  title: string;
  url: string;
}

export interface ClarifyQuestion {
  id: string;
  question: string;
  options: string[];
  defaultOption: string;
  kind?: 'progress' | 'level' | 'schedule' | 'scope' | 'focus';
}

export interface GoalFactAssumption {
  item_name: string;
  unit_name: string;
  total_units: number;
  typical_minutes_per_unit: number;
  already_completed?: number;
  study_days_per_week?: number;
  source: string;
  sourceUrl?: string;
  sources?: GroundedSourceLink[];
  outline_items?: string[];
  confidence?: 'high' | 'medium' | 'low';
  status: GoalFactStatus;
}

export interface GoalPaceMath {
  totalUnits: number;
  alreadyCompleted: number;
  remainingUnits: number;
  activeDays: number;
  totalMinutesNeeded: number;
  totalHoursLabel: string;
  unitsPerDayAtBudget: number;
  estimatedDaysAtBudget: number;
  requiredUnitsPerDay: number;
  requiredMinutesPerDay: number;
  isOverDeadline: boolean;
  daysDelta: number;
}

export interface RecalculableQuestStep {
  id: string;
  title: string;
  dailyActions?: string[];
  minutes: number;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A';
  dayOffset: number;
}

export interface RecalculableBossStep {
  title: string;
  minutes: number;
  dayOffset: number;
}

const QUANTITY_WITH_UNIT_REGEX =
  /\b(\d+(?:\.\d+)?)\s*(pages?|pgs?|pp|chapters?|ch|lectures?|videos?|episodes?|ep|modules?|lessons?|units?|questions?|qs|problems?|items?|cards?|hours?|hrs?|h|minutes?|mins?|m|miles?|mi|km|k|meters?|steps?|reps?|sets?|pushups?|pullups?|squats?|words?|books?|papers?|tests?|practice\s+tests?|dollars?)\b/i;

const QUANTITY_WITH_UNIT_GLOBAL_REGEX =
  /\b(\d+(?:\.\d+)?)\s*(pages?|pgs?|pp|chapters?|ch|lectures?|videos?|episodes?|ep|modules?|lessons?|units?|questions?|qs|problems?|items?|cards?|hours?|hrs?|h|minutes?|mins?|m|miles?|mi|km|k|meters?|steps?|reps?|sets?|pushups?|pullups?|squats?|words?|books?|papers?|tests?|practice\s+tests?|dollars?)\b/gi;

const DURATION_PHRASE_REGEX =
  /\b(?:in|for|over|within)\s+\d+(?:\.\d+)?\s*(?:days?|weeks?|wks?|months?|mos?|years?|yrs?)\b/gi;

const VERB_NUMBER_REGEX =
  /\b(?:read|solve|do|complete|finish|watch|study|learn|write|run|walk|bike|swim|lift|save|earn|meditate|practice|review|memorize)\s+\d+(?:\.\d+)?\b/i;

const STANDALONE_NUMBER_REGEX =
  /(?<!\b(?:step|level|part|series|phase|tier|grade|version|ver|edition|unit|chapter|module|n|b|c)\s)\b\d+(?:\.\d+)?\b/i;

const KNOWN_ITEM_REGEX =
  /\b(?:coursera|udemy|edx|khan\s+academy|mit\s+ocw|cs50|odin\s+project|freecodecamp|leetcode|neetcode|blind\s+75|grind\s+75|uworld|amboss|anki|kaplan|princeton\s+review|barbri|themis|becker|aws|gcp|azure|comptia|cissp|pmp|cfa|cpa|mcat|lsat|gmat|gre|sat|act|usmle|nclex|bar\s+exam|toefl|ielts|jlpt|hsk|dele|delf|couch\s+to\s+5k|c25k|p90x|stronglifts|starting\s+strength|duolingo|genki|minna\s+no\s+nihongo|atomic\s+habits|deep\s+work|cracking\s+the\s+coding\s+interview|pragmatic\s+programmer|clean\s+code|designing\s+data[- ]intensive\s+applications|ddia|sicp|clrs)\b/i;

const ITEM_TYPE_KEYWORD_REGEX =
  /\b(?:book|textbook|novel|course|bootcamp|curriculum|syllabus|certificate|certification|exam|qbank|question\s+bank|workbook|program|guide|manual|specialization|playlist|prep)\b/i;

const GENERIC_PHRASE_REGEX =
  /^(?:get\s+fit|get\s+in\s+shape|stay\s+fit|lose\s+weight|gain\s+weight|build\s+muscle|eat\s+health(?:y|ier)|drink\s+(?:more\s+)?water|sleep\s+(?:better|more|earlier)|wake\s+up\s+early|be\s+(?:more\s+)?productive|save\s+money|spend\s+less|reduce\s+screen\s+time|meditate(?:\s+daily)?|journal(?:\s+daily)?|work\s+out(?:\s+daily)?|exercise(?:\s+daily)?|stretch(?:\s+daily)?|clean\s+my\s+room|declutter|build\s+discipline|improve\s+posture|learn\s+(?:to\s+)?(?:code|coding|programming|guitar|piano|spanish|french|japanese|german|korean|cooking)|read\s+(?:more|daily|every\s+day|books?)|study\s+(?:more|hard|harder|daily)|practice\s+(?:daily|more|guitar|piano|coding|math)|take\s+a\s+course|read\s+a\s+book)$/i;

const ITEM_ACTION_PREFIX_REGEX =
  /^(?:read|finish|complete|pass|ace|study(?:\s+for)?|prep(?:\s+for)?|prepare\s+for|work\s+through|watch|take|master|clear)\s+(.+)$/i;

function stripDurationPhrases(text: string): string {
  return text.replace(DURATION_PHRASE_REGEX, ' ').replace(/\s{2,}/g, ' ').trim();
}

export type QuestionBankApproach = 'randomized' | 'system_by_system';

export const POPULAR_QUESTION_BANKS: string[] = [
  'UWorld Step 2 CK',
  'UWorld Step 1',
  'AMBOSS',
  'Kaplan Qbank',
  'LeetCode / NeetCode',
  'Anki Deck',
];

const KNOWN_QUESTION_BANK_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'UWorld Step 2 CK', regex: /\buworld\b.*\bstep\s*2(?:\s*ck)?\b|\bstep\s*2(?:\s*ck)?\b.*\buworld\b/i },
  { label: 'UWorld Step 1', regex: /\buworld\b.*\bstep\s*1\b|\bstep\s*1\b.*\buworld\b/i },
  { label: 'UWorld Step 3', regex: /\buworld\b.*\bstep\s*3\b|\bstep\s*3\b.*\buworld\b/i },
  { label: 'UWorld MCAT', regex: /\buworld\b.*\bmcat\b|\bmcat\b.*\buworld\b/i },
  { label: 'UWorld NCLEX', regex: /\buworld\b.*\bnclex\b|\bnclex\b.*\buworld\b/i },
  { label: 'UWorld', regex: /\buworld\b|\buw\b/i },
  { label: 'AMBOSS', regex: /\bamboss\b/i },
  { label: 'Kaplan', regex: /\bkaplan\b/i },
  { label: 'USMLE-Rx', regex: /\busmle[- ]?rx\b/i },
  { label: 'TrueLearn', regex: /\btruelearn\b/i },
  { label: 'COMBANK', regex: /\bcombank\b/i },
  { label: 'COMQUEST', regex: /\bcomquest\b/i },
  { label: 'MKSAP', regex: /\bmksap\b/i },
  { label: 'Passmedicine', regex: /\bpassmedicine\b|\bpassmed\b/i },
  { label: 'Pastest', regex: /\bpastest\b/i },
  { label: 'Quesmed', regex: /\bquesmed\b/i },
  { label: 'NEETCode', regex: /\bneetcode\b/i },
  { label: 'Blind 75', regex: /\bblind\s*75\b/i },
  { label: 'Grind 75', regex: /\bgrind\s*75\b/i },
  { label: 'LeetCode', regex: /\bleetcode\b/i },
  { label: 'Magoosh', regex: /\bmagoosh\b/i },
  { label: 'AdaptiBar', regex: /\badaptibar\b/i },
  { label: 'Barbri', regex: /\bbarbri\b/i },
  { label: 'Themis', regex: /\bthemis\b/i },
  { label: 'Becker', regex: /\bbecker\b/i },
  { label: 'Blueprint', regex: /\bblueprint\b/i },
  { label: '7Sage', regex: /\b7sage\b/i },
  { label: 'LSAT Demon', regex: /\blsat\s*demon\b/i },
  { label: 'Manhattan Prep', regex: /\bmanhattan\s*prep\b/i },
  { label: 'Princeton Review', regex: /\bprinceton\s*review\b/i },
  { label: 'Khan Academy', regex: /\bkhan\s*academy\b/i },
  { label: 'Anki', regex: /\banki\b/i },
];

export function extractNamedQuestionBank(goalTitle: string): string | null {
  const trimmed = goalTitle.trim();
  if (!trimmed) return null;

  for (const entry of KNOWN_QUESTION_BANK_PATTERNS) {
    if (entry.regex.test(trimmed)) {
      return entry.label;
    }
  }

  // Catch explicit "<Name> question bank" or "<Name> qbank" (skip generic words like "the", "a", "my")
  const explicitMatch = trimmed.match(
    /\b([A-Za-z0-9][A-Za-z0-9&+.-]*(?:\s+[A-Za-z0-9][A-Za-z0-9&+.-]*){0,3})\s+(?:question\s+bank|qbank|q-bank)\b/i
  );
  if (explicitMatch && explicitMatch[1]) {
    const candidate = explicitMatch[1]
      .replace(/^(?:solve|finish|complete|do|the|a|an|my|entire|full|whole|this|that|\d+)\s+/gi, '')
      .trim();
    const genericPrefixes = /^(?:questions?|the|a|an|my|this|that|new|medical|exam|online|practice|\d+)$/i;
    if (candidate.length >= 2 && !genericPrefixes.test(candidate)) {
      return candidate;
    }
  }

  return null;
}

export const UWORLD_STEP_2_CK_SYSTEMS: string[] = [
  'Allergy & Immunology',
  'Biostatistics & Epidemiology',
  'Cardiovascular System',
  'Dermatology',
  'Ear, Nose & Throat (ENT)',
  'Endocrine, Diabetes & Metabolism',
  'Female Reproductive System & Breast',
  'Gastrointestinal & Nutrition',
  'General Principles / Foundations',
  'Hematology & Oncology',
  'Infectious Diseases',
  'Male Reproductive System',
  'Nervous System',
  'Ophthalmology',
  'Poisoning & Environmental Exposure',
  'Pregnancy, Childbirth & Puerperium',
  'Psychiatric/Behavioral & Substance Use Disorder',
  'Pulmonary & Critical Care',
  'Renal, Urinary Systems & Electrolytes',
  'Rheumatology/Orthopedics & Sports',
  'Social Sciences (Ethics/Legal/Professional)',
  'Miscellaneous (Multisystem)',
];

export function getVerifiedQuestionBankSystems(
  input: string | null | undefined
): { bankLabel: string; systems: string[]; source: string } | null {
  if (!input || !input.trim()) return null;
  const detected = extractNamedQuestionBank(input);
  if (detected === 'UWorld Step 2 CK') {
    return {
      bankLabel: 'UWorld Step 2 CK',
      systems: [...UWORLD_STEP_2_CK_SYSTEMS],
      source: 'UWorld Step 2 CK official system taxonomy',
    };
  }
  return null;
}

export function shouldRunGoalFactLookupClient(goalTitle: string): {
  shouldLookup: boolean;
  reason: string;
} {
  const rawTrimmed = goalTitle.trim();
  const trimmed = stripDurationPhrases(rawTrimmed) || rawTrimmed;
  if (!trimmed || trimmed.length < 3) {
    return { shouldLookup: false, reason: 'empty_or_too_short' };
  }

  // Always look up structure/categories for a named question bank, even if the user typed a question count (e.g., "4000 UWorld Step 2 CK questions")
  if (extractNamedQuestionBank(rawTrimmed)) {
    return { shouldLookup: true, reason: 'named_question_bank_structure' };
  }

  if (
    QUANTITY_WITH_UNIT_REGEX.test(trimmed) ||
    VERB_NUMBER_REGEX.test(trimmed) ||
    STANDALONE_NUMBER_REGEX.test(trimmed)
  ) {
    return { shouldLookup: false, reason: 'user_typed_quantity' };
  }

  if (GENERIC_PHRASE_REGEX.test(trimmed)) {
    return { shouldLookup: false, reason: 'generic_goal' };
  }

  if (KNOWN_ITEM_REGEX.test(trimmed)) {
    return { shouldLookup: true, reason: 'known_real_world_item' };
  }

  if (ITEM_TYPE_KEYWORD_REGEX.test(trimmed)) {
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    if (tokens.length >= 3) {
      return { shouldLookup: true, reason: 'specific_item_keyword' };
    }
  }

  if (/["'“”].{2,}["'“”]/.test(trimmed)) {
    return { shouldLookup: true, reason: 'quoted_item_title' };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const nonFirstProperWords = words.slice(1).filter((w) => /^[A-Z][a-zA-Z0-9'-]{1,}$/.test(w));
  if (nonFirstProperWords.length >= 1) {
    return { shouldLookup: true, reason: 'proper_noun_item' };
  }

  const prefixMatch = trimmed.match(ITEM_ACTION_PREFIX_REGEX);
  if (prefixMatch && prefixMatch[1]) {
    const rest = prefixMatch[1].trim();
    const restWords = rest.split(/\s+/).filter(Boolean);
    const genericSubjects = new Set([
      'more',
      'daily',
      'better',
      'hard',
      'harder',
      'books',
      'book',
      'a book',
      'a course',
      'coding',
      'programming',
      'fitness',
      'spanish',
      'french',
      'guitar',
      'piano',
      'math',
      'english',
      'habits',
      'work',
      'school',
      'exams',
    ]);
    if (restWords.length >= 2 && !genericSubjects.has(rest.toLowerCase())) {
      return { shouldLookup: true, reason: 'named_subject_after_action' };
    }
  }

  return { shouldLookup: false, reason: 'generic_goal' };
}

function normalizeUnitName(rawUnit: string): string {
  const u = rawUnit.trim().toLowerCase();
  if (u === 'pgs' || u === 'pp' || u === 'page') return 'pages';
  if (u === 'ch' || u === 'chapter') return 'chapters';
  if (u === 'qs' || u === 'question') return 'questions';
  if (u === 'problem') return 'problems';
  if (u === 'hrs' || u === 'h' || u === 'hour') return 'hours';
  if (u === 'mins' || u === 'm' || u === 'minute') return 'minutes';
  if (u === 'lecture') return 'lectures';
  if (u === 'video') return 'videos';
  if (u === 'ep' || u === 'episode') return 'episodes';
  if (u === 'module') return 'modules';
  if (u === 'lesson') return 'lessons';
  if (u === 'unit') return 'units';
  if (u === 'mi') return 'miles';
  return u;
}

function defaultMinutesPerUnit(unitName: string): number {
  if (unitName === 'pages') return 2;
  if (unitName === 'questions' || unitName === 'problems' || unitName === 'cards') return 2;
  if (unitName === 'hours') return 60;
  if (unitName === 'minutes') return 1;
  if (unitName === 'chapters' || unitName === 'modules' || unitName === 'lectures') return 35;
  if (unitName === 'lessons' || unitName === 'videos' || unitName === 'episodes') return 20;
  if (unitName === 'miles') return 10;
  if (unitName === 'km' || unitName === 'k') return 6;
  return 15;
}

export function extractUserTypedQuantity(goalTitle: string): GoalFactAssumption | null {
  const withoutDuration = stripDurationPhrases(goalTitle);
  const matches = Array.from(withoutDuration.matchAll(QUANTITY_WITH_UNIT_GLOBAL_REGEX));
  const match = matches[0] ?? Array.from(goalTitle.matchAll(QUANTITY_WITH_UNIT_GLOBAL_REGEX))[0];
  if (!match) return null;
  const qty = Number(match[1]);
  if (!Number.isFinite(qty) || qty <= 0) return null;
  const unitName = normalizeUnitName(match[2]);
  return {
    item_name: (withoutDuration || goalTitle).trim().slice(0, 100),
    unit_name: unitName,
    total_units: Math.round(qty * 100) / 100,
    typical_minutes_per_unit: defaultMinutesPerUnit(unitName),
    source: 'Typed in goal',
    status: 'user_provided',
  };
}

export function singularizeUnit(unitName: string): string {
  const clean = unitName.trim();
  if (clean.endsWith('s') && clean.length > 3 && !clean.endsWith('ss')) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function formatDurationCompact(totalMinutes: number): string {
  const rounded = Math.max(1, Math.round(totalMinutes));
  if (rounded < 60) return `${rounded}m`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function parsePastedOutline(rawText: string): string[] {
  if (!rawText || !rawText.trim()) return [];
  const lines = rawText.split(/\r?\n/);
  const HEADER_NOISE = /^(?:table of contents|contents|syllabus|outline|curriculum|schedule|chapters|modules)$/i;
  const seen = new Set<string>();
  const items: string[] = [];

  for (const line of lines) {
    const cleaned = line
      .trim()
      .replace(/^\s*#{1,6}\s+/, '')
      .replace(/^\s*(?:\[[ xX]\]|[-*•·‣◦–—]+)\s+/, '')
      .replace(/^\s*\d+[.)]\s+/, '')
      .replace(/:\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
    if (cleaned.length < 2) continue;
    if (HEADER_NOISE.test(cleaned)) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(cleaned);
    if (items.length >= 120) break;
  }

  return items;
}

export function buildDeterministicClarifyQuestions(params: {
  goalTitle: string;
  mode: GoalBreakdownMode;
  hasPastedOutline: boolean;
}): ClarifyQuestion[] {
  const { mode, hasPastedOutline } = params;

  if (mode === 'reading') {
    return [
      {
        id: 'current_progress',
        question: 'Where are you starting in this reading?',
        options: ['Starting fresh', 'Partway through', 'Re-reading key parts'],
        defaultOption: 'Starting fresh',
        kind: 'progress',
      },
      {
        id: 'reading_style',
        question: 'How do you want each session focused?',
        options: ['Direct reading only', 'Reading + brief highlight', 'Slow deep study'],
        defaultOption: 'Direct reading only',
        kind: 'focus',
      },
      {
        id: 'schedule_cadence',
        question: 'How many days per week will you read?',
        options: ['7 days / week', '6 days / week', '5 days / week'],
        defaultOption: '7 days / week',
        kind: 'schedule',
      },
    ];
  }

  if (mode === 'question_bank') {
    return [
      {
        id: 'current_progress',
        question: 'How much of the question bank is already done?',
        options: ['Starting at zero', 'Under 25% done', '25–50% done', 'Over 50% done'],
        defaultOption: 'Starting at zero',
        kind: 'progress',
      },
      {
        id: 'review_style',
        question: 'How should missed questions be reviewed?',
        options: ['Weekly review day', 'Same-day rationale check', 'Both weekly & daily'],
        defaultOption: 'Weekly review day',
        kind: 'focus',
      },
      {
        id: 'schedule_cadence',
        question: 'How many days per week will you study?',
        options: ['6 days / week', '7 days / week', '5 days / week'],
        defaultOption: '6 days / week',
        kind: 'schedule',
      },
    ];
  }

  return [
    {
      id: 'experience_level',
      question: 'What is your current starting level for this goal?',
      options: ['Beginner', 'Know the basics', 'Intermediate'],
      defaultOption: 'Beginner',
      kind: 'level',
    },
    ...(hasPastedOutline
      ? []
      : [
          {
            id: 'focus_style',
            question: 'What kind of daily tasks work best for you?',
            options: ['Hands-on drills', 'Balanced learn + build', 'Timed practice blocks'],
            defaultOption: 'Balanced learn + build',
            kind: 'focus' as const,
          },
        ]),
    {
      id: 'schedule_cadence',
      question: 'How many days per week will you execute?',
      options: ['6 days / week', '7 days / week', '5 days / week'],
      defaultOption: '6 days / week',
      kind: 'schedule',
    },
  ];
}

export function parseStudyDaysFromAnswers(answers: Record<string, string>): number | null {
  for (const val of Object.values(answers)) {
    const match = val.match(/\b([3-7])\s*days?\b/i);
    if (match) return Number(match[1]);
    if (/\bevery\s*day\b|\bdaily\b/i.test(val)) return 7;
  }
  return null;
}

export function buildActiveDayOffsets(horizon: number, studyDaysPerWeek = 7): number[] {
  const safeHorizon = Math.min(365, Math.max(1, Math.round(horizon)));
  const clampedDays = Math.min(7, Math.max(1, Math.round(studyDaysPerWeek)));
  if (clampedDays >= 7) {
    return Array.from({ length: safeHorizon }, (_, i) => i);
  }
  const active: number[] = [];
  for (let d = 0; d < safeHorizon; d++) {
    const dayInWeek = d % 7;
    if (dayInWeek < clampedDays) {
      active.push(d);
    }
  }
  return active.length > 0 ? active : [0];
}

export function computeGoalPaceMath(params: {
  totalUnits: number;
  minutesPerUnit: number;
  dailyMinutes: number;
  targetDays: number;
  alreadyCompleted?: number;
  studyDaysPerWeek?: number;
}): GoalPaceMath {
  const totalUnits = Math.max(0.1, Number(params.totalUnits) || 1);
  const alreadyCompleted = Math.min(
    Math.max(0, totalUnits - 0.1),
    Math.max(0, Number(params.alreadyCompleted) || 0)
  );
  const remainingUnits = Math.max(0.1, Number((totalUnits - alreadyCompleted).toFixed(2)));
  const minutesPerUnit = Math.max(0.1, Number(params.minutesPerUnit) || 1);
  const dailyMinutes = Math.max(5, Number(params.dailyMinutes) || 30);
  const targetDays = Math.max(1, Math.round(Number(params.targetDays) || 14));
  const studyDaysPerWeek = Math.min(7, Math.max(1, Math.round(params.studyDaysPerWeek ?? 7)));
  const activeDays = buildActiveDayOffsets(targetDays, studyDaysPerWeek).length;

  const totalMinutesNeeded = Math.max(1, Math.round(remainingUnits * minutesPerUnit));
  const unitsPerDayAtBudget = Math.max(0.1, Number((dailyMinutes / minutesPerUnit).toFixed(1)));
  const activeDaysNeeded = Math.max(1, Math.ceil(totalMinutesNeeded / dailyMinutes));
  const estimatedDaysAtBudget =
    studyDaysPerWeek >= 7
      ? activeDaysNeeded
      : Math.max(1, Math.ceil((activeDaysNeeded * 7) / studyDaysPerWeek));
  const requiredUnitsPerDay = Math.max(0.1, Number((remainingUnits / Math.max(1, activeDays)).toFixed(1)));
  const requiredMinutesPerDay = Math.max(1, Math.ceil(totalMinutesNeeded / Math.max(1, activeDays)));
  const daysDelta = estimatedDaysAtBudget - targetDays;

  return {
    totalUnits,
    alreadyCompleted,
    remainingUnits,
    activeDays,
    totalMinutesNeeded,
    totalHoursLabel: formatDurationCompact(totalMinutesNeeded),
    unitsPerDayAtBudget,
    estimatedDaysAtBudget,
    requiredUnitsPerDay,
    requiredMinutesPerDay,
    isOverDeadline: estimatedDaysAtBudget > targetDays,
    daysDelta,
  };
}

export function mapMinutesToQuestRank(minutes: number): 'E' | 'D' | 'C' | 'B' | 'A' {
  if (minutes <= 15) return 'E';
  if (minutes <= 30) return 'D';
  if (minutes <= 45) return 'C';
  if (minutes <= 55) return 'B';
  return 'A';
}

export interface PhaseDayRange {
  phaseIndex: number;
  startOffset: number;
  endOffset: number;
  dayCount: number;
  unitStart?: number;
  unitEnd?: number;
}

export interface ExpandedDailyQuest {
  title: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
  dayOffset: number;
  minutes: number;
  phaseIndex: number;
  isBoss?: boolean;
}

function capitalizeUnit(unit: string): string {
  const clean = unit.trim();
  if (!clean) return 'Units';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export type GoalBreakdownMode = 'reading' | 'question_bank' | 'general';

export function detectGoalBreakdownMode(
  goalTitle?: string,
  fact?: GoalFactAssumption | null
): GoalBreakdownMode {
  const unit = (fact?.unit_name ?? '').trim().toLowerCase();
  const title = (goalTitle ?? fact?.item_name ?? '').trim().toLowerCase();

  if (
    ['questions', 'question', 'problems', 'problem', 'cards', 'card', 'tests', 'test', 'practice tests'].includes(
      unit
    ) ||
    /\b(?:questions?|qbank|question\s+bank|uworld|amboss|kaplan|leetcode|neetcode|blind\s+75|grind\s+75|anki|flashcards?|practice\s+tests?|mock\s+exams?|mcqs?)\b/i.test(
      title
    )
  ) {
    return 'question_bank';
  }

  if (
    ['pages', 'page', 'chapters', 'chapter', 'books', 'book'].includes(unit) ||
    (/\b(?:read|book|textbook|novel)\b/i.test(title) &&
      !/\b(?:exam|test|qbank|question|cert|certification)\b/i.test(title))
  ) {
    return 'reading';
  }

  return 'general';
}

export function isWeeklyReviewDayOffset(
  dayOffset: number,
  horizon: number,
  mode: GoalBreakdownMode
): boolean {
  return mode === 'question_bank' && horizon >= 10 && (dayOffset + 1) % 7 === 0 && dayOffset < horizon - 1;
}

export function computeSolveDaysCount(horizon: number, mode: GoalBreakdownMode): number {
  if (mode !== 'question_bank' || horizon < 10) return Math.max(1, horizon);
  let count = 0;
  for (let d = 0; d < horizon; d++) {
    if (!isWeeklyReviewDayOffset(d, horizon, mode)) count++;
  }
  return Math.max(1, count);
}

function formatDayUnitSliceLabel(
  slotIndex: number,
  slotTotal: number,
  fact: GoalFactAssumption,
  alreadyCompleted = 0
): string {
  const totalUnits = Math.max(0.1, fact.total_units);
  const offsetUnits = Math.min(Math.max(0, totalUnits - 1), Math.max(0, Math.floor(alreadyCompleted)));
  const remainingUnits = Math.max(0.1, totalUnits - offsetUnits);
  const unitName = fact.unit_name || 'units';

  if (remainingUnits >= slotTotal) {
    const startUnit = offsetUnits + Math.floor((slotIndex * remainingUnits) / slotTotal) + 1;
    const endUnit = Math.max(
      startUnit,
      offsetUnits + Math.floor(((slotIndex + 1) * remainingUnits) / slotTotal)
    );
    if (startUnit === endUnit) {
      return `${capitalizeUnit(singularizeUnit(unitName))} ${startUnit}`;
    }
    return `${capitalizeUnit(unitName)} ${startUnit}–${endUnit}`;
  }

  const unitCount = Math.max(1, Math.round(remainingUnits));
  const localUnit = Math.min(unitCount, Math.floor((slotIndex * unitCount) / slotTotal) + 1);
  const unitNum = offsetUnits + localUnit;
  const spanStart = Math.floor(((localUnit - 1) * slotTotal) / unitCount);
  const spanEnd = Math.max(spanStart, Math.floor((localUnit * slotTotal) / unitCount) - 1);
  const singleLabel = `${capitalizeUnit(singularizeUnit(unitName))} ${unitNum}`;
  if (spanEnd > spanStart) {
    const part = slotIndex - spanStart + 1;
    const totalParts = spanEnd - spanStart + 1;
    return `${singleLabel} · Part ${part}/${totalParts}`;
  }
  return singleLabel;
}

export function computePhaseTimelineInfo(
  phaseCount: number,
  targetDays: number,
  fact?: GoalFactAssumption | null,
  goalTitle?: string
): PhaseDayRange[] {
  const K = Math.max(0, Math.round(phaseCount));
  if (K === 0) return [];
  const horizon = Math.min(365, Math.max(1, Math.round(targetDays)));
  const hasUnits = Boolean(fact && fact.total_units > 0);
  const totalUnits = fact?.total_units ?? 0;
  const offsetUnits = Math.min(
    Math.max(0, totalUnits - 1),
    Math.max(0, Math.floor(fact?.already_completed ?? 0))
  );
  const remainingUnits = Math.max(0.1, totalUnits - offsetUnits);
  const studyDaysPerWeek = Math.min(7, Math.max(1, Math.round(fact?.study_days_per_week ?? 7)));
  const mode = detectGoalBreakdownMode(goalTitle, fact);
  const activeDayOffsets = buildActiveDayOffsets(horizon, studyDaysPerWeek);

  if (horizon >= K) {
    const solveSlotByDay = new Map<number, number>();
    let solveSlotsTotal = 0;
    activeDayOffsets.forEach((d, idx) => {
      if (!isWeeklyReviewDayOffset(idx, activeDayOffsets.length, mode)) {
        solveSlotByDay.set(d, solveSlotsTotal);
        solveSlotsTotal++;
      }
    });
    solveSlotsTotal = Math.max(1, solveSlotsTotal);

    const ranges: PhaseDayRange[] = [];
    for (let i = 0; i < K; i++) {
      const startOffset = Math.floor((i * horizon) / K);
      const endOffset = Math.max(startOffset, Math.floor(((i + 1) * horizon) / K) - 1);
      const activeInPhase = activeDayOffsets.filter((d) => d >= startOffset && d <= endOffset);
      const dayCount = activeInPhase.length > 0 ? activeInPhase.length : endOffset - startOffset + 1;
      let unitStart: number | undefined;
      let unitEnd: number | undefined;

      if (hasUnits && totalUnits > 0) {
        let firstSlot: number | undefined;
        let lastSlot: number | undefined;
        for (const d of activeInPhase) {
          const s = solveSlotByDay.get(d);
          if (s !== undefined) {
            if (firstSlot === undefined) firstSlot = s;
            lastSlot = s;
          }
        }
        if (firstSlot !== undefined && lastSlot !== undefined) {
          if (remainingUnits >= solveSlotsTotal) {
            unitStart = offsetUnits + Math.floor((firstSlot * remainingUnits) / solveSlotsTotal) + 1;
            unitEnd = Math.max(
              unitStart,
              offsetUnits + Math.floor(((lastSlot + 1) * remainingUnits) / solveSlotsTotal)
            );
          } else {
            const unitCount = Math.max(1, Math.round(remainingUnits));
            unitStart = offsetUnits + Math.min(unitCount, Math.floor((firstSlot * unitCount) / solveSlotsTotal) + 1);
            unitEnd = Math.min(
              offsetUnits + unitCount,
              Math.max(unitStart, offsetUnits + Math.floor((lastSlot * unitCount) / solveSlotsTotal) + 1)
            );
          }
        }
      }

      ranges.push({
        phaseIndex: i,
        startOffset,
        endOffset,
        dayCount,
        ...(unitStart !== undefined ? { unitStart, unitEnd } : {}),
      });
    }
    return ranges;
  }

  return Array.from({ length: K }, (_, i) => {
    const day = Math.min(horizon - 1, Math.floor((i * horizon) / K));
    return {
      phaseIndex: i,
      startOffset: day,
      endOffset: day,
      dayCount: 1,
    };
  });
}

export function formatPhaseSpanLabel(range: PhaseDayRange): string {
  const startLabel = range.startOffset === 0 ? 'Today' : `Day ${range.startOffset + 1}`;
  if (range.startOffset === range.endOffset) {
    return `${startLabel} · 1 quest`;
  }
  const endLabel = `Day ${range.endOffset + 1}`;
  return `${startLabel}–${endLabel} · ${range.dayCount} daily quests`;
}

const GENERAL_CONTINUATION_LENSES = [
  'Core session',
  'Guided practice',
  'Focused drill',
  'Applied session',
  'Consolidate & check',
];

const QUESTION_BANK_DEFAULT_ACTIONS = [
  'timed set, solve & flag misses',
  'review wrong-answer rationales',
  'timed pacing drill & note misses',
];

const TRIVIAL_SETUP_REGEX =
  /\b(?:install|download|uninstall|sign\s*up|log\s*in|create\s+(?:an?\s+)?account|buy|purchase|subscribe|set\s*up\s+(?:the\s+|your\s+)?(?:app|software|account|workspace|environment|folder|tracker|calendar|schedule|deck|tools|system)|configure\s+(?:the\s+|your\s+)?(?:app|settings|workspace|tools|account)|organize\s+(?:folders|desk|workspace|bookmarks)|make\s+(?:a\s+)?(?:study\s+)?schedule|plan\s+(?:your\s+)?calendar)\b/i;

function stripDayAndUnitNoise(text: string): string {
  return text
    .trim()
    .replace(/^(?:day\s+\d+\s*[:\-–.]?\s*)/i, '')
    .replace(/\s*\(Day\s+\d+\/\d+\)$/i, '')
    .trim();
}

function cleanActionList(rawActions: string[] | undefined): string[] {
  if (!Array.isArray(rawActions)) return [];
  return rawActions
    .map(stripDayAndUnitNoise)
    .filter((a) => a.length > 0 && !TRIVIAL_SETUP_REGEX.test(a));
}

export function buildUnitBasedPlan(params: {
  goalTitle: string;
  targetDays: number;
  dailyMinutes: number;
  fact: GoalFactAssumption | null;
  outlineItems?: string[];
}): {
  steps: RecalculableQuestStep[];
  bossMilestone: RecalculableBossStep;
  systemNotice: string;
  provenance: PlanProvenance;
} {
  const horizon = Math.min(365, Math.max(1, Math.round(params.targetDays)));
  const mode = detectGoalBreakdownMode(params.goalTitle, params.fact);
  const rank = mapMinutesToQuestRank(params.dailyMinutes);
  const cleanOutline = (params.outlineItems ?? []).filter((s) => s.trim().length > 0);
  const provenance: PlanProvenance =
    cleanOutline.length > 0 ? 'user_outline' : 'unit_only';

  const phaseCount = Math.min(6, Math.max(4, cleanOutline.length > 0 ? Math.min(6, cleanOutline.length) : 5));
  const steps: RecalculableQuestStep[] = [];

  if (cleanOutline.length > 0) {
    for (let i = 0; i < phaseCount; i++) {
      const start = Math.floor((i * cleanOutline.length) / phaseCount);
      const end = Math.max(start + 1, Math.floor(((i + 1) * cleanOutline.length) / phaseCount));
      const slice = cleanOutline.slice(start, end);
      const label =
        slice.length === 1
          ? slice[0]
          : `Phase ${i + 1}: ${slice[0].slice(0, 32)}`;
      steps.push({
        id: `unit_phase_${Date.now()}_${i}`,
        title: label.slice(0, 90),
        dailyActions: slice.map((item) =>
          mode === 'reading' ? `Read ${item}` : item
        ),
        minutes: params.dailyMinutes,
        difficulty: rank,
        dayOffset: Math.floor((i * horizon) / phaseCount),
      });
    }
  } else {
    const labels =
      mode === 'reading'
        ? [
            'Opening Reading Block',
            'Early-Mid Reading Block',
            'Core Reading Block',
            'Late-Mid Reading Block',
            'Final Reading Block',
          ]
        : mode === 'question_bank'
          ? [
              'Foundations Timed Block',
              'Core Practice Block',
              'Targeted Weak-Area Block',
              'Mixed Timed Sets',
              'Final Timed Sweep',
            ]
          : [
              'Phase 1: Core Work',
              'Phase 2: Steady Progress',
              'Phase 3: Focused Practice',
              'Phase 4: Applied Execution',
              'Phase 5: Final Push',
            ];

    const defaultActions =
      mode === 'reading'
        ? ['Direct reading session']
        : mode === 'question_bank'
          ? [
              'Timed block — solve & flag misses',
              'Focused set — review wrong rationales',
              'Mixed timed drill — build pacing',
            ]
          : ['Core work session', 'Focused practice block'];

    labels.forEach((label, i) => {
      steps.push({
        id: `unit_phase_${Date.now()}_${i}`,
        title: label,
        dailyActions: defaultActions,
        minutes: params.dailyMinutes,
        difficulty: rank,
        dayOffset: Math.floor((i * horizon) / labels.length),
      });
    });
  }

  return {
    steps,
    bossMilestone: {
      title: `Complete ${params.goalTitle.trim().slice(0, 48)}`.slice(0, 90),
      minutes: 60,
      dayOffset: Math.max(0, horizon - 1),
    },
    systemNotice:
      cleanOutline.length > 0
        ? `[SYSTEM] Deterministic schedule compiled from ${cleanOutline.length} outline items.`
        : `[SYSTEM] Clean unit-based schedule compiled with zero invented topics.`,
    provenance,
  };
}

export function expandPhasesToFullTimeline(params: {
  goalTitle?: string;
  phases: RecalculableQuestStep[];
  bossMilestone: RecalculableBossStep | null;
  targetDays: number;
  fact?: GoalFactAssumption | null;
  expandAllDays: boolean;
  outlineItems?: string[];
  sessionsPerDay?: number;
  qbankApproach?: QuestionBankApproach;
}): ExpandedDailyQuest[] {
  const horizon = Math.min(365, Math.max(1, Math.round(params.targetDays)));
  const validPhases = params.phases.filter((p) => p.title.trim().length > 0);
  const result: ExpandedDailyQuest[] = [];
  const hasUnits = Boolean(params.fact && params.fact.total_units > 0);
  const alreadyCompleted = Math.max(0, Math.floor(params.fact?.already_completed ?? 0));
  const studyDaysPerWeek = Math.min(7, Math.max(1, Math.round(params.fact?.study_days_per_week ?? 7)));
  const mode = detectGoalBreakdownMode(params.goalTitle, params.fact);
  const sessionsPerDay = Math.min(4, Math.max(1, Math.round(params.sessionsPerDay ?? 1)));
  const isRandomizedQbank = mode === 'question_bank' && params.qbankApproach === 'randomized';
  const outlineList = isRandomizedQbank
    ? []
    : (params.outlineItems ?? params.fact?.outline_items ?? []).filter(
        (item) => item.trim().length > 0
      );

  const pushDailyQuestsWithSplits = (opts: {
    baseActionBody: string;
    dayOffset: number;
    phaseIndex: number;
    difficulty: 'E' | 'D' | 'C' | 'B' | 'A';
    minutes: number;
    unitRangeStart?: number;
    unitRangeEnd?: number;
    unitLabel?: string;
    singlePrefix?: string;
  }) => {
    if (sessionsPerDay <= 1) {
      const title = opts.singlePrefix
        ? `${opts.singlePrefix}: ${opts.baseActionBody}`
        : opts.baseActionBody;
      result.push({
        title: title.slice(0, 160),
        difficulty: opts.difficulty,
        dayOffset: opts.dayOffset,
        minutes: opts.minutes,
        phaseIndex: opts.phaseIndex,
      });
      return;
    }

    const perSessionMinutes = Math.max(10, Math.round(opts.minutes / sessionsPerDay));
    const perSessionRank = mapMinutesToQuestRank(perSessionMinutes);

    for (let s = 0; s < sessionsPerDay; s++) {
      let splitPrefix = '';
      if (
        opts.unitLabel &&
        typeof opts.unitRangeStart === 'number' &&
        typeof opts.unitRangeEnd === 'number'
      ) {
        const spanTotal = opts.unitRangeEnd - opts.unitRangeStart + 1;
        if (spanTotal >= sessionsPerDay) {
          const sliceStart = opts.unitRangeStart + Math.floor((s * spanTotal) / sessionsPerDay);
          const sliceEnd =
            s === sessionsPerDay - 1
              ? opts.unitRangeEnd
              : opts.unitRangeStart + Math.floor(((s + 1) * spanTotal) / sessionsPerDay) - 1;
          splitPrefix =
            sliceStart === sliceEnd
              ? `${capitalizeUnit(singularizeUnit(opts.unitLabel))} ${sliceStart} (Session ${s + 1}/${sessionsPerDay})`
              : `${capitalizeUnit(opts.unitLabel)} ${sliceStart}–${sliceEnd} (Session ${s + 1}/${sessionsPerDay})`;
        } else {
          splitPrefix = `${opts.singlePrefix || opts.unitLabel} (Session ${s + 1}/${sessionsPerDay})`;
        }
      }

      const title = splitPrefix
        ? `${splitPrefix}: ${opts.baseActionBody}`
        : `${opts.baseActionBody} (Session ${s + 1}/${sessionsPerDay})`;

      result.push({
        title: title.slice(0, 160),
        difficulty: perSessionRank,
        dayOffset: opts.dayOffset,
        minutes: perSessionMinutes,
        phaseIndex: opts.phaseIndex,
      });
    }
  };

  if (!params.expandAllDays) {
    validPhases.forEach((phase, idx) => {
      result.push({
        title: phase.title.trim().slice(0, 160),
        difficulty: phase.difficulty,
        dayOffset: Math.min(horizon - 1, Math.max(0, Math.round(phase.dayOffset))),
        minutes: phase.minutes,
        phaseIndex: idx,
      });
    });
  } else if (validPhases.length > 0) {
    const ranges = computePhaseTimelineInfo(
      validPhases.length,
      horizon,
      params.fact,
      params.goalTitle
    );
    const activeDayOffsets = buildActiveDayOffsets(horizon, studyDaysPerWeek);
    const activeDaySet = new Set(activeDayOffsets);

    if (horizon >= validPhases.length) {
      const solveSlotByDay = new Map<number, number>();
      const activeIdxByDay = new Map<number, number>();
      let solveSlotsTotal = 0;
      activeDayOffsets.forEach((d, idx) => {
        activeIdxByDay.set(d, idx);
        if (!isWeeklyReviewDayOffset(idx, activeDayOffsets.length, mode)) {
          solveSlotByDay.set(d, solveSlotsTotal);
          solveSlotsTotal++;
        }
      });
      solveSlotsTotal = Math.max(1, solveSlotsTotal);

      let lastReviewCoveredUnitEnd = alreadyCompleted;
      let highestSolvedUnitEnd = alreadyCompleted;

      ranges.forEach((range, phaseIdx) => {
        const phase = validPhases[phaseIdx];
        const rawBase = stripDayAndUnitNoise(phase.title).slice(0, 100);
        const baseTitle = TRIVIAL_SETUP_REGEX.test(rawBase)
          ? mode === 'question_bank'
            ? 'Core question block'
            : mode === 'reading'
              ? 'Core reading block'
              : 'Core practice block'
          : rawBase;

        let actions = cleanActionList(phase.dailyActions);
        if (actions.length === 0 && mode === 'question_bank') {
          actions = [
            `${QUESTION_BANK_DEFAULT_ACTIONS[0]} (${baseTitle})`,
            `${QUESTION_BANK_DEFAULT_ACTIONS[1]} (${baseTitle})`,
          ];
        }

        const activeDaysInRange: number[] = [];
        for (let dayOffset = range.startOffset; dayOffset <= range.endOffset; dayOffset++) {
          if (activeDaySet.has(dayOffset)) activeDaysInRange.push(dayOffset);
        }
        if (activeDaysInRange.length === 0) return;

        let prevActionIdx = -1;
        let sameActionRepeatCount = 0;

        activeDaysInRange.forEach((dayOffset, localIdx) => {
          const globalActiveIdx = activeIdxByDay.get(dayOffset) ?? dayOffset;

          // Question-bank weekly missed-question review day
          if (
            hasUnits &&
            params.fact &&
            isWeeklyReviewDayOffset(globalActiveIdx, activeDayOffsets.length, mode)
          ) {
            const windowStart = Math.max(alreadyCompleted + 1, lastReviewCoveredUnitEnd + 1);
            const windowEnd = Math.max(windowStart, highestSolvedUnitEnd);
            const unitPlural = capitalizeUnit(params.fact.unit_name || 'questions');
            const rangeText =
              windowEnd > windowStart
                ? `${unitPlural} ${windowStart}–${windowEnd}`
                : `${capitalizeUnit(singularizeUnit(unitPlural))} ${windowStart}`;
            lastReviewCoveredUnitEnd = windowEnd;

            result.push({
              title: `Missed-Question Review: Re-solve wrong & flagged from ${rangeText}`.slice(0, 160),
              difficulty: phase.difficulty,
              dayOffset,
              minutes: phase.minutes,
              phaseIndex: phaseIdx,
            });
            return;
          }

          const slotIdx = solveSlotByDay.get(dayOffset) ?? globalActiveIdx;
          let actionBody = baseTitle;

          if (isRandomizedQbank) {
            actionBody =
              QUESTION_BANK_DEFAULT_ACTIONS[localIdx % QUESTION_BANK_DEFAULT_ACTIONS.length];
            if (sessionsPerDay > 1) {
              actionBody = `Random timed block — solve & flag misses`;
            }
          } else if (outlineList.length > 0) {
            // When user explicitly selected/ordered systems or pasted an outline, map days cleanly across that exact ordered list without skipping items
            const startOutlineIdx = Math.min(
              outlineList.length - 1,
              Math.floor((slotIdx * outlineList.length) / solveSlotsTotal)
            );
            const endOutlineIdx =
              outlineList.length > solveSlotsTotal
                ? Math.max(
                    startOutlineIdx,
                    Math.min(
                      outlineList.length - 1,
                      Math.floor(((slotIdx + 1) * outlineList.length) / solveSlotsTotal) - 1
                    )
                  )
                : startOutlineIdx;
            const outlineItem = outlineList.slice(startOutlineIdx, endOutlineIdx + 1).join(' + ');
            if (mode === 'reading') {
              actionBody = `Read ${outlineItem}`;
            } else if (mode === 'question_bank') {
              const qbFlavor =
                QUESTION_BANK_DEFAULT_ACTIONS[localIdx % QUESTION_BANK_DEFAULT_ACTIONS.length];
              actionBody = `${outlineItem} — ${qbFlavor}`;
            } else {
              actionBody = outlineItem;
            }
          } else if (actions.length > 0) {
            const actionIdx = Math.min(
              actions.length - 1,
              Math.floor((localIdx * actions.length) / Math.max(1, activeDaysInRange.length))
            );
            const candidate = actions[actionIdx];

            if (actionIdx === prevActionIdx) {
              sameActionRepeatCount++;
            } else {
              prevActionIdx = actionIdx;
              sameActionRepeatCount = 0;
            }

            if (sameActionRepeatCount === 0) {
              actionBody = candidate;
            } else if (mode === 'reading') {
              actionBody = candidate.toLowerCase().includes('(cont.)')
                ? candidate
                : `${candidate} (cont.)`;
            } else if (mode === 'question_bank') {
              const qbFlavor =
                QUESTION_BANK_DEFAULT_ACTIONS[
                  (localIdx + sameActionRepeatCount) % QUESTION_BANK_DEFAULT_ACTIONS.length
                ];
              actionBody = `${baseTitle} — ${qbFlavor}`;
            } else {
              const lens =
                GENERAL_CONTINUATION_LENSES[
                  sameActionRepeatCount % GENERAL_CONTINUATION_LENSES.length
                ];
              actionBody = `${candidate} — ${lens}`;
            }
          } else if (activeDaysInRange.length > 1) {
            if (mode === 'reading') {
              actionBody = localIdx === 0 ? `Read ${baseTitle}` : `Continue reading — ${baseTitle}`;
            } else {
              const lens = GENERAL_CONTINUATION_LENSES[localIdx % GENERAL_CONTINUATION_LENSES.length];
              actionBody = `${baseTitle} — ${lens}`;
            }
          }

          if (hasUnits && params.fact) {
            const unitPrefix = formatDayUnitSliceLabel(
              slotIdx,
              solveSlotsTotal,
              params.fact,
              alreadyCompleted
            );
            const remainingUnits = Math.max(0.1, params.fact.total_units - alreadyCompleted);
            let unitRangeStart: number | undefined;
            let unitRangeEnd: number | undefined;
            if (remainingUnits >= solveSlotsTotal) {
              unitRangeStart =
                alreadyCompleted + Math.floor((slotIdx * remainingUnits) / solveSlotsTotal) + 1;
              unitRangeEnd = Math.max(
                unitRangeStart,
                alreadyCompleted + Math.floor(((slotIdx + 1) * remainingUnits) / solveSlotsTotal)
              );
              highestSolvedUnitEnd = Math.max(highestSolvedUnitEnd, unitRangeEnd);
            }
            pushDailyQuestsWithSplits({
              baseActionBody: actionBody,
              dayOffset,
              phaseIndex: phaseIdx,
              difficulty: phase.difficulty,
              minutes: phase.minutes,
              unitRangeStart,
              unitRangeEnd,
              unitLabel: params.fact.unit_name,
              singlePrefix: unitPrefix,
            });
          } else {
            pushDailyQuestsWithSplits({
              baseActionBody: actionBody,
              dayOffset,
              phaseIndex: phaseIdx,
              difficulty: phase.difficulty,
              minutes: phase.minutes,
            });
          }
        });
      });
    } else {
      ranges.forEach((range, phaseIdx) => {
        const phase = validPhases[phaseIdx];
        const actions = cleanActionList(phase.dailyActions);
        const actionBody = actions[0] ?? stripDayAndUnitNoise(phase.title);
        if (hasUnits && params.fact) {
          const remainingUnits = Math.max(0.1, params.fact.total_units - alreadyCompleted);
          const unitRangeStart =
            alreadyCompleted + Math.floor((range.startOffset * remainingUnits) / horizon) + 1;
          const unitRangeEnd = Math.max(
            unitRangeStart,
            alreadyCompleted + Math.floor(((range.startOffset + 1) * remainingUnits) / horizon)
          );
          pushDailyQuestsWithSplits({
            baseActionBody: actionBody,
            dayOffset: range.startOffset,
            phaseIndex: phaseIdx,
            difficulty: phase.difficulty,
            minutes: phase.minutes,
            unitRangeStart,
            unitRangeEnd,
            unitLabel: params.fact.unit_name,
            singlePrefix: formatDayUnitSliceLabel(
              range.startOffset,
              horizon,
              params.fact,
              alreadyCompleted
            ),
          });
        } else {
          pushDailyQuestsWithSplits({
            baseActionBody: actionBody,
            dayOffset: range.startOffset,
            phaseIndex: phaseIdx,
            difficulty: phase.difficulty,
            minutes: phase.minutes,
          });
        }
      });
    }
  }

  if (params.bossMilestone && params.bossMilestone.title.trim()) {
    const bossOffset = Math.min(
      365,
      Math.max(0, Math.min(horizon - 1, Math.round(params.bossMilestone.dayOffset)))
    );
    result.push({
      title: `[BOSS] ${params.bossMilestone.title.trim()}`.slice(0, 160),
      difficulty: 'S',
      dayOffset: bossOffset,
      minutes: params.bossMilestone.minutes,
      phaseIndex: -1,
      isBoss: true,
    });
  }

  return result.sort((a, b) => a.dayOffset - b.dayOffset || (a.isBoss ? 1 : 0) - (b.isBoss ? 1 : 0));
}

export function recalculateQuestsFromMath(params: {
  steps: RecalculableQuestStep[];
  bossMilestone: RecalculableBossStep | null;
  targetDays: number;
  dailyMinutes: number;
  prevDailyMinutes?: number;
  effortRatio?: number;
}): {
  steps: RecalculableQuestStep[];
  bossMilestone: RecalculableBossStep | null;
} {
  const horizon = Math.min(365, Math.max(1, Math.round(params.targetDays)));
  const maxStepOffset = Math.max(0, horizon - 1);
  const ratio =
    typeof params.effortRatio === 'number' && Number.isFinite(params.effortRatio) && params.effortRatio > 0
      ? params.effortRatio
      : 1;
  const dailyScale =
    params.prevDailyMinutes && params.prevDailyMinutes > 0
      ? params.dailyMinutes / params.prevDailyMinutes
      : 1;

  const ranges = computePhaseTimelineInfo(params.steps.length, horizon);
  const updatedSteps = params.steps.map((step, idx) => {
    const rangeStart = ranges[idx]?.startOffset ?? 0;

    let nextMinutes = step.minutes;
    let nextDifficulty = step.difficulty;
    if (Math.abs(ratio - 1) > 0.01 || Math.abs(dailyScale - 1) > 0.01) {
      const scaled = Math.round(step.minutes * ratio * dailyScale);
      const clamped = Math.min(60, Math.max(15, Math.round(scaled / 5) * 5));
      nextMinutes = clamped;
      nextDifficulty = mapMinutesToQuestRank(clamped);
    }

    return {
      ...step,
      dayOffset: Math.min(maxStepOffset, rangeStart),
      minutes: nextMinutes,
      difficulty: nextDifficulty,
    };
  });

  const updatedBoss = params.bossMilestone
    ? {
        ...params.bossMilestone,
        dayOffset: maxStepOffset,
      }
    : null;

  return { steps: updatedSteps, bossMilestone: updatedBoss };
}

