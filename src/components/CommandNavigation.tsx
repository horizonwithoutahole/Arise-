import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CalendarDays,
  ChevronRight,
  ListChecks,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Repeat,
  Shield,
  ShoppingBag,
  Target,
  Users,
  X,
} from 'lucide-react';
import ariseCrestImg from '../assets/images/arise_crest.png';
import { HunterRank } from '../lib/systemEngine';
import { cn } from '../lib/cn';
import { drawerSpring, gentleFade, snappySpring, tabSlideSpring } from '../lib/motionPresets';

export type CommandTab =
  | 'hunter'
  | 'quests'
  | 'calendar'
  | 'habits'
  | 'goals'
  | 'partner'
  | 'rewards'
  | 'profile';

export type AccentPalette = 'shadow-cyan' | 'monarch-violet' | 'blood-crimson';

export const ACCENT_PALETTE_KEY = 'arise_accent_palette_v1';

export const ACCENT_PALETTE_OPTIONS: Array<{
  id: AccentPalette;
  label: string;
  swatch: string;
  description: string;
}> = [
  {
    id: 'shadow-cyan',
    label: 'Shadow Cyan',
    swatch: 'linear-gradient(135deg, #38bdf8, #8b5cf6)',
    description: 'Signature ARISE holographic cyan',
  },
  {
    id: 'monarch-violet',
    label: 'Monarch Violet',
    swatch: 'linear-gradient(135deg, #a78bfa, #e879f9)',
    description: 'Royal Shadow Monarch amethyst',
  },
  {
    id: 'blood-crimson',
    label: 'Blood Knight Crimson',
    swatch: 'linear-gradient(135deg, #fb7185, #f97316)',
    description: 'Igris crimson & ember blade',
  },
];

export type MobileNavStyle = 'floating-orb' | 'floating-capsule' | 'bottom-bar';

export const MOBILE_NAV_STYLE_KEY = 'arise_mobile_nav_style_v1';

export const MOBILE_NAV_STYLE_OPTIONS: Array<{
  id: MobileNavStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'floating-orb',
    label: 'Floating Orb',
    description: 'Compact corner orb that expands into a smooth speed-dial menu',
  },
  {
    id: 'floating-capsule',
    label: 'Floating Capsule',
    description: 'Translucent pill showing the active tab; tap to reveal all destinations',
  },
  {
    id: 'bottom-bar',
    label: 'Classic Bottom Bar',
    description: 'Traditional fixed 5-tab navigation bar across the bottom edge',
  },
];

interface NavItemConfig {
  id: CommandTab;
  label: string;
  description: string;
  Icon: React.FC<{ className?: string }>;
}

export const SIDEBAR_NAV_ITEMS: NavItemConfig[] = [
  { id: 'hunter', label: 'Hunter', description: 'Command center & status', Icon: Shield },
  { id: 'quests', label: 'Quests', description: 'Daily main & side quests', Icon: ListChecks },
  { id: 'calendar', label: 'Calendar', description: 'Monthly shifts & schedule', Icon: CalendarDays },
  { id: 'habits', label: 'Habits', description: 'Recurring daily routines', Icon: Repeat },
  { id: 'goals', label: 'Goals', description: 'Long-term plans & units', Icon: Target },
  { id: 'partner', label: 'Partner', description: 'Shared quests, rota & penalties', Icon: Users },
  { id: 'rewards', label: 'Rewards', description: 'Point shop & shields', Icon: ShoppingBag },
  { id: 'profile', label: 'Profile', description: 'Badges, sync & settings', Icon: Award },
];

const MOBILE_PRIMARY_IDS: CommandTab[] = ['hunter', 'quests', 'calendar', 'habits'];
const MOBILE_MORE_IDS: CommandTab[] = ['partner', 'goals', 'rewards', 'profile'];

export const SIDEBAR_SPRING = { type: 'spring' as const, stiffness: 360, damping: 36, mass: 0.9 };

