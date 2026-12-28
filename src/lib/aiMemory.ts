export type HabitFrictionReason = 'too_tired' | 'wrong_time' | 'too_big' | 'forgot';

export interface HabitFrictionEntry {
  habitId: string;
  habitTitle: string;
  reason: HabitFrictionReason;
  dateKey: string;
  appliedFix?: string;
}

export interface UserAIContextMemory {
  preferredSessionMinutes: number;
  bestEnergyWindow: 'morning' | 'afternoon' | 'evening' | 'flexible';
  shiftFatigueNote: string;
  habitFrictionLog: HabitFrictionEntry[];
  habitTriggerCues?: Record<string, string>;
  updatedAt: string;
}

const STORAGE_KEY = 'arise_ai_context_memory_v1';
const MAX_FRICTION_LOG = 24;

export const FRICTION_REASON_META: Record<
  HabitFrictionReason,
  { label: string; suggestedFixLabel: string }
> = {
  too_tired: {
    label: 'Too tired',
    suggestedFixLabel: 'Skip on heavy / post-call shifts',
  },
  wrong_time: {
    label: 'Wrong time',
    suggestedFixLabel: 'Shift to next time-of-day slot',
  },
  too_big: {
    label: 'Too big',
    suggestedFixLabel: 'Shrink to 10m tiny starter (E-Rank)',
  },
  forgot: {
    label: 'Forgot',
    suggestedFixLabel: 'Anchor to a daily trigger cue',
  },
};

export function createDefaultAIMemory(): UserAIContextMemory {
  return {
    preferredSessionMinutes: 30,
    bestEnergyWindow: 'flexible',
    shiftFatigueNote: 'Keep post-call and 24h call days light (under 20m per session).',
    habitFrictionLog: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadUserAIMemory(): UserAIContextMemory {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultAIMemory();
    const parsed = JSON.parse(raw) as Partial<UserAIContextMemory>;
    return {
      preferredSessionMinutes:
        typeof parsed.preferredSessionMinutes === 'number' &&
        parsed.preferredSessionMinutes >= 10 &&
        parsed.preferredSessionMinutes <= 180
          ? parsed.preferredSessionMinutes
          : 30,
      bestEnergyWindow:
        parsed.bestEnergyWindow === 'morning' ||
        parsed.bestEnergyWindow === 'afternoon' ||
        parsed.bestEnergyWindow === 'evening' ||
        parsed.bestEnergyWindow === 'flexible'
          ? parsed.bestEnergyWindow
          : 'flexible',
      shiftFatigueNote:
        typeof parsed.shiftFatigueNote === 'string' && parsed.shiftFatigueNote.trim()
          ? parsed.shiftFatigueNote.trim().slice(0, 180)
          : createDefaultAIMemory().shiftFatigueNote,
      habitFrictionLog: Array.isArray(parsed.habitFrictionLog)
        ? parsed.habitFrictionLog.slice(-MAX_FRICTION_LOG)
        : [],
      habitTriggerCues:
        parsed.habitTriggerCues && typeof parsed.habitTriggerCues === 'object'
          ? parsed.habitTriggerCues
          : {},
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createDefaultAIMemory();
  }
}

export function saveUserAIMemory(next: UserAIContextMemory): UserAIContextMemory {
  const clean: UserAIContextMemory = {
    ...next,
    habitFrictionLog: next.habitFrictionLog.slice(-MAX_FRICTION_LOG),
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function recordHabitFriction(entry: HabitFrictionEntry): UserAIContextMemory {
  const current = loadUserAIMemory();
  const filtered = current.habitFrictionLog.filter(
    (e) => !(e.habitId === entry.habitId && e.dateKey === entry.dateKey)
  );
  return saveUserAIMemory({
    ...current,
    habitFrictionLog: [...filtered, entry].slice(-MAX_FRICTION_LOG),
  });
}

export function getHabitTriggerCue(habitId: string): string | undefined {
  const cues = loadUserAIMemory().habitTriggerCues;
  return cues?.[habitId];
}

export function setHabitTriggerCue(habitId: string, cue?: string): void {
  const current = loadUserAIMemory();
  const nextCues = { ...(current.habitTriggerCues ?? {}) };
  const trimmed = (cue ?? '').trim().slice(0, 80);
  if (trimmed) {
    nextCues[habitId] = trimmed;
  } else {
    delete nextCues[habitId];
  }
  saveUserAIMemory({
    ...current,
    habitTriggerCues: nextCues,
  });
}

export function formatAIMemorySummary(memory: UserAIContextMemory = loadUserAIMemory()): string {
  const parts: string[] = [
    `Preferred session: ~${memory.preferredSessionMinutes}m`,
    `Best energy: ${memory.bestEnergyWindow}`,
  ];
  if (memory.shiftFatigueNote) {
    parts.push(`Shift rule: ${memory.shiftFatigueNote}`);
  }
  const recent = memory.habitFrictionLog.slice(-3);
  if (recent.length > 0) {
    const summary = recent
      .map((r) => `${r.habitTitle} (${FRICTION_REASON_META[r.reason].label})`)
      .join('; ');
    parts.push(`Recent habit friction: ${summary}`);
  }
  return parts.join(' | ');
}
