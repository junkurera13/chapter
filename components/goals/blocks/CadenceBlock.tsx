"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import { currentWeekDays, type GoalCadence } from "@/lib/goals/spec";

import { SPRING, haptic } from "../accent";
import Faces, { type Face } from "../Faces";
import styles from "./blocks.module.css";

export default function CadenceBlock({
  cadence,
  myDayKeys,
  todayFaces,
  canCheck,
  onToggle,
}: {
  cadence: GoalCadence;
  myDayKeys: string[];
  todayFaces: Face[];
  canCheck: boolean;
  onToggle?: (dayKey: string) => Promise<unknown>;
}) {
  const [week] = useState(() => currentWeekDays());
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const done = new Set(myDayKeys);
  for (const [key, checked] of Object.entries(pending)) {
    if (checked) done.add(key);
    else done.delete(key);
  }
  const count = week.filter((day) => done.has(day.key)).length;
  const complete = count >= cadence.perWeek;

  async function toggle(dayKey: string) {
    if (!onToggle) return;
    const next = !done.has(dayKey);
    haptic();
    setPending((current) => ({ ...current, [dayKey]: next }));
    try {
      await onToggle(dayKey);
    } finally {
      setPending((current) => {
        const rest = { ...current };
        delete rest[dayKey];
        return rest;
      });
    }
  }

  return (
    <section className={styles.block} aria-label="This week">
      <header className={styles.header}>
        <h2>
          {cadence.perWeek} {cadence.noun} a week
        </h2>
        <motion.span
          key={count}
          className={styles.aside}
          data-complete={complete}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING}
        >
          {count} of {cadence.perWeek}
        </motion.span>
      </header>

      <div className={styles.week}>
        {week.map((day) => {
          const checked = done.has(day.key);
          const interactive = canCheck && day.isToday;
          return (
            <button
              key={day.key}
              type="button"
              className={styles.day}
              data-checked={checked}
              data-today={day.isToday}
              data-future={day.isFuture}
              disabled={!interactive}
              aria-pressed={checked}
              aria-label={day.isToday ? (checked ? "Undo today's check-in" : "Check in today") : undefined}
              onClick={() => void toggle(day.key)}
            >
              <motion.span
                className={styles.dayFill}
                initial={false}
                animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 26 }}
              />
              {checked && day.isToday ? <span key={`ring-${day.key}`} className={styles.dayRing} /> : null}
              <span className={styles.dayLetter}>{day.letter}</span>
            </button>
          );
        })}
      </div>

      {todayFaces.length > 0 ? (
        <div className={styles.today}>
          <Faces faces={todayFaces} size={22} max={6} />
          <span>today</span>
        </div>
      ) : null}
    </section>
  );
}