interface CommandNavigationProps {
  activeTab: CommandTab;
  onSelectTab: (tab: CommandTab) => void;
  onOpenNewGoal: () => void;
  hunterName: string;
  hunterRank: HunterRank;
  hunterLevel: number;
  activeHabitsCount: number;
  pendingTodayCount: number;
  hasPenaltyAlert: boolean;
  partnerInPenalty?: boolean;
  autoCollapse?: boolean;
  onToggleAutoCollapse?: () => void;
  onExpandedChange?: (expanded: boolean) => void;
  mobileTopBarRight?: React.ReactNode;
  mobileNavStyle?: MobileNavStyle;
}

const AriseLogoMark: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <div
    className={cn(
      'relative shrink-0 rounded-lg overflow-hidden border border-slate-700/80 bg-[#050d1a]',
      size === 'sm' ? 'w-8 h-8' : 'w-9 h-9'
    )}
  >
    <img
      src={ariseCrestImg}
      alt="ARISE crest"
      className="w-full h-full object-cover select-none pointer-events-none"
      draggable={false}
    />
  </div>
);

const AriseGateSigil: React.FC<{ open: boolean }> = ({ open }) => (
  <svg
    viewBox="0 0 28 28"
    className="w-6 h-6 relative z-10"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="ariseSigilGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor={open ? '#050a14' : '#f8fafc'} />
        <stop offset="55%" stopColor={open ? '#0f172a' : 'var(--accent-primary)'} />
        <stop offset="100%" stopColor={open ? '#1e293b' : 'var(--accent-secondary)'} />
      </linearGradient>
    </defs>
    {open ? (
      <g stroke="#050a14" strokeWidth="2.2" strokeLinecap="round">
        <line x1="9" y1="9" x2="19" y2="19" />
        <line x1="19" y1="9" x2="9" y2="19" />
      </g>
    ) : (
      <g>
        {/* Outer diamond frame */}
        <polygon
          points="14,3.2 24.8,14 14,24.8 3.2,14"
          fill="none"
          stroke="url(#ariseSigilGrad)"
          strokeWidth="1.4"
          strokeOpacity="0.9"
        />
        {/* Rising ARISE inner chevron-blade */}
        <path
          d="M9.5 16.5L14 8.5L18.5 16.5"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Core star diamond */}
        <polygon points="14,15 16.2,17.2 14,19.4 11.8,17.2" fill="var(--accent-primary)" />
      </g>
    )}
  </svg>
);

