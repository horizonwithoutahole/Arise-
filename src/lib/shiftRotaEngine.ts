import type React from 'react';
import { DailyTask, Goal, TaskDifficulty } from './systemEngine';
import { addDaysToDateKey, diffDaysBetweenKeys } from './goalRescheduleUtils';

export type BuiltInShiftType =
  | 'day'
  | 'evening'
  | 'night'
  | 'call_24h'
  | 'post_call'
  | 'off'
  | 'leave';

export type ShiftType = BuiltInShiftType | 'unknown' | (string & {});

export type PaintedShiftType = BuiltInShiftType | (string & {});

export interface ShiftColorSwatch {
  id: string;
  name: string;
  hex: string;
}

export const SHIFT_COLOR_SWATCHES: ShiftColorSwatch[] = [
  { id: 'sky', name: 'Icy Sky', hex: '#38bdf8' },
  { id: 'cyan', name: 'Arcane Cyan', hex: '#22d3ee' },
  { id: 'indigo', name: 'Indigo', hex: '#818cf8' },
  { id: 'violet', name: 'Shadow Violet', hex: '#a855f7' },
  { id: 'fuchsia', name: 'Astral Fuchsia', hex: '#e879f9' },
  { id: 'rose', name: 'Crimson Rose', hex: '#fb7185' },
  { id: 'orange', name: 'Ember Orange', hex: '#fb923c' },
  { id: 'amber', name: 'Warning Amber', hex: '#fbbf24' },
  { id: 'emerald', name: 'Emerald', hex: '#34d399' },
  { id: 'teal', name: 'Teal', hex: '#2dd4bf' },
  { id: 'lime', name: 'Lime', hex: '#a3e635' },
  { id: 'slate', name: 'Steel Slate', hex: '#94a3b8' },
];

export const BUILT_IN_SHIFT_COLORS: Record<BuiltInShiftType, string> = {
  day: '#38bdf8',
  evening: '#818cf8',
  night: '#a855f7',
  call_24h: '#fb7185',
  post_call: '#fbbf24',
  off: '#34d399',
  leave: '#2dd4bf',
};

export interface ShiftOverride {
  label?: string;
  shortLabel?: string;
  color?: string;
  icon?: string;
  hasShiftBlock?: boolean;
  triggersRecoveryAfter?: boolean;
  lightReviewOnly?: boolean;
  isConfirmedOff?: boolean;
}

export interface CustomShiftDef {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  icon?: string;
  start: string; // HH:MM
  end: string; // HH:MM
  maxStudyMinutes: number;
  hasShiftBlock: boolean;
  triggersRecoveryAfter: boolean;
  lightReviewOnly: boolean;
  isConfirmedOff?: boolean;
}

export interface ShiftTemplate {
  type: PaintedShiftType;
  label: string;
  shortLabel: string;
  start: string; // HH:MM
  end: string; // HH:MM (if end <= start, crosses midnight into next day)
  hasShiftBlock: boolean;
  triggersRecoveryAfter: boolean;
  maxStudyMinutes: number;
  lightReviewOnly?: boolean;
  badgeClasses: string;
  cellClasses: string;
  dotColor: string;
  color: string;
}

export interface ResolvedShiftDef {
  id: ShiftType;
  label: string;
  shortLabel: string;
  color: string;
  icon?: string;
  start: string;
  end: string;
  maxStudyMinutes: number;
  hasShiftBlock: boolean;
  triggersRecoveryAfter: boolean;
  lightReviewOnly: boolean;
  isConfirmedOff: boolean;
  isCustom: boolean;
  isUnknown: boolean;
  badgeClasses: string;
  cellClasses: string;
  dotColor: string;
}

export interface RotaSettings {
  templates: Record<BuiltInShiftType, { start: string; end: string; maxStudyMinutes: number }>;
  shiftOverrides?: Partial<Record<BuiltInShiftType, ShiftOverride>>;
  customShifts?: Record<string, CustomShiftDef>;
  sleepStart: string; // HH:MM
  sleepEnd: string; // HH:MM
  commuteBufferMinutes: number;
  postCallRecoveryHours: number;
  unknownDayMaxMinutes: number;
  lightReviewMaxMinutes: number;
}

export interface ShiftRotaState {
  /** Sparse map: YYYY-MM-DD -> shiftId (built-in or custom). Missing keys mean UNKNOWN (never Off). */
  entries: Record<string, PaintedShiftType>;
  settings: RotaSettings;
}

export interface TimeInterval {
  startMin: number; // 0..1440
  endMin: number; // 0..1440
}

export interface DayAvailability {
  dateKey: string;
  shiftType: ShiftType;
  isUnknown: boolean;
  isConfirmedOff: boolean;
  isPostCall: boolean;
  isAfterOvernightShift: boolean;
  lightReviewOnly: boolean;
  freeWindows: Array<TimeInterval & { durationMin: number }>;
  availableMinutes: number;
  existingBookedMinutes: number;
  remainingMinutes: number;
  maxSingleBlockMinutes: number;
  primaryWindowLabel: string | null;
  explanation: string;
}

export interface SchedulableGoalTaskInput {
  id: string;
  title: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
  doingMinutes: number;
  reviewMinutes: number;
  canSplit: boolean;
  isLightReview?: boolean;
  isBoss?: boolean;
  orderIndex: number;
  phaseIndex?: number;
}

export interface ScheduledGoalQuestItem {
  title: string;
  difficulty: TaskDifficulty;
  dayOffset: number;
  scheduledDate: string;
  estimatedMinutes: number;
  doingMinutes: number;
  reviewMinutes: number;
  timeSlotLabel?: string;
  placementReason: string;
  phaseIndex: number;
  isBoss?: boolean;
  isLightReview?: boolean;
  shiftType: ShiftType;
  orderIndex: number;
}

export interface UnscheduledOverflowItem {
  title: string;
  difficulty: TaskDifficulty;
  estimatedMinutes: number;
  reason: string;
  orderIndex: number;
  phaseIndex: number;
  isBoss?: boolean;
}

export interface RotaGoalScheduleResult {
  scheduled: ScheduledGoalQuestItem[];
  unscheduled: UnscheduledOverflowItem[];
  dayAvailabilities: DayAvailability[];
  totalRequiredMinutes: number;
  totalAvailableMinutes: number;
  scheduledMinutes: number;
  overflowMinutes: number;
  shiftCounts: Record<string, number>;
}

export interface RebalanceProposedMove {
  taskId: string;
  goalId: string;
  title: string;
  difficulty: TaskDifficulty;
  oldDate: string;
  newDate: string;
  estimatedMinutes: number;
  oldTimeSlotLabel?: string;
  newTimeSlotLabel?: string;
  reason: string;
  shiftType: ShiftType;
}

export interface RebalanceProposalSummary {
  goalId?: string;
  goalTitle?: string;
  triggerReason: string;
  moves: RebalanceProposedMove[];
  overflow: Array<{
    taskId: string;
    goalId: string;
    title: string;
    oldDate: string;
    estimatedMinutes: number;
    reason: string;
  }>;
  preservedPinnedCount: number;
  preservedCompletedCount: number;
  totalRequiredMinutes: number;
  totalAvailableMinutes: number;
  overflowMinutes: number;
}

export const MAX_TOTAL_SHIFTS = 20;
export const MAX_CUSTOM_SHIFTS = MAX_TOTAL_SHIFTS - 7; // 13 custom shifts + 7 built-in = 20

