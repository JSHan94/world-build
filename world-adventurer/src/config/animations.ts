import type { Transition, Variants } from 'framer-motion';

// Spring configurations for different animation feels
export const spring = {
  gentle: { type: 'spring', stiffness: 400, damping: 35 } as Transition,
  bouncy: { type: 'spring', stiffness: 500, damping: 30 } as Transition,
  stiff: { type: 'spring', stiffness: 600, damping: 40 } as Transition,
  instant: { type: 'spring', stiffness: 700, damping: 50 } as Transition,
};

// Duration presets in seconds
export const duration = {
  instant: 0.1,
  fast: 0.12,
  normal: 0.2,
  slow: 0.3,
};

// Easing curves (cubic-bezier values) - typed as tuples for framer-motion
export const easing = {
  easeOut: [0.0, 0.0, 0.2, 1] as [number, number, number, number],
  easeIn: [0.4, 0.0, 1, 1] as [number, number, number, number],
  easeInOut: [0.4, 0.0, 0.2, 1] as [number, number, number, number],
};

// Stagger delay presets
export const stagger = {
  fast: 0.03,
  normal: 0.05,
  slow: 0.1,
};

// Reusable animation variants
export const variants = {
  // Fade in with optional slide
  fadeIn: {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: duration.normal, ease: easing.easeOut },
    },
    exit: {
      opacity: 0,
      y: -10,
      transition: { duration: duration.fast },
    },
  } as Variants,
};