export const CommandNavigation: React.FC<CommandNavigationProps> = ({
  activeTab,
  onSelectTab,
  onOpenNewGoal,
  hunterName,
  hunterRank,
  hunterLevel,
  activeHabitsCount,
  pendingTodayCount,
  hasPenaltyAlert,
  partnerInPenalty = false,
  autoCollapse = false,
  onToggleAutoCollapse,
  onExpandedChange,
  mobileTopBarRight,
  mobileNavStyle = 'floating-orb',
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [floatingOpen, setFloatingOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);

  const isExpanded = !autoCollapse || isHovered || isFocusWithin;

  React.useEffect(() => {
    onExpandedChange?.(isExpanded);
  }, [isExpanded, onExpandedChange]);

  const isMoreTabActive = MOBILE_MORE_IDS.includes(activeTab);
  const mobilePrimaryItems = MOBILE_PRIMARY_IDS.map(
    (id) => SIDEBAR_NAV_ITEMS.find((item) => item.id === id)!
  );
  const mobileMoreItems = MOBILE_MORE_IDS.map(
    (id) => SIDEBAR_NAV_ITEMS.find((item) => item.id === id)!
  );

  const handleSelect = (tab: CommandTab) => {
    setMoreOpen(false);
    setFloatingOpen(false);
    onSelectTab(tab);
  };

  const activeNavConfig =
    SIDEBAR_NAV_ITEMS.find((item) => item.id === activeTab) ?? SIDEBAR_NAV_ITEMS[0];
  const ActiveIcon = activeNavConfig.Icon;
  const hasAnyAlert = hasPenaltyAlert || partnerInPenalty;

  return (
    <>
      <motion.aside
        aria-label="Command Navigation"
        initial={false}
        animate={{ width: isExpanded ? 240 : 72 }}
        transition={SIDEBAR_SPRING}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsFocusWithin(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocusWithin(false);
          }
        }}
        className="hidden md:flex flex-col fixed inset-y-0 left-0 z-40 bg-[#060a14] border-r border-slate-800/70 select-none overflow-hidden"
      >
        {/* Brand Header */}
        <div
          className={cn(
            'pt-5 pb-4 flex items-center border-b border-slate-800/60 shrink-0 transition-[padding] duration-200',
            isExpanded ? 'px-4' : 'px-[18px]'
          )}
        >
          <button
            type="button"
            onClick={() => handleSelect('hunter')}
            title="ARISE"
            className="flex items-center gap-3 text-left group cursor-pointer focus:outline-none min-w-0"
          >
            <AriseLogoMark />
            <motion.div
              initial={false}
              animate={{
                opacity: isExpanded ? 1 : 0,
                x: isExpanded ? 0 : -6,
              }}
              transition={gentleFade}
              className={cn('min-w-0 whitespace-nowrap overflow-hidden', !isExpanded && 'pointer-events-none')}
            >
              <div className="font-display text-base font-semibold tracking-wide text-slate-100 leading-none group-hover:text-white transition-colors">
                ARISE
              </div>
              <div className="text-[11px] font-mono text-slate-400 mt-1">
                System
              </div>
            </motion.div>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 min-h-0 px-2.5 py-4 space-y-1 overflow-y-auto overflow-x-hidden">
          {SIDEBAR_NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const showCount =
              id === 'quests' && pendingTodayCount > 0
                ? pendingTodayCount
                : id === 'habits' && activeHabitsCount > 0
                  ? activeHabitsCount
                  : null;

            return (
              <motion.button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                title={!isExpanded ? label : undefined}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative w-full min-h-[40px] py-2 rounded-lg flex items-center text-sm font-medium transition-colors cursor-pointer group/nav',
                  isExpanded ? 'px-3 justify-between gap-2.5' : 'px-0 justify-center',
                  active
                    ? 'text-slate-50'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/45'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-sidebar-active"
                    transition={tabSlideSpring}
                    className="absolute inset-0 rounded-lg bg-slate-800/80 border border-slate-700/70"
                    aria-hidden="true"
                  />
                )}

                <span
                  className={cn(
                    'relative z-10 flex items-center min-w-0',
                    isExpanded ? 'gap-2.5' : 'justify-center'
                  )}
                >
                  <Icon
                    className={cn(
                      'w-[17px] h-[17px] shrink-0 transition-colors duration-150',
                      active ? 'text-sky-300' : 'text-slate-400 group-hover/nav:text-slate-200'
                    )}
                  />
                  {isExpanded && (
                    <motion.span
                      initial={false}
                      animate={{ opacity: 1, x: 0 }}
                      transition={gentleFade}
                      className="truncate whitespace-nowrap"
                    >
                      {label}
                    </motion.span>
                  )}
                </span>

                {/* Collapsed corner indicator dot */}
                {!isExpanded &&
                  (showCount !== null ||
                    (id === 'hunter' && hasPenaltyAlert) ||
                    (id === 'partner' && partnerInPenalty)) && (
                    <span
                      className={cn(
                        'absolute top-2 right-2.5 z-10 w-1.5 h-1.5 rounded-full',
                        (id === 'hunter' && hasPenaltyAlert) ||
                          (id === 'partner' && partnerInPenalty)
                          ? 'bg-rose-400 animate-pulse'
                          : 'bg-sky-400'
                      )}
                      aria-hidden="true"
                    />
                  )}

                {isExpanded && showCount !== null ? (
                  <span
                    className={cn(
                      'relative z-10 font-mono text-[11px] tabular-nums shrink-0',
                      active ? 'text-slate-200 font-medium' : 'text-slate-500'
                    )}
                  >
                    {showCount}
                  </span>
                ) : isExpanded &&
                  ((id === 'hunter' && hasPenaltyAlert) ||
                    (id === 'partner' && partnerInPenalty)) ? (
                  <span
                    className="relative z-10 w-2 h-2 rounded-full bg-rose-400 animate-pulse shrink-0"
                    aria-label={id === 'partner' ? 'Partner in penalty' : 'Penalty alert'}
                  />
                ) : null}
              </motion.button>
            );
          })}
        </nav>

        {/* Footer Controls */}
        <div className="p-2.5 border-t border-slate-800/65 space-y-2 shrink-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={snappySpring}
            onClick={onOpenNewGoal}
            title={!isExpanded ? 'New Goal' : undefined}
            className={cn(
              'w-full min-h-[42px] rounded-xl system-btn-primary text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer overflow-hidden',
              isExpanded ? 'px-3.5' : 'px-0'
            )}
          >
            <Plus className="w-4 h-4 shrink-0" />
            {isExpanded && <span className="whitespace-nowrap">New Goal</span>}
          </motion.button>

          {onToggleAutoCollapse && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.96 }}
              transition={snappySpring}
              onClick={() => {
                onToggleAutoCollapse();
                if (!autoCollapse) {
                  setIsHovered(false);
                  setIsFocusWithin(false);
                }
              }}
              aria-pressed={autoCollapse}
              title={
                autoCollapse
                  ? 'Keep sidebar pinned expanded'
                  : 'Enable hover-expand auto-collapse'
              }
              className={cn(
                'w-full min-h-[36px] rounded-xl border text-[11px] font-medium flex items-center transition-colors cursor-pointer overflow-hidden',
                isExpanded ? 'px-3 justify-between gap-2' : 'px-0 justify-center',
                autoCollapse
                  ? 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/16'
                  : 'border-slate-800/80 bg-slate-950/50 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              )}
            >
              <span className="flex items-center gap-2 min-w-0">
                {autoCollapse ? (
                  <PanelLeftOpen className="w-3.5 h-3.5 shrink-0 text-sky-300" />
                ) : (
                  <PanelLeftClose className="w-3.5 h-3.5 shrink-0" />
                )}
                {isExpanded && (
                  <span className="truncate whitespace-nowrap">
                    {autoCollapse ? 'Auto-collapse On' : 'Auto-collapse'}
                  </span>
                )}
              </span>
              {isExpanded && (
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full shrink-0 transition-colors',
                    autoCollapse ? 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)]' : 'bg-slate-600'
                  )}
                  aria-hidden="true"
                />
              )}
            </motion.button>
          )}

          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.97 }}
            transition={snappySpring}
            onClick={() => handleSelect('profile')}
            title={!isExpanded ? `${hunterName} · Lv. ${hunterLevel} (${hunterRank}-Rank)` : undefined}
            className={cn(
              'w-full py-2 rounded-xl flex items-center hover:bg-slate-900/75 transition-colors text-left cursor-pointer overflow-hidden',
              isExpanded ? 'px-2 gap-2.5' : 'px-0 justify-center'
            )}
          >
            <div className="w-8 h-8 hex-avatar-clip bg-gradient-to-br from-sky-400/35 to-violet-500/35 flex items-center justify-center border border-sky-400/30 shrink-0">
              <span className="font-display text-xs font-bold text-sky-200">{hunterRank}</span>
            </div>
            {isExpanded && (
              <div className="min-w-0 flex-1 overflow-hidden">
                <p className="text-xs font-semibold text-slate-200 truncate">{hunterName}</p>
                <p className="text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
                  Lv. {hunterLevel} · {hunterRank}-Rank
                </p>
              </div>
            )}
          </motion.button>
        </div>
      </motion.aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 border-b border-slate-800/80 bg-[#060a14]/92 backdrop-blur-lg pt-safe">
        <div className="px-4 h-[52px] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleSelect('hunter')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <AriseLogoMark size="sm" />
            <span className="font-display text-base font-bold tracking-[0.14em] text-slate-100">
              ARISE
            </span>
          </button>
          {mobileTopBarRight}
        </div>
      </header>

      {/* Mobile Navigation: Floating Orb (Speed Dial) */}
      {mobileNavStyle === 'floating-orb' && (
        <div className="md:hidden">
          <AnimatePresence>
            {floatingOpen && (
              <>
                <motion.button
                  key="orb-scrim"
                  type="button"
                  aria-label="Close navigation menu"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={gentleFade}
                  onClick={() => setFloatingOpen(false)}
                  className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[4px] cursor-pointer"
                />
                <motion.nav
                  key="orb-menu"
                  aria-label="Mobile Navigation"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed z-50 right-4 flex flex-col items-end gap-2"
                  style={{ bottom: 'calc(5.25rem + env(safe-area-inset-bottom, 0px))' }}
                >
                  {SIDEBAR_NAV_ITEMS.slice()
                    .reverse()
                    .map(({ id, label, Icon }, idx) => {
                      const active = activeTab === id;
                      const badge =
                        id === 'quests' && pendingTodayCount > 0
                          ? pendingTodayCount
                          : id === 'habits' && activeHabitsCount > 0
                            ? activeHabitsCount
                            : null;
                      return (
                        <motion.button
                          key={id}
                          type="button"
                          onClick={() => handleSelect(id)}
                          aria-current={active ? 'page' : undefined}
                          initial={{ opacity: 0, x: 18, scale: 0.88 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: 12, scale: 0.9 }}
                          transition={{
                            ...snappySpring,
                            delay: idx * 0.024,
                          }}
                          whileTap={{ scale: 0.94 }}
                          className={cn(
                            'arise-orb-tag group flex items-center gap-3 pl-4 pr-2 py-2 border backdrop-blur-2xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.85)] cursor-pointer transition-colors',
                            active
                              ? 'bg-[#0e192f]/96 border-sky-400/60 text-sky-50'
                              : 'bg-[#070c17]/94 border-slate-700/70 text-slate-200 hover:border-sky-400/40 hover:bg-[#0d1629]'
                          )}
                        >
                          <span className="text-xs font-semibold tracking-wide whitespace-nowrap flex items-center gap-2">
                            {label}
                            {badge !== null && (
                              <span className="font-mono text-[10px] tabular-nums px-1.5 py-0.5 bg-sky-500/20 text-sky-200 rounded-full">
                                {badge}
                              </span>
                            )}
                            {((id === 'hunter' && hasPenaltyAlert) ||
                              (id === 'partner' && partnerInPenalty)) && (
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                            )}
                          </span>
                          <span
                            className={cn(
                              'w-7 h-7 flex items-center justify-center shrink-0 transition-colors rounded-sm rotate-45',
                              active
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-slate-800/90 text-sky-200/85'
                            )}
                          >
                            <Icon className="w-3.5 h-3.5 -rotate-45" />
                          </span>
                        </motion.button>
                      );
                    })}
                </motion.nav>
              </>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            onClick={() => setFloatingOpen((prev) => !prev)}
            aria-expanded={floatingOpen}
            aria-label={floatingOpen ? 'Close navigation' : `Open navigation (${activeNavConfig.label})`}
            whileTap={{ scale: 0.88 }}
            transition={snappySpring}
            className="fixed z-50 right-4 w-[58px] h-[58px] rounded-full flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          >
            {/* Outer ambient obsidian glow */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-0 rounded-full transition-all duration-300',
                floatingOpen
                  ? 'bg-gradient-to-br from-slate-100 via-sky-100 to-sky-300 shadow-[0_14px_34px_-6px_rgba(56,189,248,0.55)]'
                  : 'bg-[#070b14] shadow-[0_16px_38px_-6px_rgba(0,0,0,0.92),0_0_24px_-8px_rgba(56,189,248,0.45)]'
              )}
            />

            {/* Slowly rotating precision SVG astrolabe arc */}
            {!floatingOpen && (
              <svg
                viewBox="0 0 64 64"
                aria-hidden="true"
                className="arise-orb-ring absolute -inset-[2px] w-[62px] h-[62px] pointer-events-none"
              >
                <defs>
                  <linearGradient id="orbArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.95" />
                    <stop offset="50%" stopColor="var(--accent-secondary)" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.08" />
                  </linearGradient>
                </defs>
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="url(#orbArcGrad)"
                  strokeWidth="1.6"
                  strokeDasharray="62 24 20 24"
                  strokeLinecap="round"
                />
                <circle cx="32" cy="3" r="2" fill="#7dd3fc" />
                <circle cx="32" cy="61" r="1.5" fill="#c4b5fd" />
              </svg>
            )}

            {/* Inner specular core ring */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-[5px] rounded-full border transition-colors',
                floatingOpen
                  ? 'border-slate-900/15'
                  : 'border-sky-300/25 bg-[radial-gradient(circle_at_30%_25%,rgba(56,189,248,0.18),rgba(7,11,20,0.96)_72%)]'
              )}
            />

            {/* Custom ARISE Shadow Gate Sigil */}
            <motion.span
              animate={{ rotate: floatingOpen ? 180 : 0, scale: floatingOpen ? 0.92 : 1 }}
              transition={snappySpring}
              className="relative z-10 flex items-center justify-center"
            >
              <AriseGateSigil open={floatingOpen} />
            </motion.span>

            {!floatingOpen && hasAnyAlert && (
              <span
                className="absolute top-1 right-1 z-20 w-2.5 h-2.5 rounded-full bg-rose-400 ring-2 ring-[#070b14] animate-pulse"
                aria-hidden="true"
              />
            )}
          </motion.button>
        </div>
      )}

      {/* Mobile Navigation: Floating Capsule */}
      {mobileNavStyle === 'floating-capsule' && (
        <div className="md:hidden">
          <AnimatePresence>
            {floatingOpen && (
              <>
                <motion.button
                  key="capsule-scrim"
                  type="button"
                  aria-label="Close navigation menu"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={gentleFade}
                  onClick={() => setFloatingOpen(false)}
                  className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[4px] cursor-pointer"
                />
                <motion.nav
                  key="capsule-panel"
                  aria-label="Mobile Navigation"
                  initial={{ opacity: 0, y: 18, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.95 }}
                  transition={drawerSpring}
                  className="fixed z-50 right-4 left-4 max-w-[340px] ml-auto rounded-2xl border border-slate-700/80 bg-[#090e1a]/95 backdrop-blur-2xl p-2 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.85)] grid grid-cols-2 gap-1"
                  style={{ bottom: 'calc(4.75rem + env(safe-area-inset-bottom, 0px))' }}
                >
                  {SIDEBAR_NAV_ITEMS.map(({ id, label, Icon }) => {
                    const active = activeTab === id;
                    const badge =
                      id === 'quests' && pendingTodayCount > 0
                        ? pendingTodayCount
                        : id === 'habits' && activeHabitsCount > 0
                          ? activeHabitsCount
                          : null;
                    return (
                      <motion.button
                        key={id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleSelect(id)}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-medium transition-colors cursor-pointer',
                          active
                            ? 'bg-sky-500/18 text-sky-100 border border-sky-400/35'
                            : 'text-slate-300 hover:bg-slate-800/70 border border-transparent'
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon
                            className={cn(
                              'w-4 h-4 shrink-0',
                              active ? 'text-sky-300' : 'text-slate-400'
                            )}
                          />
                          <span className="truncate">{label}</span>
                        </span>
                        {badge !== null ? (
                          <span className="font-mono text-[10px] tabular-nums text-sky-300 shrink-0">
                            {badge}
                          </span>
                        ) : (
                          ((id === 'hunter' && hasPenaltyAlert) ||
                            (id === 'partner' && partnerInPenalty)) && (
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse shrink-0" />
                          )
                        )}
                      </motion.button>
                    );
                  })}
                </motion.nav>
              </>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            onClick={() => setFloatingOpen((prev) => !prev)}
            aria-expanded={floatingOpen}
            aria-label={floatingOpen ? 'Close navigation' : `Navigate (${activeNavConfig.label})`}
            whileTap={{ scale: 0.95 }}
            transition={snappySpring}
            className={cn(
              'fixed z-50 right-4 h-11 pl-3.5 pr-3 rounded-full border backdrop-blur-xl shadow-[0_10px_28px_-8px_rgba(0,0,0,0.82)] flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors',
              floatingOpen
                ? 'bg-slate-100 text-slate-950 border-white/60'
                : 'bg-[#0b1222]/92 text-slate-100 border-slate-700/80 hover:border-sky-400/50'
            )}
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <ActiveIcon className={cn('w-4 h-4 shrink-0', floatingOpen ? 'text-slate-950' : 'text-sky-300')} />
            <span>{floatingOpen ? 'Close' : activeNavConfig.label}</span>
            {!floatingOpen && hasAnyAlert && (
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
            )}
            <motion.span
              animate={{ rotate: floatingOpen ? 90 : 0 }}
              transition={snappySpring}
              className="opacity-70"
            >
              {floatingOpen ? <X className="w-3.5 h-3.5" /> : <MoreHorizontal className="w-3.5 h-3.5" />}
            </motion.span>
          </motion.button>
        </div>
      )}

      {/* Mobile Navigation: Classic Bottom 5-Tab Bar */}
      {mobileNavStyle === 'bottom-bar' && (
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800/90 bg-[#060a14]/96 backdrop-blur-xl pb-safe"
      >
        <div className="grid grid-cols-5 h-[58px] items-center px-1">
          {mobilePrimaryItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.88 }}
                transition={snappySpring}
                onClick={() => handleSelect(id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer',
                  active ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-bottom-indicator"
                    transition={tabSlideSpring}
                    className="absolute top-0 inset-x-4 h-[2px] rounded-full bg-sky-400"
                    aria-hidden="true"
                  />
                )}
                <motion.span
                  animate={{ y: active ? -1 : 0 }}
                  transition={{ duration: 0.14 }}
                >
                  <Icon className="w-5 h-5" />
                </motion.span>
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </motion.button>
            );
          })}

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={{ duration: 0.12 }}
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
            aria-label="More navigation options"
            className={cn(
              'relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer',
              isMoreTabActive || moreOpen ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
            )}
          >
            {isMoreTabActive && (
              <motion.span
                layoutId="mobile-bottom-indicator"
                transition={tabSlideSpring}
                className="absolute top-0 inset-x-4 h-[2px] rounded-full bg-sky-400"
                aria-hidden="true"
              />
            )}
            <motion.span
              animate={{ rotate: moreOpen ? 90 : 0 }}
              transition={snappySpring}
              className="relative"
            >
              <MoreHorizontal className="w-5 h-5" />
              {partnerInPenalty && (
                <span
                  className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-rose-400 animate-pulse"
                  aria-label="Partner in penalty"
                />
              )}
            </motion.span>
            <span className="text-[10px] font-medium tracking-tight">More</span>
          </motion.button>
        </div>
      </nav>
      )}

      {/* Mobile More Bottom Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex items-end">
            <motion.button
              type="button"
              aria-label="Close navigation menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={gentleFade}
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="More pages"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={drawerSpring}
              className="relative z-10 w-full rounded-t-3xl border-t border-sky-400/30 bg-[#080d1a] px-4 pt-3 pb-safe-sheet space-y-2 shadow-[0_-20px_50px_-15px_rgba(0,0,0,0.8)]"
            >
              <div className="w-10 h-1 rounded-full bg-slate-700 mx-auto mb-2" aria-hidden="true" />
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="font-display text-sm font-semibold text-slate-200 tracking-wide">
                  More Destinations
                </span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.88, rotate: 90 }}
                  transition={snappySpring}
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close more menu"
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              <div className="divide-y divide-slate-800/75 rounded-2xl border border-slate-800/80 bg-[#0c1324]/90 overflow-hidden">
                {mobileMoreItems.map(({ id, label, description, Icon }, idx) => {
                  const active = activeTab === id;
                  return (
                    <motion.button
                      key={id}
                      type="button"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ ...snappySpring, delay: idx * 0.035 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => handleSelect(id)}
                      className={cn(
                        'w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors active:bg-slate-800/70 cursor-pointer',
                        active ? 'bg-sky-500/12 text-sky-200' : 'text-slate-200 hover:bg-slate-800/40'
                      )}
                    >
                      <span className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={cn(
                            'w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 transition-colors',
                            active
                              ? 'border-sky-400/45 bg-sky-500/15 text-sky-300'
                              : 'border-slate-800 bg-slate-900/90 text-slate-400'
                          )}
                        >
                          <Icon className="w-4.5 h-4.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 text-sm font-semibold">
                            <span>{label}</span>
                            {id === 'partner' && partnerInPenalty && (
                              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse shrink-0" />
                            )}
                          </span>
                          <span className="block text-xs text-slate-400 truncate">
                            {id === 'partner' && partnerInPenalty
                              ? 'Partner is in Penalty Dimension'
                              : description}
                          </span>
                        </span>
                      </span>
                      <ChevronRight
                        className={cn('w-4 h-4 shrink-0', active ? 'text-sky-300' : 'text-slate-500')}
                      />
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
