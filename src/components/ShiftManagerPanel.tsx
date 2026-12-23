import React, { useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  SHIFT_ICON_NONE,
  SHIFT_ICON_OPTIONS,
  ShiftIcon,
} from '../lib/shiftIcons';
import {
  BUILT_IN_SHIFT_COLORS,
  BuiltInShiftType,
  CustomShiftDef,
  getShiftAccentStyles,
  HEX_COLOR_REGEX,
  MAX_CUSTOM_SHIFTS,
  normalizeHexColor,
  PAINTED_SHIFT_ORDER,
  resolveShiftDef,
  RotaSettings,
  sanitizeShiftId,
  SHIFT_COLOR_SWATCHES,
  SHIFT_META,
  shiftCrossesMidnight,
} from '../lib/shiftRotaEngine';
import {
  AnimatedDisclosure,
  AnimatedToggleSwitch,
  IconActionButton,
  TactileButton,
} from './MotionPrimitives';
import { snappySpring } from '../lib/motionPresets';
import { cn } from '../lib/cn';

interface ShiftManagerPanelProps {
  settings: RotaSettings;
  entries: Record<string, string>;
  onChangeSettings: (updater: (prev: RotaSettings) => RotaSettings) => void;
  onDeleteCustomShift: (shiftId: string) => void;
}

interface CustomDraft {
  editingId: string | null;
  label: string;
  shortLabel: string;
  color: string;
  icon: string;
  start: string;
  end: string;
  maxStudyMinutes: number;
  hasShiftBlock: boolean;
  triggersRecoveryAfter: boolean;
  lightReviewOnly: boolean;
  isConfirmedOff: boolean;
}

const DEFAULT_CUSTOM_DRAFT: CustomDraft = {
  editingId: null,
  label: '',
  shortLabel: '',
  color: '#22d3ee',
  icon: SHIFT_ICON_NONE,
  start: '08:00',
  end: '14:00',
  maxStudyMinutes: 120,
  hasShiftBlock: true,
  triggersRecoveryAfter: false,
  lightReviewOnly: false,
  isConfirmedOff: false,
};

