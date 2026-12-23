import React, { useEffect, useRef } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  type HTMLMotionProps,
} from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../lib/cn';
import { drawerSpring, gentleFade, snappySpring, tabSlideSpring } from '../lib/motionPresets';

/* -------------------------------------------------------------------------- */
/* Tactile Button (crisp press compression & subtle hover feedback)            */
/* -------------------------------------------------------------------------- */
export interface TactileButtonProps extends HTMLMotionProps<'button'> {
  lift?: boolean;
}

export const TactileButton = React.forwardRef<HTMLButtonElement, TactileButtonProps>(
  ({ className, lift = false, disabled, type = 'button', whileHover, whileTap, ...rest }, ref) => (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      whileHover={
        disabled
          ? undefined
          : (whileHover ?? (lift ? { y: -1, scale: 1.01 } : { scale: 1.015 }))
      }
      whileTap={disabled ? undefined : (whileTap ?? { scale: 0.96 })}
      transition={snappySpring}
      className={className}
      {...rest}
    />
  )
);
TactileButton.displayName = 'TactileButton';

/* -------------------------------------------------------------------------- */
/* Small Icon Action Button (row actions: pin, split, miss, delete, close)     */
/* -------------------------------------------------------------------------- */
export interface IconActionButtonProps extends HTMLMotionProps<'button'> {
  /** Subtle icon motion direction on hover */
  kick?: 'up' | 'tilt' | 'spin' | 'none';
}

export const IconActionButton = React.forwardRef<HTMLButtonElement, IconActionButtonProps>(
  ({ className, kick = 'none', disabled, type = 'button', children, ...rest }, ref) => {
    const hoverAnim =
      disabled || kick === 'none'
        ? { scale: 1.08 }
        : kick === 'up'
          ? { y: -1.5, scale: 1.08 }
          : kick === 'tilt'
            ? { rotate: -8, scale: 1.08 }
            : { rotate: 90, scale: 1.06 };

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={disabled}
        whileHover={disabled ? undefined : hoverAnim}
        whileTap={disabled ? undefined : { scale: 0.88 }}
        transition={snappySpring}
        className={cn(
          'inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
          className
        )}
        {...rest}
      >
        {children}
      </motion.button>
    );
  }
);
IconActionButton.displayName = 'IconActionButton';

/* -------------------------------------------------------------------------- */
/* Animated Toggle Switch (spring thumb slide)                                 */
/* -------------------------------------------------------------------------- */
interface AnimatedToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  accent?: 'sky' | 'violet' | 'amber' | 'emerald';
  className?: string;
  id?: string;
}

const TOGGLE_ACCENT_STYLES: Record<NonNullable<AnimatedToggleSwitchProps['accent']>, string> = {
  sky: 'bg-sky-500/85 border-sky-300/60 shadow-[0_0_12px_-2px_rgba(56,189,248,0.65)]',
  violet: 'bg-violet-500/85 border-violet-300/60 shadow-[0_0_12px_-2px_rgba(168,85,247,0.65)]',
  amber: 'bg-amber-500/85 border-amber-300/60 shadow-[0_0_12px_-2px_rgba(245,158,11,0.65)]',
  emerald: 'bg-emerald-500/85 border-emerald-300/60 shadow-[0_0_12px_-2px_rgba(16,185,129,0.65)]',
};

export const AnimatedToggleSwitch: React.FC<AnimatedToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  accent = 'sky',
  className,
  id,
}) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      'inline-flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed group',
      className
    )}
  >
    {(label || description) && (
      <span className="min-w-0">
        {label && (
          <span className="block text-xs font-medium text-slate-200 group-hover:text-sky-100 transition-colors">
            {label}
          </span>
        )}
        {description && <span className="block text-[11px] text-slate-400">{description}</span>}
      </span>
    )}
    <span
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200',
        checked ? TOGGLE_ACCENT_STYLES[accent] : 'bg-slate-800/90 border-slate-700'
      )}
    >
      <motion.span
        layout
        transition={snappySpring}
        className={cn(
          'block h-4.5 w-4.5 rounded-full bg-white shadow-sm',
          checked ? 'ml-auto' : 'mr-auto'
        )}
      />
    </span>
  </button>
);

/* -------------------------------------------------------------------------- */
/* Animated Disclosure / Accordion                                             */
/* -------------------------------------------------------------------------- */
interface AnimatedDisclosureProps {
  open: boolean;
  onToggle: () => void;
  header: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
}

