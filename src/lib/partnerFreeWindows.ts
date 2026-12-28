import {
  computeDayAvailability,
  resolveShiftDef,
  ShiftRotaState,
} from './shiftRotaEngine';
import { addDaysToDateKey } from './goalRescheduleUtils';

export interface PartnerFreeWindowSuggestion {
  dateKey: string;
  dayLabel: string;
  windowLabel: string;
  overlapMinutes: number;
  myShiftLabel: string;
  partnerShiftLabel: string;
  bothConfirmedOff: boolean;
  score: number;
}

function formatClock(minutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(minutes)));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatShortDayLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === addDaysToDateKey(todayKey, 1)) return 'Tomorrow';
  const [y, mo, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (mo || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function findPartnerFreeWindows(params: {
  todayKey: string;
  myRota: ShiftRotaState;
  partnerRota: ShiftRotaState;
  horizonDays?: number;
  limit?: number;
}): PartnerFreeWindowSuggestion[] {
  const horizon = Math.max(3, Math.min(28, params.horizonDays ?? 14));
  const limit = Math.max(1, Math.min(6, params.limit ?? 3));
  const candidates: PartnerFreeWindowSuggestion[] = [];

  for (let offset = 0; offset < horizon; offset++) {
    const dateKey = addDaysToDateKey(params.todayKey, offset);
    const mine = computeDayAvailability({ dateKey, rota: params.myRota });
    const theirs = computeDayAvailability({ dateKey, rota: params.partnerRota });

    if (mine.shiftType === 'call_24h' || theirs.shiftType === 'call_24h') continue;
    if (mine.freeWindows.length === 0 || theirs.freeWindows.length === 0) continue;

    let bestStart = 0;
    let bestEnd = 0;
    let bestDuration = 0;

    for (const wA of mine.freeWindows) {
      for (const wB of theirs.freeWindows) {
        const start = Math.max(wA.startMin, wB.startMin);
        const end = Math.min(wA.endMin, wB.endMin);
        const duration = end - start;
        if (duration > bestDuration) {
          bestDuration = duration;
          bestStart = start;
          bestEnd = end;
        }
      }
    }

    if (bestDuration < 45) continue;

    const myShiftDef = resolveShiftDef(params.myRota.settings, mine.shiftType);
    const partnerShiftDef = resolveShiftDef(params.partnerRota.settings, theirs.shiftType);
    const bothConfirmedOff = mine.isConfirmedOff && theirs.isConfirmedOff;
    const eitherPostCall = mine.isPostCall || theirs.isPostCall;

    // Score prioritizes both confirmed off > clean non-post-call days > longer overlap > sooner date
    let score = bestDuration;
    if (bothConfirmedOff) score += 600;
    else if (mine.isConfirmedOff || theirs.isConfirmedOff) score += 220;
    if (eitherPostCall) score -= 180;
    if (!mine.isUnknown && !theirs.isUnknown) score += 90;
    score -= offset * 8;

    candidates.push({
      dateKey,
      dayLabel: formatShortDayLabel(dateKey, params.todayKey),
      windowLabel: `${formatClock(bestStart)}–${formatClock(bestEnd)}`,
      overlapMinutes: bestDuration,
      myShiftLabel: myShiftDef.shortLabel || myShiftDef.label,
      partnerShiftLabel: partnerShiftDef.shortLabel || partnerShiftDef.label,
      bothConfirmedOff,
      score,
    });
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, limit);
}
