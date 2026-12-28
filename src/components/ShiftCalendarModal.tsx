import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Paintbrush,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { AvatarId, DailyTask, getAvatarOption } from '../lib/systemEngine';
import { SharedPartnerItem } from '../lib/partnerStore';
import {
  cloneRotaSettings,
  computeDayAvailability,
  DEFAULT_ROTA_SETTINGS,
  formatDurationHours,
  getAllShiftDefs,
  getShiftAccentStyles,
  getShiftDurationMinutes,
  getShiftForDate,
  PaintedShiftType,
  resolveShiftDef,
  RotaSettings,
  shiftCrossesMidnight,
  ShiftRotaState,
} from '../lib/shiftRotaEngine';
import { addDaysToDateKey, formatDateKeyLocal } from '../lib/goalRescheduleUtils';
import { CalendarDayDrawer } from './CalendarDayDrawer';
import { ShiftManagerPanel } from './ShiftManagerPanel';
import {
  AnimatedModalShell,
  AnimatedToggleSwitch,
  IconActionButton,
  TactileButton,
} from './MotionPrimitives';
import { ShiftIcon } from '../lib/shiftIcons';
import { snappySpring } from '../lib/motionPresets';
import { cn } from '../lib/cn';

const AUTO_POST_CALL_KEY = 'arise_auto_post_call_v1';

type CalendarMode = 'view' | 'paint' | 'manage';
type CalendarView = 'month' | 'week';
type RotaFilter = 'shared' | 'yours' | 'partner';

interface ShiftCalendarModalProps {
  open: boolean;
  onClose: () => void;
  todayKey: string;
  rota: ShiftRotaState;
  selfName?: string | null;
  selfAvatarId?: AvatarId;
  partnerRota?: ShiftRotaState | null;
  partnerName?: string | null;
  partnerAvatarId?: AvatarId;
  sharedQuests?: SharedPartnerItem[];
  currentUid?: string | null;
  tasks?: DailyTask[];
  initialFocusDateKey?: string;
  embedded?: boolean;
  desktopTopRightClearance?: 'none' | 'ring' | 'timer';
  onOpenDayQuests?: (dateKey: string) => void;
  onOpenAutoSchedule?: () => void;
  onSaveRota: (
    nextRota: ShiftRotaState,
    changedMonthKeys: string[],
    settingsChanged: boolean
  ) => Promise<void>;
}

const WEEKDAYS_FULL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function monthKeyFromYearMonth(year: number, monthIdx0: number): string {
  return `${year}-${String(monthIdx0 + 1).padStart(2, '0')}`;
}

interface MonthCell {
  dateKey: string;
  dayNum: number;
  monthShort: string;
  inMonth: boolean;
  isWeekend: boolean;
}

function buildMonthGrid(year: number, monthIdx0: number): MonthCell[] {
  const firstOfMonth = new Date(year, monthIdx0, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIdx0 + 1, 0).getDate();
  const cells: MonthCell[] = [];

  for (let i = startOffset; i > 0; i--) {
    const d = new Date(year, monthIdx0, 1 - i);
    const dow = d.getDay();
    cells.push({
      dateKey: formatDateKeyLocal(d),
      dayNum: d.getDate(),
      monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
      inMonth: false,
      isWeekend: dow === 0 || dow === 6,
    });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIdx0, day);
    const dow = d.getDay();
    cells.push({
      dateKey: formatDateKeyLocal(d),
      dayNum: day,
      monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
      inMonth: true,
      isWeekend: dow === 0 || dow === 6,
    });
  }
  while (cells.length % 7 !== 0) {
    const nextIdx = cells.length - startOffset + 1;
    const d = new Date(year, monthIdx0, nextIdx);
    const dow = d.getDay();
    cells.push({
      dateKey: formatDateKeyLocal(d),
      dayNum: d.getDate(),
      monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
      inMonth: false,
      isWeekend: dow === 0 || dow === 6,
    });
  }
  return cells;
}

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function getMondayOfWeek(dateKey: string): string {
  const d = parseDateKeyLocal(dateKey);
  const offset = (d.getDay() + 6) % 7;
  return addDaysToDateKey(dateKey, -offset);
}

interface WeekCell {
  dateKey: string;
  dayNum: number;
  weekdayShort: string;
  monthShort: string;
  isWeekend: boolean;
}

function buildWeekCells(weekStartKey: string): WeekCell[] {
  const out: WeekCell[] = [];
  for (let i = 0; i < 7; i++) {
    const dk = addDaysToDateKey(weekStartKey, i);
    const d = parseDateKeyLocal(dk);
    const dow = d.getDay();
    out.push({
      dateKey: dk,
      dayNum: d.getDate(),
      weekdayShort: WEEKDAYS_FULL[i],
      monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
      isWeekend: dow === 0 || dow === 6,
    });
  }
  return out;
}

