export const AUTH_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];

export const AUTH_SPRING = {
  type: "spring" as const,
  stiffness: 400,
  damping: 30,
};

export const AUTH_TRANSITION = {
  duration: 0.28,
  ease: AUTH_EASE,
};

export const AUTH_TRANSITION_SLOW = {
  duration: 0.42,
  ease: AUTH_EASE,
};

// Store motion curves
export const STORE_EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];
export const STORE_EASE_OUT: [number, number, number, number] = [0.0, 0.0, 0.2, 1.0];

// Stagger container variants
export const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
} as const;

export const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: STORE_EASE } },
} as const;

// Fade up for sections
export const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: STORE_EASE } },
} as const;

// Scale in for cards
export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: STORE_EASE } },
} as const;