export const AnimatedDisclosure: React.FC<AnimatedDisclosureProps> = ({
  open,
  onToggle,
  header,
  children,
  className,
  headerClassName,
  contentClassName,
}) => (
  <div className={cn('rounded-xl border border-slate-800/90 bg-slate-950/55 overflow-hidden', className)}>
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={cn(
        'w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-200 hover:text-sky-200 hover:bg-slate-900/45 transition-colors cursor-pointer',
        headerClassName
      )}
    >
      <span className="flex items-center gap-2 min-w-0 text-left">{header}</span>
      <motion.span
        animate={{ rotate: open ? 180 : 0 }}
        transition={snappySpring}
        className="shrink-0 text-slate-400"
      >
        <ChevronDown className="w-4 h-4" />
      </motion.span>
    </button>

    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="disclosure-content"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={cn('border-t border-slate-800/80', contentClassName)}>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Animated Segmented Control (sliding layoutId indicator)                     */
/* -------------------------------------------------------------------------- */
export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<SegmentedOption<T>>;
  layoutId: string;
  ariaLabel?: string;
  className?: string;
  itemClassName?: string;
  activeClassName?: string;
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  layoutId,
  ariaLabel,
  className,
  itemClassName,
  activeClassName,
  fullWidth = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-xl border border-slate-800/90 bg-slate-950/75 backdrop-blur-md',
        fullWidth && 'w-full',
        className
      )}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <motion.button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            whileTap={{ scale: 0.96 }}
            transition={snappySpring}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
              fullWidth && 'flex-1',
              active ? 'text-sky-100' : 'text-slate-400 hover:text-slate-200',
              itemClassName
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={tabSlideSpring}
                className={cn(
                  'absolute inset-0 rounded-lg bg-gradient-to-r from-sky-500/22 via-sky-500/14 to-violet-500/18 border border-sky-400/40 shadow-[0_0_18px_-8px_rgba(56,189,248,0.6)]',
                  activeClassName
                )}
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
              {opt.badge !== undefined && opt.badge !== 0 && (
                <span className="font-mono text-[10px] tabular-nums text-sky-300/90">
                  {opt.badge}
                </span>
              )}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Animated Modal Shell (backdrop fade + spring dialog / bottom sheet)         */
/* -------------------------------------------------------------------------- */
interface AnimatedModalShellProps {
  open: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
  ariaLabel?: string;
  sheetOnMobile?: boolean;
  className?: string;
}

export const AnimatedModalShell: React.FC<AnimatedModalShellProps> = ({
  open,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
  zIndexClass = 'z-50',
  ariaLabel,
  sheetOnMobile = true,
  className,
}) => {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            'fixed inset-0 flex justify-center',
            sheetOnMobile ? 'items-end md:items-center p-0 md:p-4' : 'items-center p-3 sm:p-4',
            zIndexClass
          )}
        >
          <motion.div
            key="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={gentleFade}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            aria-hidden="true"
          />
          <motion.div
            key="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={sheetOnMobile ? { opacity: 0, y: 36, scale: 0.97 } : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={sheetOnMobile ? { opacity: 0, y: 28, scale: 0.97 } : { opacity: 0, scale: 0.95, y: 8 }}
            transition={drawerSpring}
            onClick={(e) => e.stopPropagation()}
            className={cn('relative z-10 w-full', maxWidthClass, className)}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------------------------------------------------- */
/* Animated Drawer (Right slide-over on desktop, Bottom sheet on mobile)       */
/* -------------------------------------------------------------------------- */
interface AnimatedDrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabel?: string;
  zIndexClass?: string;
  widthClass?: string;
}

export const AnimatedDrawer: React.FC<AnimatedDrawerProps> = ({
  open,
  onClose,
  children,
  ariaLabel,
  zIndexClass = 'z-50',
  widthClass = 'md:w-[420px]',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className={cn('fixed inset-0 flex items-end md:items-stretch md:justify-end', zIndexClass)}>
          <motion.div
            key="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={gentleFade}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.aside
            key="drawer-desktop"
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={{ x: '100%', opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.6 }}
            transition={drawerSpring}
            className={cn(
              'hidden md:flex relative z-10 h-full flex-col border-l border-sky-400/25 bg-[#070c18]/98 backdrop-blur-xl shadow-[-20px_0_60px_-20px_rgba(0,0,0,0.85)]',
              widthClass
            )}
          >
            {children}
          </motion.aside>

          <motion.div
            key="drawer-mobile"
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={drawerSpring}
            className="md:hidden relative z-10 w-full max-h-[86dvh] flex flex-col rounded-t-3xl border-t border-sky-400/30 bg-[#070c18] shadow-[0_-20px_60px_-15px_rgba(0,0,0,0.85)] pb-safe-sheet"
          >
            <div className="w-10 h-1 rounded-full bg-slate-700/90 mx-auto mt-2.5 mb-1 shrink-0" aria-hidden="true" />
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------------------------------------------------- */
/* Spotlight Card (pointer-tracking icy-cyan edge sheen inspired by Magic UI)  */
/* -------------------------------------------------------------------------- */
interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  spotlightColor?: string;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className,
  spotlightColor = 'rgba(56, 189, 248, 0.10)',
  onMouseMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(-999);
  const mouseY = useMotionValue(-999);

  const background = useMotionTemplate`radial-gradient(360px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 70%)`;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (rect) {
      mouseX.set(e.clientX - rect.left);
      mouseY.set(e.clientY - rect.top);
    }
    onMouseMove?.(e);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        mouseX.set(-999);
        mouseY.set(-999);
      }}
      className={cn('relative overflow-hidden group/spot', className)}
      {...rest}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 group-hover/spot:opacity-100 transition-opacity duration-300"
        style={{ background }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
};