export const ShiftCalendarModal: React.FC<ShiftCalendarModalProps> = ({
  open,
  onClose,
  todayKey,
  rota,
  selfName = 'You',
  selfAvatarId,
  partnerRota = null,
  partnerName = null,
  partnerAvatarId,
  sharedQuests = [],
  currentUid = null,
  tasks = [],
  initialFocusDateKey,
  embedded = false,
  desktopTopRightClearance = 'none',
  onOpenDayQuests,
  onOpenAutoSchedule,
  onSaveRota,
}) => {
  const initialFocus = initialFocusDateKey || todayKey;
  const isPaired = Boolean(partnerName);
  const partnerInitial = (partnerName?.trim().charAt(0) || 'P').toUpperCase();
  const [mode, setMode] = useState<CalendarMode>('view');
  const [calendarView, setCalendarView] = useState<CalendarView>('month');
  const [rotaFilter, setRotaFilter] = useState<RotaFilter>(() => (isPaired ? 'shared' : 'yours'));
  const [weekStartKey, setWeekStartKey] = useState<string>(() => getMondayOfWeek(initialFocus));
  const [viewYear, setViewYear] = useState<number>(() => {
    const [y] = initialFocus.split('-').map(Number);
    return Number.isFinite(y) ? y : new Date().getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    const [, m] = initialFocus.split('-').map(Number);
    return Number.isFinite(m) ? m - 1 : new Date().getMonth();
  });
  const [monthDir, setMonthDir] = useState<number>(1);
  const [brush, setBrush] = useState<PaintedShiftType>('day');
  const [draftEntries, setDraftEntries] = useState<Record<string, PaintedShiftType>>(() => ({
    ...rota.entries,
  }));
  const [paintSessionSnapshot, setPaintSessionSnapshot] = useState<Record<
    string,
    PaintedShiftType
  > | null>(null);
  const [draftSettings, setDraftSettings] = useState<RotaSettings>(() =>
    cloneRotaSettings(rota.settings ?? DEFAULT_ROTA_SETTINGS)
  );
  const [history, setHistory] = useState<Array<Record<string, PaintedShiftType>>>([]);
  const [selectedDayKey, setSelectedDayKey] = useState<string>(initialFocus);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const [autoPostCall, setAutoPostCall] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTO_POST_CALL_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const isDraggingRef = useRef<boolean>(false);
  const dragActionRef = useRef<'set' | 'remove'>('set');
  const dragSnapshotTakenRef = useRef<boolean>(false);
  const mousePaintedDownRef = useRef<string | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const didInitialSyncRef = useRef<boolean>(open);

  useEffect(() => {
    if (!open) {
      didInitialSyncRef.current = false;
      return;
    }
    if (didInitialSyncRef.current) {
      didInitialSyncRef.current = false;
      return;
    }
    setDraftEntries({ ...rota.entries });
    setDraftSettings(cloneRotaSettings(rota.settings));
    setPaintSessionSnapshot(null);
    setHistory([]);
    setErrorMsg(null);
    const focus = initialFocusDateKey || todayKey;
    setSelectedDayKey(focus);
    setWeekStartKey(getMondayOfWeek(focus));
    const [y, m] = focus.split('-').map(Number);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [open, rota, initialFocusDateKey, todayKey]);

  useEffect(() => {
    if (!isPaired) {
      setRotaFilter('yours');
    } else {
      setRotaFilter((prev) => (prev === 'yours' ? 'shared' : prev));
    }
  }, [isPaired]);

  const effectiveRotaFilter: RotaFilter = isPaired ? rotaFilter : 'yours';
  const isPartnerOnlyView = effectiveRotaFilter === 'partner';

  useEffect(() => {
    if (isPartnerOnlyView && mode === 'paint') {
      setMode('view');
    }
  }, [isPartnerOnlyView, mode]);

  useEffect(() => {
    if (!open) return;
    const stopDrag = () => {
      isDraggingRef.current = false;
      dragSnapshotTakenRef.current = false;
      // Clear mouse-handled click marker after the current click event turn.
      window.setTimeout(() => {
        mousePaintedDownRef.current = null;
      }, 0);
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    return () => {
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
    };
  }, [open]);

  const monthCells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const weekCells = useMemo(() => buildWeekCells(weekStartKey), [weekStartKey]);
  const weekRowCount = Math.max(4, Math.ceil(monthCells.length / 7));

  const monthShortLabel = useMemo(
    () => new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, { month: 'short' }),
    [viewYear, viewMonth]
  );
  const monthFullLabel = useMemo(
    () => new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, { month: 'long' }),
    [viewYear, viewMonth]
  );

  const weekRangeLabel = useMemo(() => {
    const start = weekCells[0];
    const end = weekCells[6];
    if (!start || !end) return '';
    if (start.monthShort === end.monthShort) {
      return `${start.monthShort} ${start.dayNum}–${end.dayNum}`;
    }
    return `${start.monthShort} ${start.dayNum} – ${end.monthShort} ${end.dayNum}`;
  }, [weekCells]);

  const todayDowMon0 = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return -1;
    const dt = new Date(y, m - 1, d);
    return (dt.getDay() + 6) % 7;
  }, [todayKey]);

  const isViewingCurrentMonth = useMemo(() => {
    if (calendarView === 'week') {
      return weekCells.some((c) => c.dateKey === todayKey);
    }
    const [ty, tm] = todayKey.split('-').map(Number);
    return ty === viewYear && tm - 1 === viewMonth;
  }, [calendarView, weekCells, todayKey, viewYear, viewMonth]);

  const draftRota: ShiftRotaState = useMemo(
    () => ({ entries: draftEntries, settings: draftSettings }),
    [draftEntries, draftSettings]
  );

  const effectivePartnerRota: ShiftRotaState = useMemo(
    () =>
      partnerRota ?? {
        entries: {},
        settings: DEFAULT_ROTA_SETTINGS,
      },
    [partnerRota]
  );

  const allShifts = useMemo(() => getAllShiftDefs(draftSettings), [draftSettings]);
  const summaryRota = isPartnerOnlyView ? effectivePartnerRota : draftRota;
  const summarySettings = summaryRota.settings;
  const summaryAllShifts = useMemo(() => getAllShiftDefs(summarySettings), [summarySettings]);

  const selectedDayInfo = useMemo(
    () => computeDayAvailability({ dateKey: selectedDayKey, rota: draftRota }),
    [selectedDayKey, draftRota]
  );

  const selectedPartnerDayInfo = useMemo(
    () =>
      isPaired
        ? computeDayAvailability({ dateKey: selectedDayKey, rota: effectivePartnerRota })
        : null,
    [isPaired, selectedDayKey, effectivePartnerRota]
  );

  const sharedQuestsByDate = useMemo(() => {
    const map = new Map<string, SharedPartnerItem[]>();
    for (const q of sharedQuests) {
      if (!q.scheduledDate) continue;
      const arr = map.get(q.scheduledDate);
      if (arr) arr.push(q);
      else map.set(q.scheduledDate, [q]);
    }
    return map;
  }, [sharedQuests]);

  // Index tasks by dateKey for fast cell rendering
  const tasksByDate = useMemo(() => {
    const map = new Map<string, DailyTask[]>();
    for (const t of tasks) {
      const arr = map.get(t.scheduledDate);
      if (arr) arr.push(t);
      else map.set(t.scheduledDate, [t]);
    }
    return map;
  }, [tasks]);

  const dirtyMonthKeys = useMemo(() => {
    const keys = new Set<string>();
    const allDates = new Set([...Object.keys(rota.entries), ...Object.keys(draftEntries)]);
    for (const dk of allDates) {
      if (rota.entries[dk] !== draftEntries[dk]) {
        keys.add(dk.slice(0, 7));
      }
    }
    return Array.from(keys);
  }, [rota.entries, draftEntries]);

  const settingsChanged = useMemo(
    () => JSON.stringify(rota.settings) !== JSON.stringify(draftSettings),
    [rota.settings, draftSettings]
  );

  const hasUnsavedChanges = dirtyMonthKeys.length > 0 || settingsChanged;

  const hasPaintSessionChanges = useMemo(() => {
    if (!paintSessionSnapshot) return false;
    const allDates = new Set([
      ...Object.keys(paintSessionSnapshot),
      ...Object.keys(draftEntries),
    ]);
    for (const dk of allDates) {
      if (paintSessionSnapshot[dk] !== draftEntries[dk]) return true;
    }
    return false;
  }, [paintSessionSnapshot, draftEntries]);

  const monthSummary = useMemo(() => {
    const counts = new Map<string, number>();
    let blank = 0;
    let totalShiftMinutes = 0;
    let totalFreeMinutes = 0;
    let offDays = 0;
    for (const cell of monthCells) {
      if (!cell.inMonth) continue;
      const shift = getShiftForDate(summaryRota, cell.dateKey);
      const def = resolveShiftDef(summarySettings, shift);
      if (shift === 'unknown') {
        blank += 1;
      } else {
        counts.set(shift, (counts.get(shift) ?? 0) + 1);
      }
      if (def.isConfirmedOff) offDays += 1;
      totalShiftMinutes += getShiftDurationMinutes(def);
      const av = computeDayAvailability({ dateKey: cell.dateKey, rota: summaryRota });
      totalFreeMinutes += av.availableMinutes;
    }
    return { counts, blank, totalShiftMinutes, totalFreeMinutes, offDays };
  }, [monthCells, summaryRota, summarySettings]);

  const toggleAutoPostCall = () => {
    setAutoPostCall((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTO_POST_CALL_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const applyShiftToDate = (dateKey: string, targetShift: PaintedShiftType | 'clear') => {
    setDraftEntries((prev) => {
      const current = prev[dateKey];
      const target = targetShift === 'clear' ? undefined : targetShift;
      if (current === target) return prev;
      if (!dragSnapshotTakenRef.current) {
        dragSnapshotTakenRef.current = true;
        setHistory((h) => [...h.slice(-24), { ...prev }]);
      }
      const next = { ...prev };
      if (target === undefined) {
        delete next[dateKey];
      } else {
        next[dateKey] = target;
        if (target === 'call_24h' && autoPostCall) {
          const nextDateKey = addDaysToDateKey(dateKey, 1);
          if (!next[nextDateKey]) {
            next[nextDateKey] = 'post_call';
          }
        }
      }
      return next;
    });
  };

  const paintToggleDate = (dateKey: string): 'set' | 'remove' => {
    const action: 'set' | 'remove' = draftEntries[dateKey] === brush ? 'remove' : 'set';
    applyShiftToDate(dateKey, action === 'remove' ? 'clear' : brush);
    return action;
  };

  const handleQuickAssignShift = (dateKey: string, shiftId: PaintedShiftType | 'clear') => {
    dragSnapshotTakenRef.current = false;
    applyShiftToDate(dateKey, shiftId);
  };

  const handleViewClickDate = (dateKey: string) => {
    if (selectedDayKey === dateKey && drawerOpen && onOpenDayQuests) {
      setDrawerOpen(false);
      onOpenDayQuests(dateKey);
      return;
    }
    setSelectedDayKey(dateKey);
    setDrawerOpen(true);
  };

  const handlePointerDownCell = (dateKey: string, e: React.PointerEvent) => {
    if (mode !== 'paint') return;
    // Only allow click-and-drag painting with a mouse; touch uses tap-to-paint so scrolling never paints.
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    isDraggingRef.current = true;
    dragSnapshotTakenRef.current = false;
    mousePaintedDownRef.current = dateKey;
    setSelectedDayKey(dateKey);
    dragActionRef.current = paintToggleDate(dateKey);
  };

  const handleClickCell = (dateKey: string) => {
    if (mode === 'paint') {
      if (mousePaintedDownRef.current === dateKey) {
        mousePaintedDownRef.current = null;
        return;
      }
      dragSnapshotTakenRef.current = false;
      setSelectedDayKey(dateKey);
      paintToggleDate(dateKey);
      return;
    }
    if (mode === 'view') {
      handleViewClickDate(dateKey);
    }
  };

  const handlePointerMoveGrid = (e: React.PointerEvent) => {
    if (mode !== 'paint' || !isDraggingRef.current || e.pointerType !== 'mouse') return;
    const targetEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const cellEl = targetEl?.closest?.('[data-date-key]') as HTMLElement | null;
    const dk = cellEl?.getAttribute('data-date-key');
    if (dk) {
      setSelectedDayKey(dk);
      applyShiftToDate(dk, dragActionRef.current === 'remove' ? 'clear' : brush);
    }
  };

  const handleDeleteCustomShift = (shiftId: string) => {
    setDraftSettings((prev) => {
      const nextCustom = { ...(prev.customShifts ?? {}) };
      delete nextCustom[shiftId];
      return {
        ...prev,
        customShifts: Object.keys(nextCustom).length > 0 ? nextCustom : undefined,
      };
    });
    setDraftEntries((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [dk, val] of Object.entries(next)) {
        if (val === shiftId) {
          delete next[dk];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    if (brush === shiftId) setBrush('day');
  };

  const handleUndo = () => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setDraftEntries(last);
      return prev.slice(0, -1);
    });
  };

  const handleClearPaintSession = () => {
    if (!paintSessionSnapshot || !hasPaintSessionChanges) return;
    setHistory((h) => [...h.slice(-24), { ...draftEntries }]);
    setDraftEntries({ ...paintSessionSnapshot });
  };

  const handleDiscard = () => {
    setDraftEntries({ ...rota.entries });
    setDraftSettings(cloneRotaSettings(rota.settings));
    setPaintSessionSnapshot(null);
    setHistory([]);
    setErrorMsg(null);
  };

  const handlePrevPeriod = () => {
    setMonthDir(-1);
    if (calendarView === 'week') {
      const nextWeek = addDaysToDateKey(weekStartKey, -7);
      setWeekStartKey(nextWeek);
      const d = parseDateKeyLocal(nextWeek);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      return;
    }
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextPeriod = () => {
    setMonthDir(1);
    if (calendarView === 'week') {
      const nextWeek = addDaysToDateKey(weekStartKey, 7);
      setWeekStartKey(nextWeek);
      const d = parseDateKeyLocal(nextWeek);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      return;
    }
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const [y, m] = todayKey.split('-').map(Number);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      const nextIdx = y * 12 + (m - 1);
      const curIdx = viewYear * 12 + viewMonth;
      setMonthDir(nextIdx >= curIdx ? 1 : -1);
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setWeekStartKey(getMondayOfWeek(todayKey));
    setSelectedDayKey(todayKey);
  };

  const handleSwitchCalendarView = (nextView: CalendarView) => {
    if (nextView === calendarView) return;
    if (nextView === 'week') {
      const target =
        selectedDayKey && selectedDayKey.startsWith(monthKeyFromYearMonth(viewYear, viewMonth))
          ? selectedDayKey
          : isViewingCurrentMonth
            ? todayKey
            : `${monthKeyFromYearMonth(viewYear, viewMonth)}-01`;
      setWeekStartKey(getMondayOfWeek(target));
    } else {
      const d = parseDateKeyLocal(weekStartKey);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
    setCalendarView(nextView);
  };

  const handleTouchStartGrid = (e: React.TouchEvent) => {
    if (mode === 'manage' || e.touches.length !== 1) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEndGrid = (e: React.TouchEvent) => {
    if (mode === 'manage' || !swipeStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
    const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      if (dx < 0) handleNextPeriod();
      else handlePrevPeriod();
    }
  };

  const handleSave = async (opts?: { exitPaintOnly?: boolean }) => {
    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onSaveRota(draftRota, dirtyMonthKeys, settingsChanged);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2200);
      if (opts?.exitPaintOnly) {
        setPaintSessionSnapshot(null);
        setMode('view');
      } else if (!embedded) {
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save shift calendar.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinishPaint = async () => {
    if (isSaving) return;
    if (!hasUnsavedChanges) {
      setPaintSessionSnapshot(null);
      setMode('view');
      return;
    }
    await handleSave({ exitPaintOnly: true });
  };

  const currentMonthKey = monthKeyFromYearMonth(viewYear, viewMonth);

  const panelContent = (
    <div
      className={cn(
        embedded
          ? 'relative w-full flex flex-col min-h-[calc(100dvh-52px)] md:min-h-[100dvh] pb-[calc(58px+env(safe-area-inset-bottom,0px))] md:pb-0'
          : 'relative w-full max-w-6xl max-h-[94dvh] min-h-0 flex flex-col overflow-hidden system-panel-active rounded-t-3xl md:rounded-2xl'
      )}
    >
      {/* Ultra-slim Minimal Header Bar — Zero fluff above the calendar */}
      <header
        className={cn(
          'flex items-center justify-between gap-2 shrink-0 select-none',
          embedded
            ? cn(
                'px-3 sm:px-5 pt-2.5 pb-2 bg-[#04070f]/95 backdrop-blur-md border-b border-slate-800/75 sticky top-0 z-20',
                desktopTopRightClearance === 'timer'
                  ? 'md:pr-36'
                  : desktopTopRightClearance === 'ring'
                    ? 'md:pr-20'
                    : ''
              )
            : 'px-4 sm:px-5 pt-3.5 pb-2.5 border-b border-slate-800/80 bg-[#050914]/95'
        )}
      >
        {mode === 'manage' ? (
          <div className="flex items-center gap-2 min-w-0">
            <TactileButton
              onClick={() => setMode('view')}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-xl border border-slate-800 bg-slate-900/80 text-xs font-medium text-slate-200 hover:border-sky-400/45 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Calendar</span>
            </TactileButton>
            <h2 className="font-display text-base sm:text-lg font-semibold text-slate-100 truncate">
              Shifts &amp; Recovery
            </h2>
          </div>
        ) : (
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={handleJumpToday}
              title="Jump to today"
              className="text-left group cursor-pointer px-1 py-0.5 rounded-lg hover:bg-slate-900/70 transition-colors min-w-0"
            >
              <div className="flex items-baseline gap-1.5 min-w-0">
                {calendarView === 'week' ? (
                  <span className="font-display text-lg sm:text-2xl font-bold tracking-tight text-slate-50 leading-none truncate">
                    {weekRangeLabel}
                  </span>
                ) : (
                  <>
                    <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-50 leading-none sm:hidden">
                      {monthShortLabel}
                    </span>
                    <span className="hidden sm:inline font-display text-2xl font-bold tracking-tight text-slate-50 leading-none">
                      {monthFullLabel}
                    </span>
                  </>
                )}
                <span className="hidden sm:inline font-mono text-xs sm:text-sm font-medium text-slate-400 tabular-nums leading-none shrink-0">
                  {viewYear}
                </span>
              </div>
            </button>

            <div className="flex items-center shrink-0">
              <IconActionButton
                onClick={handlePrevPeriod}
                aria-label={calendarView === 'week' ? 'Previous week' : 'Previous month'}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg text-slate-400 hover:text-sky-200 hover:bg-slate-800/70"
              >
                <ChevronLeft className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              </IconActionButton>
              <IconActionButton
                onClick={handleNextPeriod}
                aria-label={calendarView === 'week' ? 'Next week' : 'Next month'}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg text-slate-400 hover:text-sky-200 hover:bg-slate-800/70"
              >
                <ChevronRight className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              </IconActionButton>
            </div>

            {!isViewingCurrentMonth && (
              <TactileButton
                onClick={handleJumpToday}
                className="h-7 px-2 rounded-lg border border-sky-400/35 bg-sky-500/12 text-[11px] font-mono font-semibold text-sky-200 hover:bg-sky-500/20 cursor-pointer shrink-0"
              >
                Today
              </TactileButton>
            )}
          </div>
        )}

        {/* Compact Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {mode !== 'manage' && (
            <div
              role="tablist"
              aria-label="Calendar view mode"
              className="inline-flex items-center rounded-xl border border-slate-800/90 bg-slate-950/80 p-0.5 shrink-0"
            >
              {(['month', 'week'] as const).map((v) => {
                const active = calendarView === v;
                return (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSwitchCalendarView(v)}
                    className={cn(
                      'relative h-8 px-2 sm:px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
                      active ? 'text-sky-100' : 'text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="calendar-view-toggle"
                        transition={snappySpring}
                        className="absolute inset-0 rounded-lg bg-sky-500/20 border border-sky-400/40"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 sm:hidden">{v === 'month' ? 'M' : 'W'}</span>
                    <span className="relative z-10 hidden sm:inline">
                      {v === 'month' ? 'Month' : 'Week'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!isPartnerOnlyView && mode !== 'manage' && onOpenAutoSchedule && (
            <TactileButton
              onClick={onOpenAutoSchedule}
              title="AI Auto-Schedule next 14 days around your shifts"
              className="h-9 px-2.5 sm:px-3 rounded-xl border border-violet-400/40 bg-violet-500/14 hover:bg-violet-500/22 text-violet-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5 text-violet-300" />
              <span className="hidden sm:inline">AI Schedule</span>
              <span className="sm:hidden">AI</span>
            </TactileButton>
          )}

          {!isPartnerOnlyView && (
            <TactileButton
              onClick={() => {
                setMode((prev) => (prev === 'manage' ? 'view' : 'manage'));
                setDrawerOpen(false);
              }}
              aria-pressed={mode === 'manage'}
              title="Manage shifts, colors, icons & sleep"
              className={cn(
                'h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer',
                mode === 'manage'
                  ? 'border-violet-400/60 bg-violet-500/18 text-violet-100'
                  : 'border-slate-800/90 bg-slate-900/75 text-slate-300 hover:border-violet-400/45 hover:text-violet-100'
              )}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Shifts</span>
            </TactileButton>
          )}

          {!embedded && (
            <IconActionButton
              kick="spin"
              onClick={onClose}
              aria-label="Close shift calendar"
              className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/70"
            >
              <X className="w-4.5 h-4.5" />
            </IconActionButton>
          )}
        </div>
      </header>

      {/* Paired Avatar Toggle Bar (replaces bulky slider/buttons) */}
      {isPaired && mode !== 'manage' && (() => {
        const showSelf = effectiveRotaFilter === 'shared' || effectiveRotaFilter === 'yours';
        const showPartner = effectiveRotaFilter === 'shared' || effectiveRotaFilter === 'partner';
        const selfAvatar = selfAvatarId ? getAvatarOption(selfAvatarId) : null;
        const partnerAvatar = partnerAvatarId ? getAvatarOption(partnerAvatarId) : null;
        const selfInitial = ((selfName || 'Y').trim().charAt(0) || 'Y').toUpperCase();

        const toggleSelf = () => {
          if (effectiveRotaFilter === 'shared') setRotaFilter('partner');
          else if (effectiveRotaFilter === 'partner') setRotaFilter('shared');
        };
        const togglePartner = () => {
          if (effectiveRotaFilter === 'shared') setRotaFilter('yours');
          else if (effectiveRotaFilter === 'yours') setRotaFilter('shared');
        };

        return (
          <div className="px-3 sm:px-5 py-1.5 border-b border-slate-800/65 bg-[#050914]/90 flex items-center justify-between gap-3 shrink-0 select-none">
            <div className="flex items-center gap-2" role="group" aria-label="Toggle partner rotas">
              <button
                type="button"
                aria-pressed={showSelf}
                onClick={toggleSelf}
                title={showSelf ? 'Hide your rota' : 'Show your rota'}
                className={cn(
                  'group flex items-center gap-1.5 pr-2.5 pl-0.5 py-0.5 rounded-full border transition-all cursor-pointer',
                  showSelf
                    ? 'border-sky-400/65 bg-sky-500/12 text-sky-100'
                    : 'border-slate-800 bg-transparent text-slate-500 opacity-55 hover:opacity-85'
                )}
              >
                <span
                  className={cn(
                    'relative w-6 h-6 rounded-full overflow-hidden flex items-center justify-center shrink-0 ring-2 transition-colors',
                    showSelf ? 'ring-sky-400 bg-sky-950' : 'ring-slate-700 bg-slate-900'
                  )}
                >
                  {selfAvatar ? (
                    <img
                      src={selfAvatar.imagePath}
                      alt={selfName || 'You'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-sky-200">{selfInitial}</span>
                  )}
                </span>
                <span className="text-[11px] font-medium whitespace-nowrap">You</span>
              </button>

              <button
                type="button"
                aria-pressed={showPartner}
                onClick={togglePartner}
                title={showPartner ? `Hide ${partnerName}'s rota` : `Show ${partnerName}'s rota`}
                className={cn(
                  'group flex items-center gap-1.5 pr-2.5 pl-0.5 py-0.5 rounded-full border transition-all cursor-pointer max-w-[140px]',
                  showPartner
                    ? 'border-violet-400/65 bg-violet-500/14 text-violet-100'
                    : 'border-slate-800 bg-transparent text-slate-500 opacity-55 hover:opacity-85'
                )}
              >
                <span
                  className={cn(
                    'relative w-6 h-6 rounded-full overflow-hidden flex items-center justify-center shrink-0 ring-2 transition-colors',
                    showPartner ? 'ring-violet-400 bg-violet-950' : 'ring-slate-700 bg-slate-900'
                  )}
                >
                  {partnerAvatar ? (
                    <img
                      src={partnerAvatar.imagePath}
                      alt={partnerName || 'Partner'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-violet-200">{partnerInitial}</span>
                  )}
                </span>
                <span className="text-[11px] font-medium truncate">
                  {partnerName || 'Partner'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 min-w-0 truncate">
              {effectiveRotaFilter === 'shared' ? (
                <span className="inline-flex items-center gap-1.5 text-slate-300 truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400 -ml-1 shrink-0" />
                  <span className="hidden sm:inline">Shared view</span>
                  {mode === 'paint' && (
                    <span className="hidden md:inline text-sky-300">· Editing yours</span>
                  )}
                </span>
              ) : effectiveRotaFilter === 'partner' ? (
                <span className="text-violet-300 truncate">Read-only</span>
              ) : (
                <span className="hidden sm:inline text-slate-400">Yours only</span>
              )}
            </div>
          </div>
        );
      })()}

      {/* Main Content Area */}
      <AnimatePresence mode="wait" initial={false}>
        {mode === 'manage' ? (
          <motion.div
            key="calendar-manage-studio"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'flex-1 min-h-0 overflow-y-auto overscroll-contain',
              embedded
                ? 'p-4 sm:p-6 max-w-4xl w-full mx-auto pb-28 sm:pb-16'
                : 'p-4 sm:p-6 pb-24'
            )}
          >
            <ShiftManagerPanel
              settings={draftSettings}
              entries={draftEntries}
              onChangeSettings={setDraftSettings}
              onDeleteCustomShift={handleDeleteCustomShift}
            />
          </motion.div>
        ) : (
          <motion.div
            key="calendar-grid-surface"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex-1 flex flex-col min-h-0"
          >
            {/* Weekday Header Strip (Month View only; highlights current weekday!) */}
            {calendarView === 'month' && (
              <div
                className={cn(
                  'grid grid-cols-7 border-b bg-[#060a14] shrink-0 select-none transition-colors',
                  mode === 'paint' ? 'border-sky-400/45' : 'border-slate-800/85'
                )}
              >
                {WEEKDAYS_FULL.map((wd, idx) => {
                  const isCurrentWeekday = isViewingCurrentMonth && idx === todayDowMon0;
                  return (
                    <div
                      key={wd}
                      className={cn(
                        'py-2 text-center font-mono text-[11px] sm:text-xs font-semibold tracking-wider uppercase transition-colors',
                        isCurrentWeekday
                          ? 'text-violet-300'
                          : idx >= 5
                            ? 'text-slate-500'
                            : 'text-slate-400'
                      )}
                    >
                      <span className="sm:hidden">{WEEKDAYS_SHORT[idx]}</span>
                      <span className="hidden sm:inline">{wd}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Edge-to-Edge Spacious Hairline Month or Week Grid */}
            <div
              className={cn(
                'flex-1 min-h-0 bg-[#04070e] select-none',
                calendarView === 'week' ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'
              )}
              onPointerMove={handlePointerMoveGrid}
              onTouchStart={handleTouchStartGrid}
              onTouchEnd={handleTouchEndGrid}
            >
              <AnimatePresence mode="wait" initial={false}>
                {calendarView === 'week' ? (
                  <motion.div
                    key={`week-${weekStartKey}`}
                    initial={{ opacity: 0.25, x: monthDir * 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0.25, x: monthDir * -24 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      'grid grid-cols-1 md:grid-cols-7 gap-px bg-slate-800/55 w-full',
                      embedded
                        ? 'min-h-[calc(100dvh-165px)] sm:min-h-[calc(100dvh-115px)]'
                        : 'min-h-[430px] sm:min-h-[540px]'
                    )}
                  >
                    {weekCells.map((cell) => {
                      const ownShift = getShiftForDate(draftRota, cell.dateKey);
                      const ownDef = resolveShiftDef(draftSettings, ownShift);
                      const ownAccent = getShiftAccentStyles(ownDef.color);
                      const pShift = isPaired
                        ? getShiftForDate(effectivePartnerRota, cell.dateKey)
                        : 'unknown';
                      const pDef = resolveShiftDef(effectivePartnerRota.settings, pShift);
                      const pAccent = getShiftAccentStyles(pDef.color);

                      const shift = isPartnerOnlyView ? pShift : ownShift;
                      const def = isPartnerOnlyView ? pDef : ownDef;
                      const accent = isPartnerOnlyView ? pAccent : ownAccent;
                      const isToday = cell.dateKey === todayKey;
                      const isSelected = cell.dateKey === selectedDayKey && drawerOpen;
                      const av = computeDayAvailability({
                        dateKey: cell.dateKey,
                        rota: isPartnerOnlyView ? effectivePartnerRota : draftRota,
                      });
                      const crosses =
                        !def.isUnknown &&
                        shiftCrossesMidnight(def.start, def.end, shift, def.hasShiftBlock);
                      const dayTasks = tasksByDate.get(cell.dateKey) ?? [];
                      const hasIcon = Boolean(!def.isUnknown && def.icon && def.icon !== 'none');
                      const pHasIcon = Boolean(!pDef.isUnknown && pDef.icon && pDef.icon !== 'none');

                      return (
                        <div
                          key={cell.dateKey}
                          data-date-key={cell.dateKey}
                          onPointerDown={(e) => handlePointerDownCell(cell.dateKey, e)}
                          onClick={() => handleClickCell(cell.dateKey)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleClickCell(cell.dateKey);
                            }
                          }}
                          className={cn(
                            'relative flex flex-col p-3 md:p-2.5 gap-2.5 text-left transition-colors cursor-pointer focus:outline-none',
                            isToday
                              ? 'bg-indigo-950/35'
                              : isSelected
                                ? 'bg-sky-950/30'
                                : cell.isWeekend
                                  ? 'bg-[#050811] hover:bg-[#0c1324]'
                                  : 'bg-[#070b15] hover:bg-[#0f172b]'
                          )}
                        >
                          {isToday && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-sky-400"
                            />
                          )}

                          {/* Day Header */}
                          <div className="flex items-center justify-between md:flex-col md:items-start gap-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={cn(
                                  'inline-flex items-center justify-center font-mono tabular-nums text-xs sm:text-sm font-semibold leading-none',
                                  isToday
                                    ? 'w-7 h-7 rounded-full bg-sky-400 text-slate-950'
                                    : 'text-slate-100'
                                )}
                              >
                                {cell.dayNum}
                              </span>
                              <div className="flex items-baseline gap-1.5">
                                <span
                                  className={cn(
                                    'text-[11px] font-semibold',
                                    isToday ? 'text-violet-300' : 'text-slate-400'
                                  )}
                                >
                                  {cell.weekdayShort}
                                </span>
                                <span className="text-[10px] font-mono text-slate-500 md:hidden">
                                  {cell.monthShort}
                                </span>
                              </div>
                            </div>

                            <span className="text-[10px] font-mono tabular-nums text-slate-400">
                              {av.availableMinutes > 0
                                ? `${formatDurationHours(av.availableMinutes)} free`
                                : 'No free slot'}
                            </span>
                          </div>

                          {/* Shift Strip(s) */}
                          {effectiveRotaFilter === 'shared' ? (
                            <div className="space-y-1.5">
                              {/* You row */}
                              <div className="space-y-0.5">
                                <span className="block text-[10px] font-medium text-sky-300/90">
                                  You
                                </span>
                                {!ownDef.isUnknown ? (
                                  <div
                                    className={cn(
                                      'w-full rounded-md flex items-center gap-1.5 min-w-0 overflow-hidden',
                                      !ownDef.isUnknown && ownDef.icon && ownDef.icon !== 'none'
                                        ? 'pl-1 pr-2 py-1'
                                        : 'px-2 py-1'
                                    )}
                                    style={ownAccent.pillStyle}
                                  >
                                    {ownDef.icon && ownDef.icon !== 'none' && (
                                      <span
                                        className="w-4 h-4 rounded-[3px] flex items-center justify-center shrink-0"
                                        style={ownAccent.pillIconStyle}
                                      >
                                        <ShiftIcon iconId={ownDef.icon} className="w-3 h-3" strokeWidth={2.4} />
                                      </span>
                                    )}
                                    <span className="text-xs font-bold truncate">{ownDef.label}</span>
                                  </div>
                                ) : (
                                  <div className="text-[11px] font-mono text-slate-600 px-0.5">—</div>
                                )}
                              </div>

                              {/* Partner row */}
                              <div className="space-y-0.5">
                                <span className="block text-[10px] font-medium text-violet-300/90 truncate">
                                  {partnerName}
                                </span>
                                {!pDef.isUnknown ? (
                                  <div
                                    className={cn(
                                      'w-full rounded-md flex items-center gap-1.5 min-w-0 overflow-hidden ring-1 ring-violet-400/35',
                                      pHasIcon ? 'pl-1 pr-2 py-1' : 'px-2 py-1'
                                    )}
                                    style={pAccent.pillStyle}
                                  >
                                    {pHasIcon && (
                                      <span
                                        className="w-4 h-4 rounded-[3px] flex items-center justify-center shrink-0"
                                        style={pAccent.pillIconStyle}
                                      >
                                        <ShiftIcon iconId={pDef.icon} className="w-3 h-3" strokeWidth={2.4} />
                                      </span>
                                    )}
                                    <span className="text-xs font-bold truncate">{pDef.label}</span>
                                  </div>
                                ) : (
                                  <div className="text-[11px] font-mono text-slate-600 px-0.5">—</div>
                                )}
                              </div>
                            </div>
                          ) : !def.isUnknown ? (
                            <div className="space-y-1">
                              <div
                                className={cn(
                                  'w-full rounded-md flex items-center gap-1.5 min-w-0 overflow-hidden',
                                  hasIcon ? 'pl-1 pr-2 py-1' : 'px-2 py-1',
                                  isPartnerOnlyView && 'ring-1 ring-violet-400/35'
                                )}
                                style={accent.pillStyle}
                              >
                                {hasIcon && (
                                  <span
                                    className="w-4 h-4 rounded-[3px] flex items-center justify-center shrink-0"
                                    style={accent.pillIconStyle}
                                  >
                                    <ShiftIcon iconId={def.icon} className="w-3 h-3" strokeWidth={2.4} />
                                  </span>
                                )}
                                <span className="text-xs font-bold truncate">{def.label}</span>
                              </div>
                              {def.hasShiftBlock && (
                                <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums text-slate-400 px-0.5">
                                  <span>
                                    {def.start}–{def.end}
                                  </span>
                                  {crosses && (
                                    <span className="text-violet-300 font-semibold">+1d</span>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] font-mono text-slate-500 px-0.5">
                              Unassigned
                            </div>
                          )}

                          {/* Quests List */}
                          <div className="space-y-1 flex-1">
                            {dayTasks.length === 0 ? (
                              <p className="text-[11px] text-slate-600 hidden md:block">No quests</p>
                            ) : (
                              dayTasks.slice(0, 6).map((t) => {
                                const isHabit = Boolean(t.habitId);
                                const isSide = t.questType === 'side';
                                return (
                                  <div
                                    key={t.id}
                                    className={cn(
                                      'rounded-md px-2 py-1 text-[11px] font-medium leading-snug border',
                                      t.completed
                                        ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-200/75 line-through'
                                        : isHabit
                                          ? 'border-emerald-400/25 bg-emerald-500/14 text-emerald-100'
                                          : isSide
                                            ? 'border-violet-400/25 bg-violet-500/18 text-violet-100'
                                            : 'border-sky-400/25 bg-sky-500/18 text-sky-100'
                                    )}
                                  >
                                    <span className="line-clamp-2">{t.title}</span>
                                  </div>
                                );
                              })
                            )}
                            {dayTasks.length > 6 && (
                              <span className="block text-[10px] font-mono text-slate-400 px-1">
                                +{dayTasks.length - 6} more
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </motion.div>
                ) : (
                <motion.div
                  key={currentMonthKey}
                  initial={{ opacity: 0.25, x: monthDir * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0.25, x: monthDir * -24 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    'grid grid-cols-7 gap-px bg-slate-800/55 h-full w-full',
                    embedded
                      ? 'min-h-[calc(100dvh-225px)] sm:min-h-[calc(100dvh-135px)]'
                      : 'min-h-[430px] sm:min-h-[540px]'
                  )}
                  style={{
                    gridTemplateRows: `repeat(${weekRowCount}, minmax(0, 1fr))`,
                  }}
                >
                  {monthCells.map((cell) => {
                    const ownShift = getShiftForDate(draftRota, cell.dateKey);
                    const ownDef = resolveShiftDef(draftSettings, ownShift);
                    const ownAccent = getShiftAccentStyles(ownDef.color);
                    const pShift = isPaired
                      ? getShiftForDate(effectivePartnerRota, cell.dateKey)
                      : 'unknown';
                    const pDef = resolveShiftDef(effectivePartnerRota.settings, pShift);
                    const pAccent = getShiftAccentStyles(pDef.color);

                    const shift = isPartnerOnlyView ? pShift : ownShift;
                    const def = isPartnerOnlyView ? pDef : ownDef;
                    const accent = isPartnerOnlyView ? pAccent : ownAccent;
                    const isToday = cell.dateKey === todayKey;
                    const isSelected = cell.dateKey === selectedDayKey && drawerOpen;
                    const crosses =
                      !def.isUnknown &&
                      shiftCrossesMidnight(def.start, def.end, shift, def.hasShiftBlock);
                    const dayTasks = tasksByDate.get(cell.dateKey) ?? [];
                    const pendingCount = dayTasks.filter((t) => !t.completed).length;
                    const isFirstOfMonth = cell.dayNum === 1;
                    const hasIcon = Boolean(!def.isUnknown && def.icon && def.icon !== 'none');

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        data-date-key={cell.dateKey}
                        onPointerDown={(e) => handlePointerDownCell(cell.dateKey, e)}
                        onClick={() => handleClickCell(cell.dateKey)}
                        className={cn(
                          'relative flex flex-col justify-start p-1 sm:p-1.5 lg:p-2 text-left transition-colors cursor-pointer overflow-hidden group focus:outline-none',
                          isToday
                            ? 'bg-indigo-950/35 hover:bg-indigo-950/45'
                            : isSelected
                              ? 'bg-sky-950/35 hover:bg-sky-950/45'
                              : cell.isWeekend
                                ? 'bg-[#050811] hover:bg-[#0c1324]'
                                : 'bg-[#070b15] hover:bg-[#0f172b]',
                          !cell.inMonth && 'opacity-55'
                        )}
                      >
                        {/* Active Selection / Today hairline indicator */}
                        {isSelected && !isToday && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-sky-400/65"
                          />
                        )}
                        {isToday && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-sky-400"
                          />
                        )}

                        {/* Day Number Header */}
                        <div className="w-full flex items-center justify-center sm:justify-between gap-1 mb-1 sm:mb-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center justify-center font-mono tabular-nums leading-none',
                              isToday
                                ? 'w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-sky-400 text-slate-950 font-semibold text-xs sm:text-sm'
                                : isFirstOfMonth
                                  ? 'text-[11px] sm:text-xs font-semibold text-slate-100 whitespace-nowrap py-0.5'
                                  : cell.inMonth
                                    ? 'text-xs sm:text-sm font-medium text-slate-300 group-hover:text-white py-0.5'
                                    : 'text-xs sm:text-sm font-normal text-slate-400 py-0.5'
                            )}
                          >
                            {isToday
                              ? cell.dayNum
                              : isFirstOfMonth && !cell.inMonth
                                ? `${cell.monthShort} ${cell.dayNum}`
                                : cell.dayNum}
                          </span>

                          {crosses && effectiveRotaFilter !== 'shared' && (
                            <span className="hidden md:inline text-[9px] font-mono font-semibold text-violet-200/90 bg-violet-500/20 px-1 rounded leading-tight">
                              +1d
                            </span>
                          )}
                        </div>

                        {/* Shift Strip(s) — crisp color-coded identity dots in Shared view */}
                        {effectiveRotaFilter === 'shared' ? (
                          <div className="w-full flex flex-col gap-0.5 sm:gap-1 min-w-0">
                            {!ownDef.isUnknown && (
                              <div
                                className="w-full rounded-full flex items-center gap-1 px-1.5 py-[1.5px] sm:py-0.5 min-w-0 overflow-hidden"
                                style={ownAccent.pillStyle}
                                title={`You: ${ownDef.label}`}
                              >
                                <span
                                  className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-sky-400 ring-1 ring-black/40 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="text-[9px] sm:text-[10px] lg:text-[11px] font-semibold leading-tight truncate">
                                  {ownDef.shortLabel}
                                </span>
                              </div>
                            )}
                            {!pDef.isUnknown && (
                              <div
                                className="w-full rounded-full flex items-center gap-1 px-1.5 py-[1.5px] sm:py-0.5 min-w-0 overflow-hidden ring-1 ring-inset ring-violet-300/45"
                                style={pAccent.pillStyle}
                                title={`${partnerName || 'Partner'}: ${pDef.label}`}
                              >
                                <span
                                  className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-violet-400 ring-1 ring-black/40 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="text-[9px] sm:text-[10px] lg:text-[11px] font-semibold leading-tight truncate">
                                  {pDef.shortLabel}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            {!def.isUnknown && (
                              <div
                                className={cn(
                                  'w-full rounded-[5px] sm:rounded-md flex items-center gap-1 min-w-0 overflow-hidden',
                                  hasIcon ? 'pl-0.5 pr-1 py-0.5 sm:pl-1 sm:pr-1.5' : 'px-1.5 py-0.5',
                                  'transition-transform group-hover:brightness-105',
                                  isPartnerOnlyView && 'ring-1 ring-inset ring-violet-300/40'
                                )}
                                style={accent.pillStyle}
                              >
                                {hasIcon && (
                                  <span
                                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] flex items-center justify-center shrink-0"
                                    style={accent.pillIconStyle}
                                  >
                                    <ShiftIcon iconId={def.icon} className="w-2.5 h-2.5 sm:w-3 sm:h-3" strokeWidth={2.5} />
                                  </span>
                                )}
                                <span className="text-[10px] sm:text-[11px] lg:text-xs font-bold leading-tight truncate">
                                  {def.shortLabel}
                                </span>
                              </div>
                            )}

                            {/* Desktop subtle shift hours */}
                            {!def.isUnknown && def.hasShiftBlock && (
                              <span className="hidden lg:block text-[10px] font-mono tabular-nums text-slate-400/90 mt-1 px-0.5 truncate">
                                {def.start}–{def.end}
                              </span>
                            )}
                          </>
                        )}

                        {/* Quest Bars (Desktop/Tablet) / Compact Indicator (Mobile) */}
                        {dayTasks.length > 0 && (
                          <>
                            {/* Tablet & Desktop mini quest strips */}
                            <div className="hidden sm:flex flex-col gap-0.5 mt-1 w-full min-w-0">
                              {dayTasks.slice(0, 2).map((t) => {
                                const isHabit = Boolean(t.habitId);
                                const isSide = t.questType === 'side';
                                return (
                                  <div
                                    key={t.id}
                                    className={cn(
                                      'w-full rounded-[4px] px-1.5 py-[2px] text-[10px] font-medium truncate leading-tight',
                                      t.completed
                                        ? 'bg-emerald-500/20 text-emerald-200/80 line-through'
                                        : isHabit
                                          ? 'bg-emerald-500/24 text-emerald-100'
                                          : isSide
                                            ? 'bg-violet-500/28 text-violet-100'
                                            : 'bg-sky-500/25 text-sky-100'
                                    )}
                                  >
                                    {t.title}
                                  </div>
                                );
                              })}
                              {dayTasks.length > 2 && (
                                <span className="text-[9px] font-mono text-slate-400 px-1 leading-none">
                                  +{dayTasks.length - 2} more
                                </span>
                              )}
                            </div>

                            {/* Compact Mobile quest badge */}
                            <div className="sm:hidden mt-1 w-full flex items-center justify-center">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-0.5 rounded-[4px] px-1.5 py-[1px] text-[9px] font-mono font-semibold leading-tight',
                                  pendingCount > 0
                                    ? 'bg-sky-500/25 text-sky-200'
                                    : 'bg-emerald-500/20 text-emerald-300'
                                )}
                              >
                                {pendingCount > 0 ? `${pendingCount}q` : '✓'}
                              </span>
                            </div>
                          </>
                        )}
                      </button>
                    );
                  })}
                </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Subtle Month Summary & Totals Strip tucked BELOW the calendar */}
            <div
              className={cn(
                'px-3 sm:px-5 pt-2.5 border-t border-slate-800/75 bg-[#050914]/95 flex flex-wrap items-center gap-2 shrink-0 text-[11px] font-mono tabular-nums',
                embedded
                  ? 'pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:pb-2.5 pr-20 md:pr-24'
                  : 'pb-2.5'
              )}
            >
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 text-sky-100 shrink-0">
                <span className="font-bold">{formatDurationHours(monthSummary.totalShiftMinutes)}</span>
                <span className="text-sky-300/80">worked</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-100 shrink-0">
                <span className="font-bold">{monthSummary.offDays}</span>
                <span className="text-emerald-300/80">off</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/10 px-2.5 py-0.5 text-violet-100 shrink-0">
                <span className="font-bold">{formatDurationHours(monthSummary.totalFreeMinutes)}</span>
                <span className="text-violet-300/80">free</span>
              </span>
              <span className="h-4 w-px bg-slate-800 shrink-0 mx-0.5" aria-hidden="true" />
              {summaryAllShifts.map((s) => {
                const count = monthSummary.counts.get(s.id) ?? 0;
                if (count === 0) return null;
                const sAccent = getShiftAccentStyles(s.color);
                return (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 shrink-0"
                    style={sAccent.badgeStyle}
                  >
                    {s.icon && s.icon !== 'none' ? (
                      <ShiftIcon iconId={s.icon} className="w-3 h-3 shrink-0" />
                    ) : (
                      <span className="w-2 h-2 rounded-full shrink-0" style={sAccent.dotStyle} />
                    )}
                    <span className="font-bold text-slate-100">{count}</span>
                    <span className="opacity-85">{s.shortLabel}</span>
                  </span>
                );
              })}
              {monthSummary.blank > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-2 py-0.5 text-slate-400 shrink-0">
                  <span className="font-semibold text-slate-200">{monthSummary.blank}</span>
                  <span>Unset</span>
                </span>
              )}
              {mode === 'view' && (
                <span className="ml-auto hidden xl:inline text-[10px] text-slate-500 whitespace-nowrap pl-3">
                  Tap once to inspect · Again for quests · Swipe to move
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {errorMsg && (
        <div className="mx-3 sm:mx-5 my-2 rounded-xl border border-rose-500/40 bg-rose-950/55 px-3.5 py-2 text-xs text-rose-200 shrink-0">
          {errorMsg}
        </div>
      )}

      {/* Floating Glass Save / Discard Bar — appears when unsaved changes exist outside Paint mode */}
      <AnimatePresence>
        {mode !== 'paint' && (hasUnsavedChanges || savedToast || !embedded) && (
          <motion.div
            key="calendar-action-bar"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={snappySpring}
            className={cn(
              'shrink-0 px-3 sm:px-5 py-2.5 border-t border-slate-800/85 bg-[#070d1c]/95 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2 z-30',
              embedded && hasUnsavedChanges && 'sticky bottom-0 shadow-[0_-10px_30px_-10px_rgba(0,0,0,0.85)]'
            )}
          >
            <span className="text-[11px] font-mono text-slate-300">
              {savedToast && !hasUnsavedChanges
                ? 'Calendar saved'
                : hasUnsavedChanges
                  ? `${dirtyMonthKeys.length} month(s)${settingsChanged ? ' + shifts' : ''} unsaved`
                  : 'All changes saved'}
            </span>
            <div className="flex items-center gap-2 ml-auto">
              {hasUnsavedChanges && (
                <TactileButton
                  onClick={handleDiscard}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-700 bg-slate-900/90 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Discard</span>
                </TactileButton>
              )}
              {!embedded && (
                <TactileButton
                  onClick={onClose}
                  className="h-9 px-3 rounded-xl text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  Close
                </TactileButton>
              )}
              {hasUnsavedChanges && (
                <TactileButton
                  lift
                  disabled={isSaving}
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl system-btn-primary text-xs font-semibold disabled:opacity-45 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                </TactileButton>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Round Paint Button & Smooth Sliding Shift Dock (hidden in read-only Partner filter) */}
      {mode !== 'manage' && !isPartnerOnlyView && (
        <div
          className={cn(
            'z-40 flex flex-col items-end gap-2 pointer-events-none transition-opacity duration-150',
            embedded
              ? 'fixed right-3.5 md:right-6 bottom-[calc(4.35rem+env(safe-area-inset-bottom,0px))] md:bottom-6'
              : 'absolute right-3.5 sm:right-5 bottom-16',
            drawerOpen && 'opacity-0 pointer-events-none'
          )}
        >
          {/* Optional contextual Auto Post-call chip when 24h Call brush is active */}
          <AnimatePresence>
            {mode === 'paint' && brush === 'call_24h' && (
              <motion.div
                key="auto-post-call-chip"
                initial={{ opacity: 0, y: 8, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.94 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto rounded-full border border-amber-400/35 bg-[#081122]/94 backdrop-blur-xl px-3 py-1.5 shadow-[0_10px_28px_-8px_rgba(0,0,0,0.85)]"
              >
                <AnimatedToggleSwitch
                  checked={autoPostCall}
                  onChange={toggleAutoPostCall}
                  label="Auto Post-call"
                  accent="amber"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            {mode === 'paint' ? (
              <motion.div
                key="paint-floating-dock"
                role="toolbar"
                aria-label="Shift paint brush dock"
                initial={{ opacity: 0, x: 24, scale: 0.88 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.88 }}
                transition={snappySpring}
                style={{ transformOrigin: 'right center' }}
                className={cn(
                  'pointer-events-auto flex items-center gap-1.5 pl-2 pr-1.5 py-1.5 rounded-full',
                  'max-w-[calc(100vw-1.75rem)] md:max-w-[min(88vw,740px)]',
                  'border border-sky-400/35 bg-[#070f20]/94 backdrop-blur-xl',
                  'shadow-[0_14px_40px_-8px_rgba(0,0,0,0.92),0_0_24px_-8px_rgba(56,189,248,0.35)]'
                )}
              >
                {/* Scrollable Shift Picker Strip */}
                <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto ios-scroll-strip pr-1">
                  {allShifts.map((s) => {
                    const active = brush === s.id;
                    const sAccent = getShiftAccentStyles(s.color, { strong: active });
                    return (
                      <motion.button
                        key={s.id}
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        transition={snappySpring}
                        onClick={() => setBrush(s.id)}
                        aria-pressed={active}
                        className={cn(
                          'h-9 pl-1.5 pr-2.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0',
                          active
                            ? 'ring-2 ring-white/85 border-transparent'
                            : 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                        )}
                        style={active ? sAccent.pillStyle : undefined}
                      >
                        {s.icon && s.icon !== 'none' ? (
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                            style={active ? sAccent.pillIconStyle : sAccent.badgeStyle}
                          >
                            <ShiftIcon iconId={s.icon} className="w-3 h-3" />
                          </span>
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full ml-1 shrink-0"
                            style={sAccent.dotStyle}
                          />
                        )}
                        <span>{s.shortLabel}</span>
                      </motion.button>
                    );
                  })}
                </div>

                <span className="h-6 w-px bg-slate-700/80 shrink-0" aria-hidden="true" />

                {/* Clear changes from this painting session only */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={snappySpring}
                  disabled={!hasPaintSessionChanges}
                  onClick={handleClearPaintSession}
                  aria-label="Clear changes from this paint session"
                  title="Clear this session's changes (keeps approved rotas)"
                  className="h-9 px-2.5 rounded-full flex items-center gap-1 shrink-0 border border-slate-700/80 bg-slate-900/85 text-[11px] font-semibold text-slate-200 hover:border-rose-400/50 hover:text-rose-200 hover:bg-rose-500/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </motion.button>

                {/* Undo last tap */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={snappySpring}
                  disabled={history.length === 0}
                  onClick={handleUndo}
                  aria-label="Undo last change"
                  title="Undo"
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border border-slate-700/80 bg-slate-900/85 text-slate-200 hover:border-sky-400/50 hover:text-sky-100 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
                >
                  <Undo2 className="w-4 h-4" />
                </motion.button>

                {/* Save & Stop Painting (Tick) */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={snappySpring}
                  disabled={isSaving}
                  onClick={() => void handleFinishPaint()}
                  aria-label={hasUnsavedChanges ? 'Save rotas and finish painting' : 'Finish painting'}
                  title={hasUnsavedChanges ? 'Save rotas & stop painting' : 'Done painting'}
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-sky-400 text-slate-950 hover:bg-sky-300 disabled:opacity-60 cursor-pointer transition-colors"
                >
                  {isSaving ? (
                    <span className="w-4 h-4 rounded-full border-2 border-slate-950/35 border-t-slate-950 animate-spin" />
                  ) : (
                    <Check className="w-5 h-5" strokeWidth={2.75} />
                  )}
                </motion.button>
              </motion.div>
            ) : (
              <motion.button
                key="paint-fab-trigger"
                type="button"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.9 }}
                transition={snappySpring}
                onClick={() => {
                  setDrawerOpen(false);
                  setPaintSessionSnapshot({ ...draftEntries });
                  setMode('paint');
                }}
                aria-label="Paint shifts onto calendar"
                title="Paint shifts (tap dates)"
                className={cn(
                  'pointer-events-auto relative w-12 h-12 rounded-full flex items-center justify-center cursor-pointer',
                  'border border-sky-400/45 bg-[#0a1326]/92 backdrop-blur-xl text-sky-200 hover:text-white hover:border-sky-300/75',
                  'shadow-[0_10px_28px_-6px_rgba(2,6,23,0.92),0_0_18px_-6px_rgba(56,189,248,0.5)] transition-colors'
                )}
              >
                <Paintbrush className="w-5 h-5" />
                {hasUnsavedChanges && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-sky-400 ring-2 ring-[#0a1326]"
                    aria-hidden="true"
                  />
                )}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Day Detail Drawer (View mode) */}
      <CalendarDayDrawer
        open={drawerOpen && open}
        dateKey={selectedDayKey}
        todayKey={todayKey}
        availability={selectedDayInfo}
        settings={draftSettings}
        tasks={tasks}
        partnerName={partnerName}
        partnerAvailability={selectedPartnerDayInfo}
        partnerSettings={isPaired ? effectivePartnerRota.settings : null}
        readOnlyPartnerView={isPartnerOnlyView}
        sharedDayQuests={sharedQuestsByDate.get(selectedDayKey) ?? []}
        currentUid={currentUid}
        onClose={() => setDrawerOpen(false)}
        onQuickAssignShift={handleQuickAssignShift}
        onOpenDayQuests={
          onOpenDayQuests
            ? (dk) => {
                setDrawerOpen(false);
                onOpenDayQuests(dk);
                if (!embedded) onClose();
              }
            : undefined
        }
      />
    </div>
  );

  if (embedded) return open ? panelContent : null;

  return (
    <AnimatedModalShell
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-6xl"
      zIndexClass="z-[55]"
      ariaLabel="Shift Calendar"
    >
      {panelContent}
    </AnimatedModalShell>
  );
};