const ColorPickerRow: React.FC<{
  value: string;
  onChange: (hex: string) => void;
  idPrefix: string;
}> = ({ value, onChange, idPrefix }) => {
  const normalized = normalizeHexColor(value, '#38bdf8');
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {SHIFT_COLOR_SWATCHES.map((swatch) => {
          const active = normalized === swatch.hex.toLowerCase();
          return (
            <motion.button
              key={`${idPrefix}-${swatch.id}`}
              type="button"
              whileHover={{ scale: 1.15 }}
              whileTap={{ scale: 0.9 }}
              transition={snappySpring}
              onClick={() => onChange(swatch.hex)}
              aria-label={`Select color ${swatch.name}`}
              title={swatch.name}
              className={cn(
                'w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-shadow',
                active ? 'border-white ring-2 ring-sky-400/70' : 'border-white/15'
              )}
              style={{ backgroundColor: swatch.hex }}
            >
              {active && <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />}
            </motion.button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label="Custom shift color picker"
          value={HEX_COLOR_REGEX.test(normalized) ? normalized : '#38bdf8'}
          onChange={(e) => onChange(e.target.value)}
          className="w-9 h-8 rounded border border-slate-700 bg-slate-950 p-0.5 cursor-pointer"
        />
        <input
          type="text"
          aria-label="Custom shift hex color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#38bdf8"
          maxLength={7}
          className="w-24 min-h-[32px] rounded-lg border border-slate-700 bg-slate-950 px-2 font-mono text-xs text-slate-100 uppercase"
        />
        <span className="text-[11px] text-slate-400">Pick swatch or hex</span>
      </div>
    </div>
  );
};

const IconPickerRow: React.FC<{
  value?: string;
  color: string;
  onChange: (iconId: string) => void;
  idPrefix: string;
}> = ({ value, color, onChange, idPrefix }) => {
  const current = value || SHIFT_ICON_NONE;
  const accent = getShiftAccentStyles(color, { strong: true });
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">Icon (optional)</span>
        {current !== SHIFT_ICON_NONE && (
          <button
            type="button"
            onClick={() => onChange(SHIFT_ICON_NONE)}
            className="text-[10px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            Clear icon
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          transition={snappySpring}
          onClick={() => onChange(SHIFT_ICON_NONE)}
          title="No icon"
          aria-label="No shift icon"
          className={cn(
            'h-8 px-2.5 rounded-lg border text-[11px] font-mono cursor-pointer transition-all',
            current === SHIFT_ICON_NONE
              ? 'border-sky-400/70 bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/50'
              : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-600'
          )}
        >
          None
        </motion.button>
        {SHIFT_ICON_OPTIONS.map((opt) => {
          const IconComp = opt.icon;
          const active = current === opt.id;
          return (
            <motion.button
              key={`${idPrefix}-icon-${opt.id}`}
              type="button"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              transition={snappySpring}
              onClick={() => onChange(opt.id)}
              title={opt.label}
              aria-label={`Select ${opt.label} icon`}
              className={cn(
                'w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-all',
                active
                  ? 'ring-2 ring-sky-400/70'
                  : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
              )}
              style={active ? accent.badgeStyle : undefined}
            >
              <IconComp className="w-4 h-4" strokeWidth={2.1} />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

export const ShiftManagerPanel: React.FC<ShiftManagerPanelProps> = ({
  settings,
  entries,
  onChangeSettings,
  onDeleteCustomShift,
}) => {
  const [expandedBuiltIn, setExpandedBuiltIn] = useState<BuiltInShiftType | null>('day');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customDraft, setCustomDraft] = useState<CustomDraft>(DEFAULT_CUSTOM_DRAFT);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customListRef] = useAutoAnimate<HTMLDivElement>({ duration: 190 });

  const customShifts = Object.values(settings.customShifts ?? {}).sort((a, b) =>
    a.label.localeCompare(b.label)
  );
  const canAddMore = customShifts.length < MAX_CUSTOM_SHIFTS;

  const updateBuiltInTemplate = (
    type: BuiltInShiftType,
    patch: Partial<{ start: string; end: string; maxStudyMinutes: number }>
  ) => {
    onChangeSettings((prev) => ({
      ...prev,
      templates: {
        ...prev.templates,
        [type]: { ...prev.templates[type], ...patch },
      },
    }));
  };

  const updateBuiltInOverride = (
    type: BuiltInShiftType,
    patch: Partial<{
      label: string;
      shortLabel: string;
      color: string;
      icon: string;
      hasShiftBlock: boolean;
      triggersRecoveryAfter: boolean;
      lightReviewOnly: boolean;
      isConfirmedOff: boolean;
    }>
  ) => {
    onChangeSettings((prev) => ({
      ...prev,
      shiftOverrides: {
        ...(prev.shiftOverrides ?? {}),
        [type]: {
          ...(prev.shiftOverrides?.[type] ?? {}),
          ...patch,
        },
      },
    }));
  };

  const resetBuiltIn = (type: BuiltInShiftType) => {
    onChangeSettings((prev) => {
      const nextOverrides = { ...(prev.shiftOverrides ?? {}) };
      delete nextOverrides[type];
      const defaultTimes: Record<BuiltInShiftType, { start: string; end: string; maxStudyMinutes: number }> = {
        day: { start: '07:00', end: '17:00', maxStudyMinutes: 120 },
        evening: { start: '14:00', end: '22:00', maxStudyMinutes: 90 },
        night: { start: '21:00', end: '07:00', maxStudyMinutes: 60 },
        call_24h: { start: '07:00', end: '07:00', maxStudyMinutes: 0 },
        post_call: { start: '07:00', end: '10:00', maxStudyMinutes: 35 },
        off: { start: '00:00', end: '00:00', maxStudyMinutes: 300 },
        leave: { start: '00:00', end: '00:00', maxStudyMinutes: 240 },
      };
      return {
        ...prev,
        templates: { ...prev.templates, [type]: defaultTimes[type] },
        shiftOverrides: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
      };
    });
  };

  const handleOpenNewCustom = () => {
    setCustomDraft(DEFAULT_CUSTOM_DRAFT);
    setCustomError(null);
    setShowCustomForm(true);
  };

  const handleEditCustom = (def: CustomShiftDef) => {
    setCustomDraft({
      editingId: def.id,
      label: def.label,
      shortLabel: def.shortLabel,
      color: def.color,
      icon: def.icon || SHIFT_ICON_NONE,
      start: def.start,
      end: def.end,
      maxStudyMinutes: def.maxStudyMinutes,
      hasShiftBlock: def.hasShiftBlock,
      triggersRecoveryAfter: def.triggersRecoveryAfter,
      lightReviewOnly: def.lightReviewOnly,
      isConfirmedOff: Boolean(def.isConfirmedOff),
    });
    setCustomError(null);
    setShowCustomForm(true);
  };

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = customDraft.label.trim().slice(0, 32);
    if (!cleanLabel) {
      setCustomError('Enter a name for this shift.');
      return;
    }
    const cleanShort = (customDraft.shortLabel.trim() || cleanLabel.slice(0, 8)).slice(0, 12);
    const cleanColor = normalizeHexColor(customDraft.color, '#22d3ee');
    const existingIds = Object.keys(settings.customShifts ?? {});
    const id = customDraft.editingId ?? sanitizeShiftId(cleanLabel, existingIds);

    const newDef: CustomShiftDef = {
      id,
      label: cleanLabel,
      shortLabel: cleanShort,
      color: cleanColor,
      ...(customDraft.icon && customDraft.icon !== SHIFT_ICON_NONE ? { icon: customDraft.icon } : {}),
      start: customDraft.start,
      end: customDraft.end,
      maxStudyMinutes: Math.max(0, Math.min(720, Math.round(customDraft.maxStudyMinutes))),
      hasShiftBlock: customDraft.isConfirmedOff ? false : customDraft.hasShiftBlock,
      triggersRecoveryAfter: customDraft.isConfirmedOff ? false : customDraft.triggersRecoveryAfter,
      lightReviewOnly: customDraft.isConfirmedOff ? false : customDraft.lightReviewOnly,
      isConfirmedOff: customDraft.isConfirmedOff,
    };

    onChangeSettings((prev) => ({
      ...prev,
      customShifts: {
        ...(prev.customShifts ?? {}),
        [id]: newDef,
      },
    }));
    setShowCustomForm(false);
    setCustomDraft(DEFAULT_CUSTOM_DRAFT);
    setCustomError(null);
  };

  const countDatesUsingShift = (shiftId: string) =>
    Object.values(entries).filter((v) => v === shiftId).length;

  return (
    <div className="space-y-6">
      {/* Protected Sleep & Recovery */}
      <section className="rounded-2xl border border-slate-800/90 bg-slate-950/60 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-300">
          <Moon className="w-4 h-4" />
          <span>Protected Sleep &amp; Recovery</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <label className="space-y-1.5">
            <span className="text-[11px] text-slate-400">Sleep start</span>
            <input
              type="time"
              value={settings.sleepStart}
              onChange={(e) => onChangeSettings((s) => ({ ...s, sleepStart: e.target.value }))}
              className="w-full min-h-[40px] rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] text-slate-400">Sleep end</span>
            <input
              type="time"
              value={settings.sleepEnd}
              onChange={(e) => onChangeSettings((s) => ({ ...s, sleepEnd: e.target.value }))}
              className="w-full min-h-[40px] rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] text-slate-400">Commute (m)</span>
            <input
              type="number"
              min={0}
              max={180}
              value={settings.commuteBufferMinutes}
              onChange={(e) =>
                onChangeSettings((s) => ({
                  ...s,
                  commuteBufferMinutes: Math.max(0, Math.min(180, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[40px] rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] text-slate-400">Post-call rec. (h)</span>
            <input
              type="number"
              min={0}
              max={16}
              step="0.5"
              value={settings.postCallRecoveryHours}
              onChange={(e) =>
                onChangeSettings((s) => ({
                  ...s,
                  postCallRecoveryHours: Math.max(0, Math.min(16, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[40px] rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] text-slate-400">Blank cap (m)</span>
            <input
              type="number"
              min={0}
              max={360}
              value={settings.unknownDayMaxMinutes}
              onChange={(e) =>
                onChangeSettings((s) => ({
                  ...s,
                  unknownDayMaxMinutes: Math.max(0, Math.min(360, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[40px] rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] text-slate-400">Light review (m)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={settings.lightReviewMaxMinutes}
              onChange={(e) =>
                onChangeSettings((s) => ({
                  ...s,
                  lightReviewMaxMinutes: Math.max(0, Math.min(120, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[40px] rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-slate-100 font-mono"
            />
          </label>
        </div>
      </section>

      {/* Custom Shift Types */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <span>Custom Shift Types</span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {customShifts.length} / {MAX_CUSTOM_SHIFTS}
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Create your own shifts like Half Day, Clinic, Research, or Exam Day.
            </p>
          </div>
          <TactileButton
            disabled={!canAddMore}
            onClick={handleOpenNewCustom}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl system-btn-primary text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Custom Shift</span>
          </TactileButton>
        </div>

        <AnimatePresence initial={false}>
          {showCustomForm && (
            <motion.form
              key="custom-shift-form"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onSubmit={handleSubmitCustom}
            >
              <div className="rounded-2xl border border-sky-400/35 bg-[#091224]/90 p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-200">
                    {customDraft.editingId ? 'Edit Custom Shift' : 'New Custom Shift'}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-md text-[11px] font-semibold"
                    style={getShiftAccentStyles(customDraft.color, { strong: true }).pillStyle}
                  >
                    {customDraft.icon && customDraft.icon !== SHIFT_ICON_NONE && (
                      <span
                        className="w-4 h-4 rounded-sm flex items-center justify-center shrink-0"
                        style={getShiftAccentStyles(customDraft.color).pillIconStyle}
                      >
                        <ShiftIcon iconId={customDraft.icon} className="w-3 h-3" />
                      </span>
                    )}
                    <span className={customDraft.icon === SHIFT_ICON_NONE ? 'pl-1.5' : ''}>
                      {customDraft.label.trim() || 'Preview'}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">Shift name</span>
                    <input
                      type="text"
                      value={customDraft.label}
                      maxLength={32}
                      onChange={(e) => setCustomDraft((d) => ({ ...d, label: e.target.value }))}
                      placeholder="e.g., Half Day Clinic"
                      className="w-full min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">Short calendar label</span>
                    <input
                      type="text"
                      value={customDraft.shortLabel}
                      maxLength={12}
                      onChange={(e) => setCustomDraft((d) => ({ ...d, shortLabel: e.target.value }))}
                      placeholder="e.g., Clinic"
                      className="w-full min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-slate-100"
                    />
                  </label>
                </div>

                <ColorPickerRow
                  value={customDraft.color}
                  onChange={(color) => setCustomDraft((d) => ({ ...d, color }))}
                  idPrefix="custom-shift"
                />

                <IconPickerRow
                  value={customDraft.icon}
                  color={customDraft.color}
                  onChange={(icon) => setCustomDraft((d) => ({ ...d, icon }))}
                  idPrefix="custom-shift"
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {!customDraft.isConfirmedOff && customDraft.hasShiftBlock && (
                    <>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">Start time</span>
                        <input
                          type="time"
                          value={customDraft.start}
                          onChange={(e) => setCustomDraft((d) => ({ ...d, start: e.target.value }))}
                          className="w-full min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 font-mono text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">End time</span>
                        <input
                          type="time"
                          value={customDraft.end}
                          onChange={(e) => setCustomDraft((d) => ({ ...d, end: e.target.value }))}
                          className="w-full min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 font-mono text-slate-100"
                        />
                      </label>
                    </>
                  )}
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">Max study cap (m)</span>
                    <input
                      type="number"
                      min={0}
                      max={720}
                      value={customDraft.maxStudyMinutes}
                      onChange={(e) =>
                        setCustomDraft((d) => ({
                          ...d,
                          maxStudyMinutes: Math.max(0, Math.min(720, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 font-mono text-slate-100"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <AnimatedToggleSwitch
                    checked={customDraft.isConfirmedOff}
                    onChange={(v) => setCustomDraft((d) => ({ ...d, isConfirmedOff: v }))}
                    label="Counts as Off / Free Day"
                    description="Prioritize longer study blocks here"
                    accent="emerald"
                  />
                  {!customDraft.isConfirmedOff && (
                    <>
                      <AnimatedToggleSwitch
                        checked={customDraft.hasShiftBlock}
                        onChange={(v) => setCustomDraft((d) => ({ ...d, hasShiftBlock: v }))}
                        label="Has Work Time Block"
                        description="Blocks shift + commute hours"
                        accent="sky"
                      />
                      <AnimatedToggleSwitch
                        checked={customDraft.triggersRecoveryAfter}
                        onChange={(v) => setCustomDraft((d) => ({ ...d, triggersRecoveryAfter: v }))}
                        label="Recovery Next Day"
                        description="Protects recovery after overnight"
                        accent="violet"
                      />
                      <AnimatedToggleSwitch
                        checked={customDraft.lightReviewOnly}
                        onChange={(v) => setCustomDraft((d) => ({ ...d, lightReviewOnly: v }))}
                        label="Light Review Only"
                        description="Caps tasks to gentle review"
                        accent="amber"
                      />
                    </>
                  )}
                </div>

                {customError && (
                  <p className="text-xs text-rose-300">{customError}</p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                  <TactileButton
                    onClick={() => {
                      setShowCustomForm(false);
                      setCustomError(null);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl text-xs text-slate-300 hover:text-slate-100 cursor-pointer"
                  >
                    Cancel
                  </TactileButton>
                  <TactileButton
                    type="submit"
                    className="min-h-[38px] px-4 rounded-xl system-btn-primary text-xs font-semibold cursor-pointer"
                  >
                    {customDraft.editingId ? 'Update Shift' : 'Create Shift'}
                  </TactileButton>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        <div ref={customListRef} className="space-y-2">
          {customShifts.length === 0 && !showCustomForm && (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-4 text-xs text-slate-400 text-center">
              No custom shifts yet. Add one above to paint it onto your calendar.
            </div>
          )}
          {customShifts.map((def) => {
            const accent = getShiftAccentStyles(def.color);
            const crosses = shiftCrossesMidnight(def.start, def.end, def.id, def.hasShiftBlock);
            const usedCount = countDatesUsingShift(def.id);
            const confirming = confirmDeleteId === def.id;

            return (
              <div
                key={def.id}
                className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {def.icon && def.icon !== SHIFT_ICON_NONE ? (
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={accent.pillStyle}
                    >
                      <ShiftIcon iconId={def.icon} className="w-4 h-4" />
                    </span>
                  ) : (
                    <span className="w-3 h-3 rounded-full shrink-0" style={accent.dotStyle} />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-100 truncate">{def.label}</span>
                      <span
                        className="px-1.5 py-0.5 rounded border text-[10px] font-mono"
                        style={accent.badgeStyle}
                      >
                        {def.shortLabel}
                      </span>
                      {crosses && (
                        <span className="text-[10px] font-mono text-violet-300 border border-violet-400/35 bg-violet-950/40 px-1 rounded">
                          +1d
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                      {def.hasShiftBlock ? `${def.start}–${def.end}` : def.isConfirmedOff ? 'Off day' : 'Open day'} · {def.maxStudyMinutes}m cap
                      {usedCount > 0 ? ` · ${usedCount} day${usedCount === 1 ? '' : 's'} assigned` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {confirming ? (
                    <>
                      <span className="text-[11px] text-rose-200 mr-1">
                        {usedCount > 0 ? `Reset ${usedCount} day(s)?` : 'Delete?'}
                      </span>
                      <TactileButton
                        onClick={() => {
                          onDeleteCustomShift(def.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[32px] px-2.5 rounded-lg bg-rose-500 text-slate-950 text-[11px] font-semibold cursor-pointer"
                      >
                        Confirm
                      </TactileButton>
                      <TactileButton
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-slate-700 text-slate-300 text-[11px] cursor-pointer"
                      >
                        Cancel
                      </TactileButton>
                    </>
                  ) : (
                    <>
                      <TactileButton
                        onClick={() => handleEditCustom(def)}
                        className="min-h-[34px] px-3 rounded-lg border border-slate-700 bg-slate-900/70 text-slate-200 hover:border-sky-400/50 text-[11px] font-medium cursor-pointer"
                      >
                        Edit
                      </TactileButton>
                      <IconActionButton
                        kick="tilt"
                        onClick={() => setConfirmDeleteId(def.id)}
                        aria-label={`Delete ${def.label}`}
                        className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-rose-300 hover:border-rose-500/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </IconActionButton>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Built-in Shift Types (all 7 editable) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-violet-300">
          <ShieldCheck className="w-4 h-4" />
          <span>Built-in Shifts (Name, Color, Times &amp; Caps)</span>
        </div>

        <div className="space-y-2">
          {PAINTED_SHIFT_ORDER.map((type) => {
            const def = resolveShiftDef(settings, type);
            const baseMeta = SHIFT_META[type];
            const accent = getShiftAccentStyles(def.color);
            const crosses = shiftCrossesMidnight(def.start, def.end, type, def.hasShiftBlock);
            const isOpen = expandedBuiltIn === type;
            const hasOverride =
              Boolean(settings.shiftOverrides?.[type]) ||
              def.color !== BUILT_IN_SHIFT_COLORS[type];

            return (
              <AnimatedDisclosure
                key={type}
                open={isOpen}
                onToggle={() => setExpandedBuiltIn(isOpen ? null : type)}
                contentClassName="p-4 space-y-4 bg-slate-950/70"
                header={
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    {def.icon && def.icon !== SHIFT_ICON_NONE ? (
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                        style={accent.pillStyle}
                      >
                        <ShiftIcon iconId={def.icon} className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className="w-3 h-3 rounded-full shrink-0" style={accent.dotStyle} />
                    )}
                    <span className="text-sm font-semibold text-slate-100">{def.label}</span>
                    <span
                      className="px-1.5 py-0.5 rounded border text-[10px] font-mono"
                      style={accent.badgeStyle}
                    >
                      {def.shortLabel}
                    </span>
                    {crosses && (
                      <span className="text-[10px] font-mono text-violet-300 border border-violet-400/35 bg-violet-950/40 px-1 rounded">
                        +1d
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums font-normal">
                      {def.hasShiftBlock ? `${def.start}–${def.end}` : 'No block'} · {def.maxStudyMinutes}m cap
                    </span>
                  </div>
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">Display name</span>
                    <input
                      type="text"
                      value={def.label}
                      maxLength={32}
                      onChange={(e) => updateBuiltInOverride(type, { label: e.target.value })}
                      className="w-full min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">Short calendar label</span>
                    <input
                      type="text"
                      value={def.shortLabel}
                      maxLength={12}
                      onChange={(e) => updateBuiltInOverride(type, { shortLabel: e.target.value })}
                      className="w-full min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-slate-100"
                    />
                  </label>
                </div>

                <ColorPickerRow
                  value={def.color}
                  onChange={(hex) => updateBuiltInOverride(type, { color: hex })}
                  idPrefix={`builtin-${type}`}
                />

                <IconPickerRow
                  value={def.icon}
                  color={def.color}
                  onChange={(icon) => updateBuiltInOverride(type, { icon })}
                  idPrefix={`builtin-${type}`}
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {!def.isConfirmedOff && def.hasShiftBlock && (
                    <>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">Start time</span>
                        <input
                          type="time"
                          aria-label={`${def.label} start time`}
                          value={def.start}
                          onChange={(e) => updateBuiltInTemplate(type, { start: e.target.value })}
                          className="w-full min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-2.5 font-mono text-slate-100"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">End time</span>
                        <input
                          type="time"
                          aria-label={`${def.label} end time`}
                          value={def.end}
                          onChange={(e) => updateBuiltInTemplate(type, { end: e.target.value })}
                          className="w-full min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-2.5 font-mono text-slate-100"
                        />
                      </label>
                    </>
                  )}
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">Max study cap (m)</span>
                    <input
                      type="number"
                      min={0}
                      max={720}
                      value={def.maxStudyMinutes}
                      onChange={(e) =>
                        updateBuiltInTemplate(type, {
                          maxStudyMinutes: Math.max(0, Math.min(720, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-2.5 font-mono text-slate-100"
                    />
                  </label>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-800/75">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <AnimatedToggleSwitch
                      checked={def.isConfirmedOff}
                      onChange={(v) =>
                        updateBuiltInOverride(type, {
                          isConfirmedOff: v,
                          ...(v ? { hasShiftBlock: false, triggersRecoveryAfter: false } : {}),
                        })
                      }
                      label="Counts as Off / Free Day"
                      description="Prioritize longer study blocks"
                      accent="emerald"
                    />
                    {!def.isConfirmedOff && (
                      <>
                        <AnimatedToggleSwitch
                          checked={def.hasShiftBlock}
                          onChange={(v) => updateBuiltInOverride(type, { hasShiftBlock: v })}
                          label="Has Work Time Block"
                          description="Blocks shift + commute hours"
                          accent="sky"
                        />
                        <AnimatedToggleSwitch
                          checked={def.triggersRecoveryAfter}
                          onChange={(v) => updateBuiltInOverride(type, { triggersRecoveryAfter: v })}
                          label="Triggers recovery"
                          description="Protects next-day recovery"
                          accent="violet"
                        />
                        <AnimatedToggleSwitch
                          checked={def.lightReviewOnly}
                          onChange={(v) => updateBuiltInOverride(type, { lightReviewOnly: v })}
                          label="Light review only"
                          description="Caps tasks to gentle review"
                          accent="amber"
                        />
                      </>
                    )}
                  </div>

                  {(hasOverride || def.label !== baseMeta.label) && (
                    <TactileButton
                      onClick={() => resetBuiltIn(type)}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg border border-slate-700 bg-slate-900/70 text-[11px] text-slate-300 hover:text-sky-200 hover:border-sky-400/40 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Default</span>
                    </TactileButton>
                  )}
                </div>
              </AnimatedDisclosure>
            );
          })}
        </div>
      </section>
    </div>
  );
};
