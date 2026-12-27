export const ADMIN_MOTION_DURATION = {
  micro: 0.14,
  hover: 0.18,
  dropdown: 0.2,
  sidebar: 0.3,
  drawer: 0.32,
  page: 0.32,
  chart: 0.75,
} as const;

export const ADMIN_MOTION_EASE = {
  standard: [0.22, 1, 0.36, 1] as const,
  spring: { type: 'spring' as const, stiffness: 380, damping: 32, mass: 0.8 },
  pill: { type: 'spring' as const, stiffness: 460, damping: 34 },
} as const;

export const ADMIN_MOTION_PRESETS = {
  fadeIn: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: ADMIN_MOTION_DURATION.micro },
  },
  slideUp: {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 6 },
    transition: { duration: ADMIN_MOTION_DURATION.page, ease: ADMIN_MOTION_EASE.standard },
  },
  scaleIn: {
    initial: { opacity: 0, scale: 0.96 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.97 },
    transition: { duration: ADMIN_MOTION_DURATION.dropdown, ease: ADMIN_MOTION_EASE.standard },
  },
  cardEntrance: (index: number) => ({
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: ADMIN_MOTION_DURATION.page,
      delay: Math.min(index * 0.04, 0.28),
      ease: ADMIN_MOTION_EASE.standard,
    },
  }),
  drawerLeft: {
    initial: { x: '-100%' },
    animate: { x: 0 },
    exit: { x: '-100%' },
    transition: { duration: ADMIN_MOTION_DURATION.drawer, ease: ADMIN_MOTION_EASE.standard },
  },
  drawerRight: {
    initial: { x: '100%' },
    animate: { x: 0 },
    exit: { x: '100%' },
    transition: { duration: ADMIN_MOTION_DURATION.drawer, ease: ADMIN_MOTION_EASE.standard },
  },
};
