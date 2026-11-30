import type { CSSProperties } from "react";

import type { GoalAccent } from "@/lib/goals/spec";

import { accentStyle } from "./accent";
import styles from "./Orb.module.css";

/**
 * The chapter's object. Same glass material as the orbs in the rest of
 * Chapter, tinted by the chapter's accent.
 */
export default function Orb({
  accent,
  size = 48,
  breathing = false,
  glint = 0,
  className,
}: {
  accent?: GoalAccent;
  size?: number;
  breathing?: boolean;
  /** Change this number to sweep a highlight across the orb once. */
  glint?: number;
  className?: string;
}) {
  return (
    <span
      className={`${styles.orb}${className ? ` ${className}` : ""}`}
      data-breathing={breathing}
      aria-hidden="true"
      style={
        {
          ...(accent ? accentStyle(accent) : null),
          "--orb-size": `${size}px`,
        } as CSSProperties
      }
    >
      {glint > 0 ? <span key={glint} className={styles.glint} /> : null}
    </span>
  );
}