export const PAINTED_SHIFT_ORDER: BuiltInShiftType[] = [
  'day',
  'evening',
  'night',
  'call_24h',
  'post_call',
  'off',
  'leave',
];

export const BUILT_IN_SHIFT_SET = new Set<string>(PAINTED_SHIFT_ORDER);
export const CUSTOM_SHIFT_ID_REGEX = /^c_[a-z0-9_]{1,28}$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const SHIFT_ENTRY_ID_REGEX = /^[a-z0-9_]{1,32}$/;

export function isBuiltInShift(id: string): id is BuiltInShiftType {
  return BUILT_IN_SHIFT_SET.has(id);
}

export function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && HEX_COLOR_REGEX.test(val.trim());
}

export function normalizeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && HEX_COLOR_REGEX.test(val.trim())) {
    return val.trim().toLowerCase();
  }
  return fallback;
}

export function sanitizeShiftId(name: string, existingIds?: Iterable<string>): string {
  const existing = new Set(existingIds ?? []);
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 22);
  const base = `c_${slug || 'shift'}`;
  let candidate = base.slice(0, 30);
  let i = 2;
  while (existing.has(candidate) || isBuiltInShift(candidate)) {
    const suffix = `_${i}`;
    candidate = `${base.slice(0, 30 - suffix.length)}${suffix}`;
    i++;
  }
  return candidate;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex, '#64748b').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

const DEFAULT_BUILT_IN_ICONS: Record<BuiltInShiftType, string> = {
  day: 'sun',
  evening: 'sunset',
  night: 'moon',
  call_24h: 'stethoscope',
  post_call: 'bed',
  off: 'coffee',
  leave: 'plane',
};

const SHIFT_ICON_ID_REGEX = /^[a-z_]{1,24}$/;

export function getContrastingTextColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  // Relative luminance per WCAG 2.1
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6 ? '#070d18' : '#f8fafc';
}

/**
 * Generates accessible dark-mode inline styles for any hex shift color so
 * customized built-in and custom shifts always harmonize with the obsidian UI.
 */
export function getShiftAccentStyles(hex: string, options?: { strong?: boolean }): {
  badgeStyle: React.CSSProperties;
  cellStyle: React.CSSProperties;
  dotStyle: React.CSSProperties;
  stripStyle: React.CSSProperties;
  textStyle: React.CSSProperties;
  pillStyle: React.CSSProperties;
  pillIconStyle: React.CSSProperties;
} {
  const safeHex = normalizeHexColor(hex, '#64748b');
  const { r, g, b } = hexToRgb(safeHex);
  const strong = Boolean(options?.strong);
  const onColor = getContrastingTextColor(safeHex);
  const isLightFill = onColor === '#070d18';
  return {
    badgeStyle: {
      backgroundColor: `rgba(${r}, ${g}, ${b}, ${strong ? 0.24 : 0.14})`,
      borderColor: `rgba(${r}, ${g}, ${b}, ${strong ? 0.65 : 0.42})`,
      color: `rgb(${Math.min(255, r + 90)}, ${Math.min(255, g + 90)}, ${Math.min(255, b + 90)})`,
    },
    cellStyle: {
      backgroundColor: `rgba(${r}, ${g}, ${b}, ${strong ? 0.2 : 0.11})`,
      borderColor: `rgba(${r}, ${g}, ${b}, ${strong ? 0.58 : 0.34})`,
    },
    dotStyle: {
      backgroundColor: safeHex,
      boxShadow: `0 0 8px rgba(${r}, ${g}, ${b}, 0.55)`,
    },
    stripStyle: {
      backgroundColor: safeHex,
    },
    textStyle: {
      color: `rgb(${Math.min(255, r + 95)}, ${Math.min(255, g + 95)}, ${Math.min(255, b + 95)})`,
    },
    pillStyle: {
      backgroundColor: `rgba(${r}, ${g}, ${b}, ${isLightFill ? 0.92 : 0.88})`,
      color: onColor,
      boxShadow: `0 1px 10px -4px rgba(${r}, ${g}, ${b}, 0.55)`,
    },
    pillIconStyle: {
      backgroundColor: isLightFill ? 'rgba(7, 13, 24, 0.16)' : 'rgba(255, 255, 255, 0.92)',
      color: isLightFill ? '#070d18' : `rgb(${Math.max(0, r - 35)}, ${Math.max(0, g - 35)}, ${Math.max(0, b - 35)})`,
    },
  };
}

export const SHIFT_META: Record<
  BuiltInShiftType | 'unknown',
  Omit<ShiftTemplate, 'type' | 'start' | 'end' | 'maxStudyMinutes'> & { type: BuiltInShiftType | 'unknown' }
> = {
  day: {
    type: 'day',
    label: 'Day Shift',
    shortLabel: 'Day',
    hasShiftBlock: true,
    triggersRecoveryAfter: false,
    badgeClasses: 'border-sky-400/45 bg-sky-950/55 text-sky-200',
    cellClasses: 'border-sky-500/50 bg-sky-950/55 text-sky-100',
    dotColor: 'bg-sky-400',
    color: BUILT_IN_SHIFT_COLORS.day,
  },
  evening: {
    type: 'evening',
    label: 'Evening',
    shortLabel: 'Eve',
    hasShiftBlock: true,
    triggersRecoveryAfter: false,
    badgeClasses: 'border-indigo-400/45 bg-indigo-950/55 text-indigo-200',
    cellClasses: 'border-indigo-500/50 bg-indigo-950/55 text-indigo-100',
    dotColor: 'bg-indigo-400',
    color: BUILT_IN_SHIFT_COLORS.evening,
  },
  night: {
    type: 'night',
    label: 'Night Shift',
    shortLabel: 'Night',
    hasShiftBlock: true,
    triggersRecoveryAfter: true,
    badgeClasses: 'border-purple-400/45 bg-purple-950/60 text-purple-200',
    cellClasses: 'border-purple-500/55 bg-purple-950/60 text-purple-100',
    dotColor: 'bg-purple-400',
    color: BUILT_IN_SHIFT_COLORS.night,
  },
  call_24h: {
    type: 'call_24h',
    label: '24h Call',
    shortLabel: '24h',
    hasShiftBlock: true,
    triggersRecoveryAfter: true,
    badgeClasses: 'border-rose-400/55 bg-rose-950/65 text-rose-200',
    cellClasses: 'border-rose-500/60 bg-rose-950/65 text-rose-100',
    dotColor: 'bg-rose-400',
    color: BUILT_IN_SHIFT_COLORS.call_24h,
  },
  post_call: {
    type: 'post_call',
    label: 'Post-call',
    shortLabel: 'Post',
    hasShiftBlock: true,
    triggersRecoveryAfter: false,
    lightReviewOnly: true,
    badgeClasses: 'border-amber-400/50 bg-amber-950/55 text-amber-200',
    cellClasses: 'border-amber-500/55 bg-amber-950/55 text-amber-100',
    dotColor: 'bg-amber-400',
    color: BUILT_IN_SHIFT_COLORS.post_call,
  },
  off: {
    type: 'off',
    label: 'Off',
    shortLabel: 'Off',
    hasShiftBlock: false,
    triggersRecoveryAfter: false,
    badgeClasses: 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200',
    cellClasses: 'border-emerald-500/55 bg-emerald-950/50 text-emerald-100',
    dotColor: 'bg-emerald-400',
    color: BUILT_IN_SHIFT_COLORS.off,
  },
  leave: {
    type: 'leave',
    label: 'Leave',
    shortLabel: 'Leave',
    hasShiftBlock: false,
    triggersRecoveryAfter: false,
    badgeClasses: 'border-teal-400/50 bg-teal-950/50 text-teal-200',
    cellClasses: 'border-teal-500/55 bg-teal-950/50 text-teal-100',
    dotColor: 'bg-teal-400',
    color: BUILT_IN_SHIFT_COLORS.leave,
  },
  unknown: {
    type: 'unknown',
    label: 'Blank (Unknown)',
    shortLabel: 'Blank',
    hasShiftBlock: false,
    triggersRecoveryAfter: false,
    badgeClasses: 'border-slate-600/60 bg-slate-900/70 text-slate-300',
    cellClasses: 'border-slate-800/80 bg-slate-950/50 text-slate-400',
    dotColor: 'bg-slate-500',
    color: '#64748b',
  },
};

