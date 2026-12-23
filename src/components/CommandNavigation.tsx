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
  | 'rewards'
  | 'profile';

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
  { id: 'rewards', label: 'Rewards', description: 'Point shop & shields', Icon: ShoppingBag },
  { id: 'profile', label: 'Profile', description: 'Badges, sync & settings', Icon: Award },
];

const MOBILE_PRIMARY_IDS: CommandTab[] = ['hunter', 'quests', 'calendar', 'habits'];
const MOBILE_MORE_IDS: CommandTab[] = ['goals', 'rewards', 'profile'];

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
  autoCollapse?: boolean;
  onToggleAutoCollapse?: () => void;
}

const AriseLogoMark: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <motion.div
    whileHover={{ scale: 1.06, rotate: 2 }}
    whileTap={{ scale: 0.94 }}
    transition={snappySpring}
    className={cn(
      'relative shrink-0 rounded-xl overflow-hidden border border-sky-400/35 bg-[#050d1a] shadow-[0_0_16px_-4px_rgba(56,189,248,0.45)]',
      size === 'sm' ? 'w-8 h-8' : 'w-9 h-9'
    )}
  >
    <img
      src={ariseCrestImg}
      alt="ARISE Shadow Monarch crest"
      className="w-full h-full object-cover select-none pointer-events-none"
      draggable={false}
    />
    <span
      aria-hidden="true"
      className="absolute inset-0 rounded-xl ring-1 ring-inset ring-violet-400/20 pointer-events-none"
    />
  </motion.div>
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
  autoCollapse = false,
  onToggleAutoCollapse,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);

  const isExpanded = !autoCollapse || isHovered || isFocusWithin;
  const isFloatingOverlay = autoCollapse && isExpanded;

  const isMoreTabActive = MOBILE_MORE_IDS.includes(activeTab);
  const mobilePrimaryItems = MOBILE_PRIMARY_IDS.map(
    (id) => SIDEBAR_NAV_ITEMS.find((item) => item.id === id)!
  );
  const mobileMoreItems = MOBILE_MORE_IDS.map(
    (id) => SIDEBAR_NAV_ITEMS.find((item) => item.id === id)!
  );

  const handleSelect = (tab: CommandTab) => {
    setMoreOpen(false);
    onSelectTab(tab);
  };

  return (
    <>
      <motion.aside
        aria-label="Command Navigation"
        initial={false}
        animate={{ width: isExpanded ? 240 : 72 }}
        transition={{ type: 'spring', stiffness: 420, damping: 36, mass: 0.85 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsFocusWithin(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsFocusWithin(false);
          }
        }}
        className={cn(
          'hidden md:flex flex-col fixed inset-y-0 left-0 z-40 bg-[#060a14]/95 backdrop-blur-xl border-r select-none overflow-hidden transition-[border-color,box-shadow] duration-200',
          isFloatingOverlay
            ? 'border-sky-400/30 shadow-[20px_0_50px_-14px_rgba(0,0,0,0.88)]'
            : 'border-slate-800/80'
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'pt-5 pb-4 flex items-center border-b border-slate-800/65 shrink-0 transition-[padding] duration-200',
            isExpanded ? 'px-4.5' : 'px-[18px]'
          )}
        >
          <button
            type="button"
            onClick={() => handleSelect('hunter')}
            title="ARISE Command"
            className="flex items-center gap-3 text-left group cursor-pointer focus:outline-none min-w-0"
          >
            <AriseLogoMark />
            <motion.div
              initial={false}
              animate={{
                opacity: isExpanded ? 1 : 0,
                x: isExpanded ? 0 : -8,
              }}
              transition={gentleFade}
              className={cn('min-w-0 whitespace-nowrap overflow-hidden', !isExpanded && 'pointer-events-none')}
            >
              <div className="font-display text-lg font-bold tracking-[0.14em] text-slate-100 leading-none group-hover:text-sky-200 transition-colors">
                ARISE
              </div>
              <div className="text-[11px] font-mono tracking-[0.18em] text-sky-400/85 uppercase mt-1">
                Command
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
                whileHover={{ x: isExpanded ? 3 : 0, scale: isExpanded ? 1 : 1.04 }}
                whileTap={{ scale: 0.96 }}
                transition={snappySpring}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative w-full min-h-[44px] py-2.5 rounded-xl flex items-center text-sm font-medium transition-colors cursor-pointer group/nav',
                  isExpanded ? 'px-3.5 justify-between gap-3' : 'px-0 justify-center',
                  active
                    ? 'text-sky-100'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/65'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-sidebar-active"
                    transition={tabSlideSpring}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-500/20 via-sky-500/11 to-violet-500/10 border border-sky-400/35 shadow-[0_0_24px_-10px_rgba(56,189,248,0.5)]"
                    aria-hidden="true"
                  >
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-gradient-to-b from-sky-300 via-sky-400 to-violet-400 shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
                  </motion.span>
                )}

                <span
                  className={cn(
                    'relative z-10 flex items-center min-w-0',
                    isExpanded ? 'gap-3' : 'justify-center'
                  )}
                >
                  <Icon
                    className={cn(
                      'w-[18px] h-[18px] shrink-0 transition-transform duration-150 group-hover/nav:scale-110',
                      active ? 'text-sky-300' : 'text-slate-400 group-hover/nav:text-sky-200'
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
                {!isExpanded && (showCount !== null || (id === 'hunter' && hasPenaltyAlert)) && (
                  <span
                    className={cn(
                      'absolute top-2 right-2.5 z-10 w-2 h-2 rounded-full',
                      id === 'hunter' && hasPenaltyAlert
                        ? 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)]'
                        : 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)]'
                    )}
                    aria-hidden="true"
                  />
                )}

                {isExpanded && showCount !== null ? (
                  <span
                    className={cn(
                      'relative z-10 font-mono text-[11px] tabular-nums shrink-0',
                      active ? 'text-sky-200 font-semibold' : 'text-slate-500'
                    )}
                  >
                    {showCount}
                  </span>
                ) : isExpanded && id === 'hunter' && hasPenaltyAlert ? (
                  <span
                    className="relative z-10 w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)] shrink-0"
                    aria-label="Penalty alert"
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

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={snappySpring}
            onClick={onOpenNewGoal}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg system-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Goal</span>
          </motion.button>
        </div>
      </header>

      {/* Mobile Bottom 5-Tab Bar */}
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
                    className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-gradient-to-r from-sky-400 to-violet-400 shadow-[0_0_10px_rgba(56,189,248,0.85)]"
                    aria-hidden="true"
                  />
                )}
                <motion.span
                  animate={{ y: active ? -1 : 0, scale: active ? 1.06 : 1 }}
                  transition={snappySpring}
                >
                  <Icon className="w-5 h-5" />
                </motion.span>
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </motion.button>
            );
          })}

          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={snappySpring}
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
                className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-gradient-to-r from-sky-400 to-violet-400 shadow-[0_0_10px_rgba(56,189,248,0.85)]"
                aria-hidden="true"
              />
            )}
            <motion.span
              animate={{ rotate: moreOpen ? 90 : 0 }}
              transition={snappySpring}
            >
              <MoreHorizontal className="w-5 h-5" />
            </motion.span>
            <span className="text-[10px] font-medium tracking-tight">More</span>
          </motion.button>
        </div>
      </nav>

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
                          <span className="block text-sm font-semibold">{label}</span>
                          <span className="block text-xs text-slate-400 truncate">
                            {description}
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
