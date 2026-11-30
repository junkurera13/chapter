import type { CSSProperties } from "react";

import { ACCENT_PALETTES, type GoalAccent } from "@/lib/goals/spec";

/**
 * Every goal surface reads its colour from three custom properties, so one
 * chapter can recolour its orb, candy buttons and atmosphere at once.
 */
export function accentStyle(accent: GoalAccent): CSSProperties {
  const [light, mid, dark] = ACCENT_PALETTES[accent];
  return {
    "--accent-light": light,
    "--accent-mid": mid,
    "--accent-dark": dark,
  } as CSSProperties;
}

export const SPRING = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } as const;
export const SOFT_SPRING = { type: "spring", stiffness: 210, damping: 26 } as const;
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** The blur-up entrance Chapter uses for text, as a framer variant pair. */
export const riseIn = {
  hidden: { opacity: 0, y: 12, filter: "blur(3px)" },
  shown: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.56, ease: EASE_OUT },
  },
} as const;

export function haptic() {
  try {
    navigator.vibrate?.(8);
  } catch {
    // Haptics are a nicety; some browsers refuse them outright.
  }
}
