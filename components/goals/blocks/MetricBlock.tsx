"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState, type FormEvent } from "react";

import {
  formatMetricValue,
  formatMetricWithUnit,
  metricProgress,
  parseMetricInput,
  type GoalMetric,
} from "@/lib/goals/spec";

import { SPRING, haptic } from "../accent";
import type { Face } from "../Faces";
import Burst from "./Burst";
import styles from "./blocks.module.css";

export type TrackMember = Face & {
  isYou: boolean;
  stats: { first?: number; best?: number; total: number };
};

type LogResult = { improved: boolean; reached: boolean };

const LANES = [0, -15, 15];

function placeOnTrack(members: TrackMember[], metric: GoalMetric) {
  const placed = members
    .map((member) => ({ member, progress: metricProgress(metric, member.stats) }))
    .sort((a, b) => a.progress - b.progress);
  const laneEnds = LANES.map(() => -1);
  return placed.map((item) => {
    // Faces that would overlap step into the next lane instead.
    let lane = laneEnds.findIndex((end) => item.progress - end > 0.09);
    if (lane === -1) lane = 0;
    laneEnds[lane] = item.progress;
    return { ...item, offset: item.member.isYou ? 0 : LANES[lane] };
  });
}

export default function MetricBlock({
  metric,
  members,
  canLog,
  onLog,
}: {
  metric: GoalMetric;
  members: TrackMember[];
  canLog: boolean;
  onLog?: (value: number) => Promise<LogResult>;
}) {
  const you = members.find((member) => member.isYou);
  const yourValue =
    metric.aggregate === "total" ? (you && you.stats.total > 0 ? you.stats.total : undefined) : you?.stats.best;
  const [logging, setLogging] = useState(false);
  const [celebration, setCelebration] = useState<{ key: number; reached: boolean } | null>(null);
  const placed = useMemo(() => placeOnTrack(members, metric), [members, metric]);
  const remainingLabel = toGo(metric, yourValue);

  async function submit(value: number) {
    if (!onLog) return;
    const result = await onLog(value);
    setLogging(false);
    haptic();
    if (result.improved || result.reached) {
      setCelebration({ key: Date.now(), reached: result.reached });
    }
  }

  return (
    <section className={styles.block} aria-label={metric.label}>
      <header className={styles.header}>
        <h2>{metric.label}</h2>
        <span className={styles.aside}>
          <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.flagIcon}>
            <path d="M4 14V2.5M4 3h7.2l-1.6 2.6L11.2 8H4" />
          </svg>
          {formatMetricWithUnit(metric, metric.target)}
        </span>
      </header>

      {you ? (
      <div className={styles.readout}>
        <div className={styles.value}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.strong
              key={yourValue ?? "none"}
              initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -14, filter: "blur(4px)" }}
              transition={SPRING}
              data-empty={yourValue === undefined}
            >
              {yourValue === undefined
                ? formatMetricValue(metric, 0)
                : formatMetricValue(metric, yourValue)}
            </motion.strong>
          </AnimatePresence>
          {metric.format === "number" && metric.unit ? <span className={styles.unit}>{metric.unit}</span> : null}
          {celebration ? <Burst key={celebration.key} /> : null}
          {remainingLabel && !logging ? (
            <motion.span
              key={remainingLabel}
              className={styles.remaining}
              data-reached={remainingLabel === "reached"}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              transition={SPRING}
            >
              {remainingLabel === "reached" ? (
                <svg viewBox="0 0 16 16" aria-label="Reached">
                  <path d="m4.2 8.4 2.4 2.3 5.2-5.4" />
                </svg>
              ) : (
                remainingLabel
              )}
            </motion.span>
          ) : null}
        </div>

        {canLog ? (
          <AnimatePresence mode="popLayout" initial={false}>
            {logging ? (
              <LogForm key="form" metric={metric} onCancel={() => setLogging(false)} onSubmit={submit} />
            ) : (
              <motion.button
                key="log"
                type="button"
                className={styles.logButton}
                onClick={() => setLogging(true)}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={SPRING}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M10 4.5v11M4.5 10h11" />
                </svg>
                Log
              </motion.button>
            )}
          </AnimatePresence>
        ) : null}
      </div>
      ) : null}

      <div className={styles.track} aria-hidden="true">
        <span className={styles.rail} />
        <span className={styles.finish} />
        {placed.map(({ member, progress, offset }) => (
          <motion.span
            key={member.id}
            className={styles.runner}
            data-you={member.isYou}
            initial={false}
            animate={{ left: `calc(${progress} * (100% - var(--runner-size)))`, y: offset }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
            title={member.name}
          >
            {member.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={member.imageUrl} alt="" />
            ) : (
              <span>{member.name.slice(0, 1).toUpperCase()}</span>
            )}
            {member.isYou && celebration ? <span key={celebration.key} className={styles.runnerGlint} /> : null}
          </motion.span>
        ))}
      </div>
    </section>
  );
}