export const DEFAULT_ROTA_SETTINGS: RotaSettings = {
  templates: {
    day: { start: '07:00', end: '17:00', maxStudyMinutes: 120 },
    evening: { start: '14:00', end: '22:00', maxStudyMinutes: 90 },
    night: { start: '21:00', end: '07:00', maxStudyMinutes: 60 },
    call_24h: { start: '07:00', end: '07:00', maxStudyMinutes: 0 },
    post_call: { start: '07:00', end: '10:00', maxStudyMinutes: 35 },
    off: { start: '00:00', end: '00:00', maxStudyMinutes: 300 },
    leave: { start: '00:00', end: '00:00', maxStudyMinutes: 240 },
  },
  sleepStart: '23:00',
  sleepEnd: '07:00',
  commuteBufferMinutes: 45,
  postCallRecoveryHours: 6,
  unknownDayMaxMinutes: 45,
  lightReviewMaxMinutes: 35,
};

export function createDefaultShiftRotaState(): ShiftRotaState {
  return {
    entries: {},
    settings: cloneRotaSettings(DEFAULT_ROTA_SETTINGS),
  };
}

export function cloneRotaSettings(settings: RotaSettings): RotaSettings {
  const shiftOverrides: Partial<Record<BuiltInShiftType, ShiftOverride>> = {};
  if (settings.shiftOverrides) {
    for (const key of PAINTED_SHIFT_ORDER) {
      const ov = settings.shiftOverrides[key];
      if (ov && typeof ov === 'object') {
        shiftOverrides[key] = { ...ov };
      }
    }
  }
  const customShifts: Record<string, CustomShiftDef> = {};
  if (settings.customShifts) {
    for (const [id, def] of Object.entries(settings.customShifts)) {
      if (def && typeof def === 'object') {
        customShifts[id] = { ...def };
      }
    }
  }
  return {
    templates: {
      day: { ...settings.templates.day },
      evening: { ...settings.templates.evening },
      night: { ...settings.templates.night },
      call_24h: { ...settings.templates.call_24h },
      post_call: { ...settings.templates.post_call },
      off: { ...settings.templates.off },
      leave: { ...settings.templates.leave },
    },
    ...(Object.keys(shiftOverrides).length > 0 ? { shiftOverrides } : {}),
    ...(Object.keys(customShifts).length > 0 ? { customShifts } : {}),
    sleepStart: settings.sleepStart,
    sleepEnd: settings.sleepEnd,
    commuteBufferMinutes: settings.commuteBufferMinutes,
    postCallRecoveryHours: settings.postCallRecoveryHours,
    unknownDayMaxMinutes: settings.unknownDayMaxMinutes,
    lightReviewMaxMinutes: settings.lightReviewMaxMinutes,
  };
}

export function normalizeTimeString(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^\d{2}:\d{2}$/.test(val.trim())) {
    const [h, m] = val.trim().split(':').map(Number);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return val.trim();
  }
  return fallback;
}

export function normalizeRotaSettings(raw: unknown): RotaSettings {
  const base = cloneRotaSettings(DEFAULT_ROTA_SETTINGS);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<RotaSettings>;

  if (obj.templates && typeof obj.templates === 'object') {
    for (const key of PAINTED_SHIFT_ORDER) {
      const t = obj.templates[key];
      if (!t || typeof t !== 'object') continue;
      base.templates[key] = {
        start: normalizeTimeString(t.start, base.templates[key].start),
        end: normalizeTimeString(t.end, base.templates[key].end),
        maxStudyMinutes:
          typeof t.maxStudyMinutes === 'number' && Number.isFinite(t.maxStudyMinutes)
            ? Math.max(0, Math.min(720, Math.round(t.maxStudyMinutes)))
            : base.templates[key].maxStudyMinutes,
      };
    }
  }

  if (obj.shiftOverrides && typeof obj.shiftOverrides === 'object') {
    const cleanOverrides: Partial<Record<BuiltInShiftType, ShiftOverride>> = {};
    for (const key of PAINTED_SHIFT_ORDER) {
      const ov = obj.shiftOverrides[key];
      if (!ov || typeof ov !== 'object') continue;
      const entry: ShiftOverride = {};
      if (typeof ov.label === 'string' && ov.label.trim()) {
        entry.label = ov.label.trim().slice(0, 32);
      }
      if (typeof ov.shortLabel === 'string' && ov.shortLabel.trim()) {
        entry.shortLabel = ov.shortLabel.trim().slice(0, 12);
      }
      if (isValidHexColor(ov.color)) {
        entry.color = ov.color.trim().toLowerCase();
      }
      if (typeof ov.icon === 'string' && SHIFT_ICON_ID_REGEX.test(ov.icon.trim().toLowerCase())) {
        entry.icon = ov.icon.trim().toLowerCase();
      }
      if (typeof ov.hasShiftBlock === 'boolean') {
        entry.hasShiftBlock = ov.hasShiftBlock;
      }
      if (typeof ov.triggersRecoveryAfter === 'boolean') {
        entry.triggersRecoveryAfter = ov.triggersRecoveryAfter;
      }
      if (typeof ov.lightReviewOnly === 'boolean') {
        entry.lightReviewOnly = ov.lightReviewOnly;
      }
      if (typeof ov.isConfirmedOff === 'boolean') {
        entry.isConfirmedOff = ov.isConfirmedOff;
      }
      if (Object.keys(entry).length > 0) {
        cleanOverrides[key] = entry;
      }
    }
    if (Object.keys(cleanOverrides).length > 0) {
      base.shiftOverrides = cleanOverrides;
    }
  }

  if (obj.customShifts && typeof obj.customShifts === 'object') {
    const cleanCustom: Record<string, CustomShiftDef> = {};
    let count = 0;
    for (const [id, rawDef] of Object.entries(obj.customShifts)) {
      if (count >= MAX_CUSTOM_SHIFTS) break;
      if (!CUSTOM_SHIFT_ID_REGEX.test(id)) continue;
      if (!rawDef || typeof rawDef !== 'object') continue;
      const d = rawDef as Partial<CustomShiftDef>;
      const label = typeof d.label === 'string' && d.label.trim() ? d.label.trim().slice(0, 32) : '';
      if (!label) continue;
      const shortLabel =
        typeof d.shortLabel === 'string' && d.shortLabel.trim()
          ? d.shortLabel.trim().slice(0, 12)
          : label.slice(0, 8);
      const cleanIcon =
        typeof d.icon === 'string' && SHIFT_ICON_ID_REGEX.test(d.icon.trim().toLowerCase())
          ? d.icon.trim().toLowerCase()
          : undefined;
      cleanCustom[id] = {
        id,
        label,
        shortLabel,
        color: normalizeHexColor(d.color, '#22d3ee'),
        ...(cleanIcon ? { icon: cleanIcon } : {}),
        start: normalizeTimeString(d.start, '08:00'),
        end: normalizeTimeString(d.end, '16:00'),
        maxStudyMinutes:
          typeof d.maxStudyMinutes === 'number' && Number.isFinite(d.maxStudyMinutes)
            ? Math.max(0, Math.min(720, Math.round(d.maxStudyMinutes)))
            : 90,
        hasShiftBlock: typeof d.hasShiftBlock === 'boolean' ? d.hasShiftBlock : true,
        triggersRecoveryAfter: Boolean(d.triggersRecoveryAfter),
        lightReviewOnly: Boolean(d.lightReviewOnly),
        isConfirmedOff: Boolean(d.isConfirmedOff),
      };
      count++;
    }
    if (Object.keys(cleanCustom).length > 0) {
      base.customShifts = cleanCustom;
    }
  }

  base.sleepStart = normalizeTimeString(obj.sleepStart, base.sleepStart);
  base.sleepEnd = normalizeTimeString(obj.sleepEnd, base.sleepEnd);
  if (typeof obj.commuteBufferMinutes === 'number' && Number.isFinite(obj.commuteBufferMinutes)) {
    base.commuteBufferMinutes = Math.max(0, Math.min(180, Math.round(obj.commuteBufferMinutes)));
  }
  if (typeof obj.postCallRecoveryHours === 'number' && Number.isFinite(obj.postCallRecoveryHours)) {
    base.postCallRecoveryHours = Math.max(0, Math.min(16, Math.round(obj.postCallRecoveryHours * 2) / 2));
  }
  if (typeof obj.unknownDayMaxMinutes === 'number' && Number.isFinite(obj.unknownDayMaxMinutes)) {
    base.unknownDayMaxMinutes = Math.max(0, Math.min(360, Math.round(obj.unknownDayMaxMinutes)));
  }
  if (typeof obj.lightReviewMaxMinutes === 'number' && Number.isFinite(obj.lightReviewMaxMinutes)) {
    base.lightReviewMaxMinutes = Math.max(0, Math.min(120, Math.round(obj.lightReviewMaxMinutes)));
  }
  return base;
}

