"use client";

import { motion } from "framer-motion";
import Link from "next/link";

import ChapterLoadingMark from "@/components/chapter-loading-mark";
import { currentWeekDays, daysLeft, metricProgress } from "@/lib/goals/spec";

import { accentStyle, riseIn } from "./accent";
import Orb from "./Orb";
import type { MineRowData } from "./types";
import styles from "./MineView.module.css";
import ui from "./ui.module.css";

export default function MineView({
  rows,
  onDiscover,
}: {
  rows: MineRowData[] | undefined;
  onDiscover: () => void;
}) {
  if (rows === undefined) {
    return (
      <div className={styles.loading}>
        <ChapterLoadingMark label="Opening your chapters" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <motion.section className={ui.empty} initial="hidden" animate="shown" transition={{ staggerChildren: 0.05 }}>
        <motion.div className={ui.emptyOrbs} variants={{ hidden: { opacity: 0, scale: 0.8 }, shown: { opacity: 1, scale: 1 } }}>
          <Orb accent="honey" size={52} breathing />
          <Orb accent="lilac" size={52} breathing />
        </motion.div>
        <motion.h1 variants={riseIn}>Nothing yet.</motion.h1>
        <motion.button type="button" className={ui.dark} onClick={onDiscover} variants={riseIn}>
          Find one
        </motion.button>
      </motion.section>
    );
  }

  const week = currentWeekDays();

  return (
    <motion.ul className={styles.list} initial="hidden" animate="shown" transition={{ staggerChildren: 0.05 }}>
      {rows.map((row) => {
        const progress = row.metric ? metricProgress(row.metric, row.stats) : null;
        const done = new Set(row.weekDayKeys);
        const remaining = daysLeft(row.endsAt);
        return (
          <motion.li key={row._id} variants={riseIn} layout="position">
            <Link href={`/app/c/${row._id}`} className={styles.row} style={accentStyle(row.accent)}>
              <span className={styles.orbWrap}>
                <Orb accent={row.accent} size={46} />
                {progress !== null ? <Ring progress={progress} /> : null}
              </span>
              <span className={styles.text}>
                <strong>{row.title}</strong>
                <span>{remaining > 0 ? `${remaining} ${remaining === 1 ? "day" : "days"} left` : "Finished"}</span>
              </span>
              {row.cadence ? (
                <span className={styles.week} aria-label={`${done.size} of ${row.cadence.perWeek} this week`}>
                  {week.map((day) => (
                    <span
                      key={day.key}
                      data-checked={done.has(day.key)}
                      data-today={day.isToday}
                    />
                  ))}
                </span>
              ) : null}
              <svg className={styles.chevron} viewBox="0 0 20 20" aria-hidden="true">
                <path d="m8 5 5 5-5 5" />
              </svg>
            </Link>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}

function Ring({ progress }: { progress: number }) {
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg className={styles.ring} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r={radius} className={styles.ringTrack} />
      <motion.circle
        cx="32"
        cy="32"
        r={radius}
        className={styles.ringValue}
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: circumference * (1 - progress) }}
        transition={{ type: "spring", stiffness: 60, damping: 18, delay: 0.2 }}
      />
    </svg>
  );
}
