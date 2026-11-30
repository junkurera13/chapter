"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import { haptic } from "../accent";
import Faces, { type Face } from "../Faces";
import styles from "./blocks.module.css";

export default function MilestonesBlock({
  milestones,
  marks,
  people,
  youId,
  canToggle,
  onToggle,
}: {
  milestones: string[];
  marks: { accountId: string; index: number }[];
  people: Map<string, Face>;
  youId: string | null;
  canToggle: boolean;
  onToggle?: (index: number) => Promise<unknown>;
}) {
  const [pending, setPending] = useState<Record<number, boolean>>({});
  const mine = new Set(marks.filter((mark) => mark.accountId === youId).map((mark) => mark.index));
  const isDone = (index: number) => pending[index] ?? mine.has(index);
  const doneCount = milestones.filter((_, index) => isDone(index)).length;

  async function toggle(index: number) {
    if (!onToggle) return;
    haptic();
    setPending((current) => ({ ...current, [index]: !isDone(index) }));
    try {
      await onToggle(index);
    } finally {
      setPending((current) => {
        const rest = { ...current };
        delete rest[index];
        return rest;
      });
    }
  }

  return (
    <section className={styles.block} aria-label="Milestones">
      <header className={styles.header}>
        <h2>Milestones</h2>
        <span className={styles.aside}>
          {doneCount} of {milestones.length}
        </span>
      </header>
      <ol className={styles.milestones}>
        {milestones.map((label, index) => {
          const done = isDone(index);
          const faces = marks
            .filter((mark) => mark.index === index)
            .flatMap((mark) => {
              const face = people.get(mark.accountId);
              return face ? [face] : [];
            });
          return (
            <li key={index}>
              <button
                type="button"
                className={styles.milestone}
                data-done={done}
                disabled={!canToggle}
                aria-pressed={done}
                onClick={() => void toggle(index)}
              >
                <span className={styles.check}>
                  <motion.span
                    className={styles.checkFill}
                    initial={false}
                    animate={{ scale: done ? 1 : 0 }}
                    transition={{ type: "spring", stiffness: 520, damping: 28 }}
                  />
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <motion.path
                      d="m5.5 10.4 3 2.9 6-6.3"
                      initial={false}
                      animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1], delay: done ? 0.06 : 0 }}
                    />
                  </svg>
                </span>
                <span className={styles.milestoneLabel}>{label}</span>
                {faces.length > 0 ? <Faces faces={faces} size={20} max={3} /> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