export function isValidPaintedShiftId(id: unknown, settings?: RotaSettings): id is PaintedShiftType {
  if (typeof id !== 'string') return false;
  if (isBuiltInShift(id)) return true;
  if (!settings?.customShifts) return false;
  return Boolean(settings.customShifts[id]);
}

export function resolveShiftDef(settings: RotaSettings, shiftType: ShiftType): ResolvedShiftDef {
  if (shiftType === 'unknown' || !shiftType) {
    const u = SHIFT_META.unknown;
    return {
      id: 'unknown',
      label: u.label,
      shortLabel: u.shortLabel,
      color: u.color,
      start: '00:00',
      end: '00:00',
      maxStudyMinutes: settings.unknownDayMaxMinutes,
      hasShiftBlock: false,
      triggersRecoveryAfter: false,
      lightReviewOnly: false,
      isConfirmedOff: false,
      isCustom: false,
      isUnknown: true,
      badgeClasses: u.badgeClasses,
      cellClasses: u.cellClasses,
      dotColor: u.dotColor,
    };
  }

  if (isBuiltInShift(shiftType)) {
    const meta = SHIFT_META[shiftType];
    const tpl = settings.templates[shiftType];
    const ov = settings.shiftOverrides?.[shiftType];
    return {
      id: shiftType,
      label: ov?.label?.trim() || meta.label,
      shortLabel: ov?.shortLabel?.trim() || meta.shortLabel,
      color: normalizeHexColor(ov?.color, meta.color),
      icon: ov?.icon ?? DEFAULT_BUILT_IN_ICONS[shiftType],
      start: tpl.start,
      end: tpl.end,
      maxStudyMinutes: tpl.maxStudyMinutes,
      hasShiftBlock: ov?.hasShiftBlock ?? meta.hasShiftBlock,
      triggersRecoveryAfter: ov?.triggersRecoveryAfter ?? meta.triggersRecoveryAfter,
      lightReviewOnly: ov?.lightReviewOnly ?? Boolean(meta.lightReviewOnly),
      isConfirmedOff: ov?.isConfirmedOff ?? (shiftType === 'off' || shiftType === 'leave'),
      isCustom: false,
      isUnknown: false,
      badgeClasses: meta.badgeClasses,
      cellClasses: meta.cellClasses,
      dotColor: meta.dotColor,
    };
  }

  const custom = settings.customShifts?.[shiftType];
  if (custom) {
    return {
      id: custom.id,
      label: custom.label,
      shortLabel: custom.shortLabel,
      color: normalizeHexColor(custom.color, '#22d3ee'),
      icon: custom.icon && custom.icon !== 'none' ? custom.icon : undefined,
      start: custom.start,
      end: custom.end,
      maxStudyMinutes: custom.maxStudyMinutes,
      hasShiftBlock: custom.hasShiftBlock,
      triggersRecoveryAfter: custom.triggersRecoveryAfter,
      lightReviewOnly: custom.lightReviewOnly,
      isConfirmedOff: Boolean(custom.isConfirmedOff),
      isCustom: true,
      isUnknown: false,
      badgeClasses: 'border-cyan-400/45 bg-cyan-950/55 text-cyan-200',
      cellClasses: 'border-cyan-500/50 bg-cyan-950/50 text-cyan-100',
      dotColor: 'bg-cyan-400',
    };
  }

  // Fallback for deleted/missing custom shift IDs — always treated as Unknown, NEVER Off!
  const u = SHIFT_META.unknown;
  return {
    id: 'unknown',
    label: u.label,
    shortLabel: u.shortLabel,
    color: u.color,
    start: '00:00',
    end: '00:00',
    maxStudyMinutes: settings.unknownDayMaxMinutes,
    hasShiftBlock: false,
    triggersRecoveryAfter: false,
    lightReviewOnly: false,
    isConfirmedOff: false,
    isCustom: false,
    isUnknown: true,
    badgeClasses: u.badgeClasses,
    cellClasses: u.cellClasses,
    dotColor: u.dotColor,
  };
}

/**
 * Computes exact scheduled shift length in minutes.
 * Handles overnight shifts (end < start) AND 24-hour call shifts (start === end -> 1440m).
 */
export function getShiftDurationMinutes(def: ResolvedShiftDef): number {
  if (def.isUnknown || def.isConfirmedOff || !def.hasShiftBlock) return 0;
  const parseMin = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
    return h * 60 + m;
  };
  const startMin = parseMin(def.start);
  const endMin = parseMin(def.end);
  if (endMin === startMin) return 1440; // Full 24h block (e.g., 07:00–07:00 call)
  if (endMin > startMin) return endMin - startMin;
  return 1440 - startMin + endMin; // Crosses midnight
}

export function formatDurationHours(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0h';
  const roundedTenths = Math.round((totalMinutes / 60) * 10) / 10;
  return Number.isInteger(roundedTenths) ? `${roundedTenths}h` : `${roundedTenths.toFixed(1)}h`;
}

