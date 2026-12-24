import type { Transition, Variants } from 'motion/react';

/**
 * Shared spring & easing curves inspired by Motion Primitives & Animate UI.
 * Ordinary UI feedback stays crisp (<= 200ms perceived settle).
 */
export const snappySpring: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 32,
  mass: 0.85,
};

export const smoothSpring: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.9,
};

export const drawerSpring: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 34,
  mass: 0.95,
};

export const tabSlideSpring: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 32,
  mass: 0.85,
};

export const gentleFade: Transition = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
};

export const panelRevealVariants: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    y: 6,
    scale: 0.985,
    transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
  },
};

export const popoverVariants: Variants = {
  hidden: { opacity: 0, y: -4, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: snappySpring,
  },
  exit: {
    opacity: 0,
    y: -4,
    scale: 0.96,
    transition: { duration: 0.12, ease: [0.4, 0, 1, 1] },
  },
};
