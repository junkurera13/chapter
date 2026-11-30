"use client";

import { AnimatePresence, motion } from "framer-motion";

import { SPRING } from "./accent";
import styles from "./ui.module.css";

export type Face = { id: string; name: string; imageUrl: string | null };

/** Overlapping faces; new arrivals pop into the stack. */
export default function Faces({
  faces,
  size = 24,
  max = 4,
  count,
}: {
  faces: Face[];
  size?: number;
  max?: number;
  /** Shown after the stack. Pass the full member count. */
  count?: number;
}) {
  const shown = faces.slice(0, max);
  return (
    <span className={styles.faces} style={{ "--face-size": `${size}px` } as React.CSSProperties}>
      <span className={styles.faceStack}>
        <AnimatePresence initial={false}>
          {shown.map((face) => (
            <motion.span
              layout
              key={face.id}
              className={styles.face}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={SPRING}
              title={face.name}
            >
              {face.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={face.imageUrl} alt="" />
              ) : (
                <span>{face.name.slice(0, 1).toUpperCase()}</span>
              )}
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
      {count !== undefined ? (
        <motion.span
          key={count}
          className={styles.faceCount}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING}
        >
          {count}
        </motion.span>
      ) : null}
    </span>
  );
}