export function getAllShiftDefs(settings: RotaSettings): ResolvedShiftDef[] {
  const builtIns = PAINTED_SHIFT_ORDER.map((id) => resolveShiftDef(settings, id));
  const customs = Object.keys(settings.customShifts ?? {})
    .sort((a, b) => {
      const la = settings.customShifts?.[a]?.label ?? a;
      const lb = settings.customShifts?.[b]?.label ?? b;
      return la.localeCompare(lb);
    })
    .map((id) => resolveShiftDef(settings, id))
    .filter((d) => !d.isUnknown);
  return [...builtIns, ...customs];
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(1440, h * 60 + m));
}

export function minutesToTimeLabel(totalMin: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMin)));
  if (clamped === 1440) return '24:00';
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTimeSlot(startMin: number, endMin: number): string {
  return `${minutesToTimeLabel(startMin)}–${minutesToTimeLabel(endMin)}`;
}

export function shiftCrossesMidnight(
  start: string,
  end: string,
  type: PaintedShiftType,
  hasShiftBlock?: boolean
): boolean {
  if (hasShiftBlock === false) return false;
  if (type === 'off' || type === 'leave') return false;
  if (type === 'call_24h') return true;
  return timeToMinutes(end) <= timeToMinutes(start);
}

export function getShiftForDate(rota: ShiftRotaState, dateKey: string): ShiftType {
  const found = rota.entries[dateKey];
  if (!found) return 'unknown';
  if (isBuiltInShift(found)) return found;
  if (rota.settings.customShifts && rota.settings.customShifts[found]) return found;
  return 'unknown';
}

function clampInterval(startMin: number, endMin: number): TimeInterval | null {
  const s = Math.max(0, Math.min(1440, Math.round(startMin)));
  const e = Math.max(0, Math.min(1440, Math.round(endMin)));
  if (e <= s) return null;
  return { startMin: s, endMin: e };
}

