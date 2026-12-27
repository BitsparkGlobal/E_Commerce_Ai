export const MOTION_DURATION = {
  fast: 0.15,
  normal: 0.25,
  smooth: 0.35,
  page: 0.45,
} as const;

export const MOTION_EASE = {
  standard: [0.22, 1, 0.36, 1] as const,
  entrance: [0.16, 1, 0.3, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
  spring: { type: 'spring' as const, stiffness: 320, damping: 28, mass: 0.9 },
  button: { type: 'spring' as const, stiffness: 450, damping: 30 },
};
