export const SMOOTH_EASE = [0.22, 1, 0.36, 1];

export const SCROLL_VIEWPORT = {
  once: true,
  amount: 0.14,
};

export const revealUp = (delay = 0, distance = 22) => ({
  initial: { opacity: 0, y: distance },
  whileInView: { opacity: 1, y: 0 },
  viewport: SCROLL_VIEWPORT,
  transition: { duration: 0.55, delay, ease: SMOOTH_EASE },
});

export const revealSide = (direction = "left", delay = 0, distance = 24) => ({
  initial: { opacity: 0, x: direction === "left" ? -distance : distance },
  whileInView: { opacity: 1, x: 0 },
  viewport: SCROLL_VIEWPORT,
  transition: { duration: 0.55, delay, ease: SMOOTH_EASE },
});

export const revealScale = (delay = 0, from = 0.95) => ({
  initial: { opacity: 0, scale: from, y: 16 },
  whileInView: { opacity: 1, scale: 1, y: 0 },
  viewport: SCROLL_VIEWPORT,
  transition: { duration: 0.55, delay, ease: SMOOTH_EASE },
});

export const staggerContainer = (stagger = 0.07, delayChildren = 0.05) => ({
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: stagger,
      delayChildren,
    },
  },
});

export const staggerItem = (distance = 18) => ({
  hidden: { opacity: 0, y: distance },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.48, ease: SMOOTH_EASE },
  },
});