function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  const valid = intervals
    .map((iv) => clampInterval(iv.startMin, iv.endMin))
    .filter((iv): iv is TimeInterval => iv !== null)
    .sort((a, b) => a.startMin - b.startMin);

  if (valid.length === 0) return [];
  const merged: TimeInterval[] = [{ ...valid[0] }];
  for (let i = 1; i < valid.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = valid[i];
    if (curr.startMin <= prev.endMin) {
      prev.endMin = Math.max(prev.endMin, curr.endMin);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function invertIntervals(blocked: TimeInterval[], minWindowMinutes = 20): Array<TimeInterval & { durationMin: number }> {
  const merged = mergeIntervals(blocked);
  const free: Array<TimeInterval & { durationMin: number }> = [];
  let cursor = 0;
  for (const b of merged) {
    if (b.startMin > cursor) {
      const dur = b.startMin - cursor;
      if (dur >= minWindowMinutes) {
        free.push({ startMin: cursor, endMin: b.startMin, durationMin: dur });
      }
    }
    cursor = Math.max(cursor, b.endMin);
  }
  if (cursor < 1440) {
    const dur = 1440 - cursor;
    if (dur >= minWindowMinutes) {
      free.push({ startMin: cursor, endMin: 1440, durationMin: dur });
    }
  }
  return free;
}

export function estimateTaskMinutesFromDifficulty(difficulty: TaskDifficulty): number {
  switch (difficulty) {
    case 'E':
      return 15;
    case 'D':
      return 25;
    case 'C':
      return 45;
    case 'B':
      return 75;
    case 'A':
      return 120;
    case 'S':
      return 150;
  }
}

export function getTaskEstimatedMinutes(task: DailyTask): number {
  if (typeof task.estimatedMinutes === 'number' && task.estimatedMinutes > 0) {
    return Math.round(task.estimatedMinutes);
  }
  return estimateTaskMinutesFromDifficulty(task.difficulty);
}

/**
 * Computes exact free windows & usable study minutes for `dateKey`
 * accounting for built-in overrides and custom shifts, overnight tails,
 * sleep, recovery, unknown-day caps, and booked minutes.
 */
export function computeDayAvailability(params: {
  dateKey: string;
  rota: ShiftRotaState;
  existingBookedMinutes?: number;
}): DayAvailability {
  const { dateKey, rota } = params;
  const existingBookedMinutes = Math.max(0, Math.round(params.existingBookedMinutes ?? 0));
  const settings = rota.settings;
  const shiftType = getShiftForDate(rota, dateKey);
  const shiftDef = resolveShiftDef(settings, shiftType);
  const prevDateKey = addDaysToDateKey(dateKey, -1);
  const prevShiftType = getShiftForDate(rota, prevDateKey);
  const prevDef = resolveShiftDef(settings, prevShiftType);

  const isUnknown = shiftDef.isUnknown;
  const isConfirmedOff = shiftDef.isConfirmedOff;
  const prevCrosses =
    !prevDef.isUnknown &&
    prevDef.hasShiftBlock &&
    shiftCrossesMidnight(prevDef.start, prevDef.end, prevShiftType, prevDef.hasShiftBlock);
  const isAfterOvernightShift = prevCrosses && prevDef.triggersRecoveryAfter;
  const isPostCall =
    shiftType === 'post_call' ||
    (isAfterOvernightShift &&
      !isConfirmedOff &&
      !shiftDef.triggersRecoveryAfter &&
      shiftType !== 'call_24h' &&
      shiftType !== 'night');

  const blocked: TimeInterval[] = [];
  const buffer = settings.commuteBufferMinutes;
  const recoveryMin = Math.round(settings.postCallRecoveryHours * 60);

  // 1. Protected nightly sleep
  const sleepS = timeToMinutes(settings.sleepStart);
  const sleepE = timeToMinutes(settings.sleepEnd);
  if (sleepE <= sleepS) {
    blocked.push({ startMin: 0, endMin: sleepE });
    blocked.push({ startMin: sleepS, endMin: 1440 });
  } else {
    blocked.push({ startMin: sleepS, endMin: sleepE });
  }

  // 2. Yesterday's overnight shift tail + post-shift recovery
  if (!prevDef.isUnknown && prevCrosses) {
    const tailEnd = prevShiftType === 'call_24h' ? timeToMinutes(prevDef.start) : timeToMinutes(prevDef.end);
    const handoverEnd = Math.min(1440, tailEnd + buffer);
    blocked.push({ startMin: 0, endMin: handoverEnd });
    if (prevDef.triggersRecoveryAfter && recoveryMin > 0) {
      blocked.push({ startMin: handoverEnd, endMin: Math.min(1440, handoverEnd + recoveryMin) });
    }
  }

  // 3. Today's shift block + buffer
  if (shiftType === 'call_24h') {
    const startMin = timeToMinutes(shiftDef.start);
    blocked.push({ startMin: Math.max(0, startMin - buffer), endMin: 1440 });
    blocked.push({ startMin: 0, endMin: 1440 });
  } else if (!shiftDef.isUnknown && shiftDef.hasShiftBlock) {
    const sMin = timeToMinutes(shiftDef.start);
    const eMin = timeToMinutes(shiftDef.end);
    if (shiftCrossesMidnight(shiftDef.start, shiftDef.end, shiftType, shiftDef.hasShiftBlock)) {
      blocked.push({ startMin: Math.max(0, sMin - buffer), endMin: 1440 });
    } else {
      blocked.push({ startMin: Math.max(0, sMin - buffer), endMin: Math.min(1440, eMin + buffer) });
    }
    if ((shiftType === 'post_call' || shiftDef.lightReviewOnly) && recoveryMin > 0 && !isAfterOvernightShift && shiftType === 'post_call') {
      const recStart = Math.min(1440, eMin + buffer);
      blocked.push({ startMin: recStart, endMin: Math.min(1440, recStart + recoveryMin) });
    }
  }

  const freeWindows = invertIntervals(blocked, 20);
  const rawFreeTotal = freeWindows.reduce((acc, w) => acc + w.durationMin, 0);

  let cap: number;
  let lightReviewOnly = shiftDef.lightReviewOnly;
  let explanation: string;

  if (shiftType === 'call_24h') {
    cap = shiftDef.maxStudyMinutes;
    explanation =
      cap === 0
        ? `${shiftDef.label} — zero study planned (protected shift & recovery)`
        : `${shiftDef.label} — capped at ${cap}m`;
  } else if (isPostCall || (shiftDef.lightReviewOnly && !isConfirmedOff)) {
    lightReviewOnly = true;
    cap = Math.min(shiftDef.maxStudyMinutes, settings.lightReviewMaxMinutes);
    explanation =
      rawFreeTotal >= 20 && cap >= 20
        ? `${shiftDef.label} recovery protected — light review only (up to ${Math.min(rawFreeTotal, cap)}m if needed)`
        : `${shiftDef.label} recovery fills available day — rest day`;
  } else if (isConfirmedOff) {
    cap = shiftDef.maxStudyMinutes;
    explanation = `Confirmed ${shiftDef.label} day — best slot for harder/longer blocks`;
  } else if (shiftDef.isUnknown) {
    cap = settings.unknownDayMaxMinutes;
    explanation = `Blank / unknown rota (not assumed Off) — conservative ${cap}m cap`;
  } else {
    cap = shiftDef.maxStudyMinutes;
    const crosses = shiftCrossesMidnight(shiftDef.start, shiftDef.end, shiftType, shiftDef.hasShiftBlock);
    if (crosses) {
      explanation = isAfterOvernightShift
        ? `Consecutive ${shiftDef.label} — recovery protected, short block only`
        : `${shiftDef.label} (crosses midnight) — short pre-shift block only`;
    } else if (shiftDef.hasShiftBlock) {
      explanation = `${shiftDef.label} (${shiftDef.start}–${shiftDef.end}) — fits outside shift, commute & sleep`;
    } else {
      explanation = `${shiftDef.label} — open day with ${cap}m cap`;
    }
  }

  const availableMinutes = Math.min(rawFreeTotal, cap);
  const remainingMinutes = Math.max(0, availableMinutes - existingBookedMinutes);
  const largestWindow = freeWindows.reduce((best, w) => Math.max(best, w.durationMin), 0);
  const maxSingleBlockMinutes = Math.min(remainingMinutes, largestWindow);
  const bestWindow = [...freeWindows].sort((a, b) => b.durationMin - a.durationMin)[0] ?? null;

  return {
    dateKey,
    shiftType,
    isUnknown,
    isConfirmedOff,
    isPostCall,
    isAfterOvernightShift,
    lightReviewOnly,
    freeWindows,
    availableMinutes,
    existingBookedMinutes,
    remainingMinutes,
    maxSingleBlockMinutes,
    primaryWindowLabel: bestWindow && availableMinutes > 0 ? formatTimeSlot(bestWindow.startMin, bestWindow.endMin) : null,
    explanation,
  };
}

function isHardTaskDifficulty(difficulty: TaskDifficulty): boolean {
  return difficulty === 'A' || difficulty === 'B' || difficulty === 'S';
}

function mapMinutesToRank(minutes: number): Exclude<TaskDifficulty, 'S'> {
  if (minutes <= 15) return 'E';
  if (minutes <= 30) return 'D';
  if (minutes <= 50) return 'C';
  if (minutes <= 90) return 'B';
  return 'A';
}

function allocateSlotFromWindows(
  windows: Array<TimeInterval & { durationMin: number }>,
  cursors: number[],
  durationMin: number
): string | undefined {
  for (let i = 0; i < windows.length; i++) {
    const start = cursors[i];
    const end = start + durationMin;
    if (end <= windows[i].endMin) {
      cursors[i] = end;
      return formatTimeSlot(start, end);
    }
  }
  return undefined;
}

export function scheduleGoalTasksWithRota(params: {
  tasks: SchedulableGoalTaskInput[];
  startDateKey: string;
  targetDays: number;
  rota: ShiftRotaState;
  existingTasks?: DailyTask[];
}): RotaGoalScheduleResult {
  const { startDateKey, rota } = params;
  const horizon = Math.min(365, Math.max(1, Math.round(params.targetDays)));
  const existingTasks = params.existingTasks ?? [];

  const bookedByDate = new Map<string, number>();
  for (const t of existingTasks) {
    if (t.completed) continue;
    const prev = bookedByDate.get(t.scheduledDate) ?? 0;
    bookedByDate.set(t.scheduledDate, prev + getTaskEstimatedMinutes(t));
  }

  const dayAvailabilities: DayAvailability[] = [];
  const shiftCounts: Record<string, number> = {
    day: 0,
    evening: 0,
    night: 0,
    call_24h: 0,
    post_call: 0,
    off: 0,
    leave: 0,
    unknown: 0,
  };

  for (let d = 0; d < horizon; d++) {
    const dateKey = addDaysToDateKey(startDateKey, d);
    const avail = computeDayAvailability({
      dateKey,
      rota,
      existingBookedMinutes: bookedByDate.get(dateKey) ?? 0,
    });
    dayAvailabilities.push(avail);
    shiftCounts[avail.shiftType] = (shiftCounts[avail.shiftType] ?? 0) + 1;
  }

  const remainingCap = dayAvailabilities.map((a) => a.remainingMinutes);
  const windowCursors = dayAvailabilities.map((a) => a.freeWindows.map((w) => w.startMin));
  const scheduled: ScheduledGoalQuestItem[] = [];
  const unscheduled: UnscheduledOverflowItem[] = [];

  const sortedTasks = [...params.tasks].sort((a, b) => a.orderIndex - b.orderIndex);
  const totalRequiredMinutes = sortedTasks.reduce(
    (sum, t) => sum + Math.max(5, Math.round(t.doingMinutes + t.reviewMinutes)),
    0
  );
  const totalAvailableMinutes = dayAvailabilities.reduce((sum, a) => sum + a.remainingMinutes, 0);

  let orderCursorDay = 0;

  for (const task of sortedTasks) {
    const doingMin = Math.max(5, Math.round(task.doingMinutes));
    const reviewMin = Math.max(0, Math.round(task.reviewMinutes));
    const totalMin = doingMin + reviewMin;
    const taskIsHard = isHardTaskDifficulty(task.difficulty);
    const isLight = Boolean(task.isLightReview) || (!taskIsHard && totalMin <= rota.settings.lightReviewMaxMinutes);

    const findBestDay = (needed: number, preferOffForHard: boolean): number => {
      if (preferOffForHard && !task.isBoss) {
        const lookahead = Math.min(horizon - 1, orderCursorDay + 6);
        for (let d = orderCursorDay; d <= lookahead; d++) {
          const av = dayAvailabilities[d];
          if (
            av.isConfirmedOff &&
            !av.lightReviewOnly &&
            remainingCap[d] >= needed &&
            av.freeWindows.some((w, wi) => w.endMin - windowCursors[d][wi] >= needed)
          ) {
            return d;
          }
        }
      }

      for (let d = orderCursorDay; d < horizon; d++) {
        const av = dayAvailabilities[d];
        if (av.shiftType === 'call_24h' && av.availableMinutes === 0) continue;
        if (av.lightReviewOnly && !isLight) continue;
        if (remainingCap[d] < needed) continue;
        const canFitWindow = av.freeWindows.some(
          (w, wi) => w.endMin - windowCursors[d][wi] >= needed
        );
        if (canFitWindow) return d;
      }

      return -1;
    };

    const fullDayIdx = findBestDay(totalMin, taskIsHard);
    if (fullDayIdx !== -1) {
      const av = dayAvailabilities[fullDayIdx];
      const def = resolveShiftDef(rota.settings, av.shiftType);
      const slot = allocateSlotFromWindows(av.freeWindows, windowCursors[fullDayIdx], totalMin);
      remainingCap[fullDayIdx] -= totalMin;
      orderCursorDay = Math.max(orderCursorDay, fullDayIdx);

      const reason = av.isConfirmedOff
        ? taskIsHard
          ? `Confirmed ${def.label} — harder block prioritized here`
          : `Confirmed ${def.label} day`
        : av.lightReviewOnly
          ? `${def.label} — light review fits after recovery`
          : av.isUnknown
            ? `Blank (unknown) day — fits within conservative ${rota.settings.unknownDayMaxMinutes}m cap`
            : `${def.label} — fits outside shift, sleep & recovery`;

      scheduled.push({
        title: task.title.slice(0, 160),
        difficulty: task.difficulty,
        dayOffset: fullDayIdx,
        scheduledDate: av.dateKey,
        estimatedMinutes: totalMin,
        doingMinutes: doingMin,
        reviewMinutes: reviewMin,
        timeSlotLabel: slot,
        placementReason: reason,
        phaseIndex: task.phaseIndex ?? 0,
        isBoss: task.isBoss,
        isLightReview: isLight,
        shiftType: av.shiftType,
        orderIndex: task.orderIndex,
      });
      continue;
    }

    if (task.canSplit && totalMin >= 30 && !task.isBoss) {
      let minsLeft = totalMin;
      const partsPlaced: Array<{ dayIdx: number; mins: number; slot?: string }> = [];
      const savedCursors = windowCursors.map((arr) => [...arr]);
      let scanDay = orderCursorDay;
      const minChunk = 20;

      while (minsLeft > 0 && scanDay < horizon && partsPlaced.length < 6) {
        const av = dayAvailabilities[scanDay];
        if ((av.shiftType === 'call_24h' && av.availableMinutes === 0) || (av.lightReviewOnly && !isLight)) {
          scanDay++;
          continue;
        }
        const availNow = remainingCap[scanDay];
        if (availNow < Math.min(minChunk, minsLeft)) {
          scanDay++;
          continue;
        }
        const maxWinLeft = av.freeWindows.reduce(
          (best, w, wi) => Math.max(best, w.endMin - windowCursors[scanDay][wi]),
          0
        );
        const take = Math.min(minsLeft, availNow, maxWinLeft);
        if (take < Math.min(minChunk, minsLeft)) {
          scanDay++;
          continue;
        }
        const slot = allocateSlotFromWindows(av.freeWindows, windowCursors[scanDay], take);
        if (!slot) {
          scanDay++;
          continue;
        }
        remainingCap[scanDay] -= take;
        partsPlaced.push({ dayIdx: scanDay, mins: take, slot });
        minsLeft -= take;
        if (remainingCap[scanDay] < minChunk) scanDay++;
      }

      if (partsPlaced.length > 0 && minsLeft === 0) {
        const totalParts = partsPlaced.length;
        partsPlaced.forEach((p, idx) => {
          const av = dayAvailabilities[p.dayIdx];
          const def = resolveShiftDef(rota.settings, av.shiftType);
          const partTitle =
            totalParts > 1
              ? `${task.title} (Session ${idx + 1}/${totalParts})`
              : task.title;
          orderCursorDay = Math.max(orderCursorDay, p.dayIdx);
          scheduled.push({
            title: partTitle.slice(0, 160),
            difficulty: totalParts > 1 ? mapMinutesToRank(p.mins) : task.difficulty,
            dayOffset: p.dayIdx,
            scheduledDate: av.dateKey,
            estimatedMinutes: p.mins,
            doingMinutes: Math.round((doingMin * p.mins) / totalMin),
            reviewMinutes: Math.max(0, p.mins - Math.round((doingMin * p.mins) / totalMin)),
            timeSlotLabel: p.slot,
            placementReason: `Split into ${totalParts} sessions to fit around ${
              av.isUnknown ? 'unknown-day cap' : def.label
            }`,
            phaseIndex: task.phaseIndex ?? 0,
            isLightReview: isLight,
            shiftType: av.shiftType,
            orderIndex: task.orderIndex,
          });
        });
        continue;
      }

      for (const p of partsPlaced) {
        remainingCap[p.dayIdx] += p.mins;
      }
      for (let d = 0; d < windowCursors.length; d++) {
        windowCursors[d] = savedCursors[d];
      }
    }

    unscheduled.push({
      title: task.title.slice(0, 160),
      difficulty: task.difficulty,
      estimatedMinutes: totalMin,
      reason:
        totalAvailableMinutes < totalRequiredMinutes
          ? 'Not enough available time before deadline after shifts, sleep & recovery'
          : `No single window fits ${totalMin}m${task.canSplit ? ' before deadline' : ' (non-splittable)'}`,
      orderIndex: task.orderIndex,
      phaseIndex: task.phaseIndex ?? 0,
      isBoss: task.isBoss,
    });
  }

  const scheduledMinutes = scheduled.reduce((sum, q) => sum + q.estimatedMinutes, 0);
  const overflowMinutes = unscheduled.reduce((sum, u) => sum + u.estimatedMinutes, 0);

  return {
    scheduled,
    unscheduled,
    dayAvailabilities,
    totalRequiredMinutes,
    totalAvailableMinutes,
    scheduledMinutes,
    overflowMinutes,
    shiftCounts,
  };
}

export function buildRotaRebalanceProposal(params: {
  goals: Goal[];
  tasks: DailyTask[];
  todayKey: string;
  rota: ShiftRotaState;
  targetGoalId?: string;
  triggerReason: string;
}): RebalanceProposalSummary {
  const { goals, tasks, todayKey, rota, targetGoalId, triggerReason } = params;
  const scopedGoals = (targetGoalId ? goals.filter((g) => g.id === targetGoalId) : goals).filter(
    (g) => !g.paused
  );
  const scopedGoalIds = new Set(scopedGoals.map((g) => g.id));

  const relevantTasks = tasks.filter(
    (t) =>
      !t.isRecoveryQuest &&
      (t.questType ?? 'main') === 'main' &&
      scopedGoalIds.has(t.goalId)
  );

  const preservedCompletedCount = relevantTasks.filter((t) => t.completed).length;
  const preservedPinnedTasks = relevantTasks.filter((t) => !t.completed && Boolean(t.pinned));
  const preservedPinnedCount = preservedPinnedTasks.length;

  const fixedLoadByDate = new Map<string, number>();
  for (const t of tasks) {
    if (t.completed) continue;
    const isMovableCandidate =
      !t.isRecoveryQuest &&
      (t.questType ?? 'main') === 'main' &&
      scopedGoalIds.has(t.goalId) &&
      !t.pinned;
    if (!isMovableCandidate) {
      fixedLoadByDate.set(t.scheduledDate, (fixedLoadByDate.get(t.scheduledDate) ?? 0) + getTaskEstimatedMinutes(t));
    }
  }

  const moves: RebalanceProposedMove[] = [];
  const overflow: RebalanceProposalSummary['overflow'] = [];
  let totalRequiredMinutes = 0;
  let totalAvailableMinutes = 0;

  for (const goal of scopedGoals) {
    const goalTasks = tasks.filter(
      (t) =>
        t.goalId === goal.id &&
        !t.isRecoveryQuest &&
        (t.questType ?? 'main') === 'main'
    );
    const unfinishedUnpinned = goalTasks
      .filter((t) => !t.completed && !t.pinned)
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.id.localeCompare(b.id));

    if (unfinishedUnpinned.length === 0) continue;

    const createdKey = goal.createdAt && /^\d{4}-\d{2}-\d{2}/.test(goal.createdAt)
      ? goal.createdAt.slice(0, 10)
      : todayKey;
    const deadlineFromGoal = addDaysToDateKey(createdKey, Math.max(1, goal.targetDays) - 1);
    const maxScheduled = goalTasks.map((t) => t.scheduledDate).sort().pop() ?? todayKey;
    const endDateKey = deadlineFromGoal >= maxScheduled ? deadlineFromGoal : maxScheduled;
    const horizonDays = Math.max(7, Math.min(365, diffDaysBetweenKeys(todayKey, endDateKey) + 1));

    const dayLoadRunning = new Map<string, number>();
    const affectedIds = new Set<string>();
    const affectedReasons = new Map<string, string>();

    for (const t of unfinishedUnpinned) {
      const est = getTaskEstimatedMinutes(t);
      if (t.scheduledDate < todayKey) {
        affectedIds.add(t.id);
        affectedReasons.set(t.id, 'Missed past date');
        continue;
      }
      const avail = computeDayAvailability({
        dateKey: t.scheduledDate,
        rota,
        existingBookedMinutes: fixedLoadByDate.get(t.scheduledDate) ?? 0,
      });
      const def = resolveShiftDef(rota.settings, avail.shiftType);
      const usedSoFar = dayLoadRunning.get(t.scheduledDate) ?? 0;
      const isHard = isHardTaskDifficulty(t.difficulty);
      if (avail.shiftType === 'call_24h' && avail.availableMinutes === 0) {
        affectedIds.add(t.id);
        affectedReasons.set(t.id, `Conflicts with ${def.label}`);
      } else if (avail.lightReviewOnly && (isHard || est > rota.settings.lightReviewMaxMinutes)) {
        affectedIds.add(t.id);
        affectedReasons.set(t.id, `Too heavy for ${def.label} recovery day`);
      } else if (usedSoFar + est > avail.remainingMinutes) {
        affectedIds.add(t.id);
        affectedReasons.set(
          t.id,
          avail.isUnknown
            ? `Exceeds conservative unknown-day cap (${avail.remainingMinutes}m)`
            : `Exceeds ${def.label} available time (${avail.remainingMinutes}m)`
        );
      } else {
        dayLoadRunning.set(t.scheduledDate, usedSoFar + est);
      }
    }

    if (affectedIds.size === 0) continue;

    const affectedTasks = unfinishedUnpinned.filter((t) => affectedIds.has(t.id));
    const lockedOtherTasks = tasks.filter(
      (t) => !t.completed && !affectedIds.has(t.id)
    );

    const scheduleResult = scheduleGoalTasksWithRota({
      tasks: affectedTasks.map((t, idx) => ({
        id: t.id,
        title: t.title,
        difficulty: t.difficulty,
        doingMinutes: getTaskEstimatedMinutes(t),
        reviewMinutes: 0,
        canSplit: false,
        isLightReview: !isHardTaskDifficulty(t.difficulty) && getTaskEstimatedMinutes(t) <= rota.settings.lightReviewMaxMinutes,
        isBoss: t.difficulty === 'S' || /^\[BOSS\]/i.test(t.title),
        orderIndex: idx,
      })),
      startDateKey: todayKey,
      targetDays: horizonDays,
      rota,
      existingTasks: lockedOtherTasks,
    });

    totalRequiredMinutes += scheduleResult.totalRequiredMinutes;
    totalAvailableMinutes += scheduleResult.totalAvailableMinutes;

    scheduleResult.scheduled.forEach((s) => {
      const orig = affectedTasks[s.orderIndex];
      if (!orig) return;
      if (s.scheduledDate !== orig.scheduledDate || s.timeSlotLabel !== orig.timeSlotLabel) {
        moves.push({
          taskId: orig.id,
          goalId: goal.id,
          title: orig.title,
          difficulty: orig.difficulty,
          oldDate: orig.scheduledDate,
          newDate: s.scheduledDate,
          estimatedMinutes: s.estimatedMinutes,
          oldTimeSlotLabel: orig.timeSlotLabel,
          newTimeSlotLabel: s.timeSlotLabel,
          reason: `${affectedReasons.get(orig.id) ?? 'Shift conflict'} → ${s.placementReason}`,
          shiftType: s.shiftType,
        });
      }
    });

    scheduleResult.unscheduled.forEach((u) => {
      const orig = affectedTasks[u.orderIndex];
      if (!orig) return;
      overflow.push({
        taskId: orig.id,
        goalId: goal.id,
        title: orig.title,
        oldDate: orig.scheduledDate,
        estimatedMinutes: u.estimatedMinutes,
        reason: u.reason,
      });
    });
  }

  const overflowMinutes = overflow.reduce((s, o) => s + o.estimatedMinutes, 0);

  return {
    goalId: targetGoalId,
    goalTitle: targetGoalId ? scopedGoals[0]?.title : undefined,
    triggerReason,
    moves,
    overflow,
    preservedPinnedCount,
    preservedCompletedCount,
    totalRequiredMinutes,
    totalAvailableMinutes,
    overflowMinutes,
  };
}

export function buildRotaSummaryForAI(rota: ShiftRotaState, startDateKey: string, targetDays: number): string {
  const horizon = Math.min(31, Math.max(1, targetDays));
  const lines: string[] = [];
  let offDays = 0;
  let callDays = 0;
  let postCallDays = 0;
  let unknownDays = 0;
  let totalAvail = 0;
  for (let d = 0; d < horizon; d++) {
    const dk = addDaysToDateKey(startDateKey, d);
    const av = computeDayAvailability({ dateKey: dk, rota });
    const def = resolveShiftDef(rota.settings, av.shiftType);
    totalAvail += av.availableMinutes;
    if (av.isConfirmedOff) offDays++;
    else if (av.shiftType === 'call_24h') callDays++;
    else if (av.isPostCall) postCallDays++;
    else if (av.isUnknown) unknownDays++;
    if (d < 14) {
      lines.push(`${dk}: ${def.shortLabel} (${av.availableMinutes}m${av.lightReviewOnly ? ', light review only' : ''})`);
    }
  }
  return `First ${horizon}d rota: ${offDays} off/leave, ${callDays} 24h-call, ${postCallDays} post-call, ${unknownDays} blank/unknown (NOT off). Total free study time: ${totalAvail}m. Next 14d: ${lines.join('; ')}`;
}