/** How far is left, in the metric's own terms: "2:12 to go", "7 books to go". */
function toGo(metric: GoalMetric, value: number | undefined) {
  if (value === undefined) return null;
  const reached = metric.direction === "lower" ? value <= metric.target : value >= metric.target;
  if (reached) return "reached";
  const gap = Math.abs(metric.target - value);
  return `${formatMetricWithUnit(metric, gap)} to go`;
}

function LogForm({
  metric,
  onCancel,
  onSubmit,
}: {
  metric: GoalMetric;
  onCancel: () => void;
  onSubmit: (value: number) => Promise<void>;
}) {
  const [minutes, setMinutes] = useState("");
  const [seconds, setSeconds] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const minutesRef = useRef<HTMLInputElement>(null);
  const secondsRef = useRef<HTMLInputElement>(null);

  const raw = metric.format === "duration" ? `${minutes || "0"}:${(seconds || "0").padStart(2, "0")}` : amount;
  const value = parseMetricInput(metric, raw);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (value === null || saving) {
      setInvalid(true);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(value);
    } catch {
      setInvalid(true);
      setSaving(false);
    }
  }

  return (
    <motion.form
      className={styles.logForm}
      data-invalid={invalid}
      onSubmit={submit}
      initial={{ opacity: 0, scale: 0.94, x: 12 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.94, x: 12 }}
      transition={SPRING}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      {metric.format === "duration" ? (
        <span className={styles.durationInput}>
          <input
            ref={minutesRef}
            autoFocus
            inputMode="numeric"
            aria-label="Minutes"
            placeholder="00"
            maxLength={3}
            value={minutes}
            onChange={(event) => {
              const next = event.target.value.replace(/\D/g, "");
              setMinutes(next);
              setInvalid(false);
              if (next.length >= 2) secondsRef.current?.focus();
            }}
          />
          <span>:</span>
          <input
            ref={secondsRef}
            inputMode="numeric"
            aria-label="Seconds"
            placeholder="00"
            maxLength={2}
            value={seconds}
            onChange={(event) => {
              setSeconds(event.target.value.replace(/\D/g, ""));
              setInvalid(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !seconds) {
                event.preventDefault();
                minutesRef.current?.focus();
              }
            }}
          />
        </span>
      ) : (
        <input
          autoFocus
          className={styles.amountInput}
          inputMode="decimal"
          aria-label={metric.label}
          placeholder="0"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value.replace(/[^\d.,]/g, ""));
            setInvalid(false);
          }}
        />
      )}
      <button type="button" className={styles.formCancel} aria-label="Cancel" onClick={onCancel}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m6 6 8 8M14 6l-8 8" />
        </svg>
      </button>
      <button type="submit" className={styles.formSave} aria-label="Save" disabled={saving}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m5 10.4 3.2 3.1L15 6.6" />
        </svg>
      </button>
    </motion.form>
  );
}
