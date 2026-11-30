"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";

import { GOAL_ACCENTS, type GoalAccent, type GoalSpec } from "@/lib/goals/spec";

import { EASE_OUT, SPRING, accentStyle, haptic, riseIn } from "./accent";
import CadenceBlock from "./blocks/CadenceBlock";
import MetricBlock from "./blocks/MetricBlock";
import MilestonesBlock from "./blocks/MilestonesBlock";
import Faces, { type Face } from "./Faces";
import Orb from "./Orb";
import type { ChapterCardData } from "./types";
import styles from "./MakeView.module.css";
import ui from "./ui.module.css";

const EXAMPLES = [
  "Run a 5K under 30 minutes",
  "Read 12 books this year",
  "Do my first pull-up",
  "Save $5,000 by summer",
  "Learn 500 Japanese words",
  "Meditate every morning",
];

type Stage = "write" | "composing" | "preview";

export default function MakeView({
  you,
  matches,
  remix,
  onDraftChange,
  onClearRemix,
  compose,
  start,
}: {
  you: Face;
  matches: ChapterCardData[] | undefined;
  remix: { title: string; goal: string; accent: GoalAccent } | null;
  onDraftChange: (draft: string) => void;
  onClearRemix: () => void;
  compose: (prompt: string) => Promise<GoalSpec>;
  start: (spec: GoalSpec) => Promise<void>;
}) {
  const [stage, setStage] = useState<Stage>("write");
  const [draft, setDraft] = useState("");
  const [spec, setSpec] = useState<GoalSpec | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const ready = draft.trim().length >= 3;

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "0px";
    input.style.height = `${input.scrollHeight}px`;
  }, [draft, stage]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!ready || stage !== "write") return;
    setError(null);
    setStage("composing");
    haptic();
    try {
      const composed = await compose(draft.trim());
      setSpec(composed);
      setStage("preview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That one didn't come together.");
      setStage("write");
    }
  }

  async function begin() {
    if (!spec || starting) return;
    const title = spec.title.trim();
    if (!title) return;
    setStarting(true);
    setError(null);
    try {
      haptic();
      await start({ ...spec, title });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That didn't start. Try again?");
      setStarting(false);
    }
  }

  const accent: GoalAccent = spec?.accent ?? remix?.accent ?? "raspberry";
  const showMatches = stage === "write" && ready && matches && matches.length > 0;

  return (
    <div className={styles.view} style={accentStyle(accent)} data-stage={stage}>
      <div className={styles.atmosphere} aria-hidden="true" />

      <AnimatePresence>
        {stage === "preview" ? (
          <motion.button
            type="button"
            className={`${ui.round} ${styles.back}`}
            aria-label="Back"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={SPRING}
            onClick={() => {
              setStage("write");
              setError(null);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 4.5 6.5 10l5.5 5.5" />
            </svg>
          </motion.button>
        ) : null}
      </AnimatePresence>

      <div className={styles.column}>
        <div className={styles.orbStage}>
          <AnimatePresence initial={false}>
            <motion.span
              key={accent}
              className={styles.orbLayer}
              initial={{ opacity: 0, scale: 0.86 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.08 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
            >
              <Orb accent={accent} size={stage === "preview" ? 88 : 68} breathing={stage !== "composing"} />
            </motion.span>
          </AnimatePresence>
          {stage === "composing" ? (
            <span className={styles.ripples} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          ) : null}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {stage !== "preview" ? (
            <motion.form
              key="write"
              className={styles.writer}
              onSubmit={submit}
              initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
              transition={{ duration: 0.36, ease: EASE_OUT }}
            >
              <AnimatePresence>
                {remix ? (
                  <motion.button
                    type="button"
                    className={styles.remixChip}
                    onClick={onClearRemix}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={SPRING}
                    aria-label={`Stop remixing ${remix.title}`}
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M4 7h9.5a3 3 0 0 1 0 6H9M6.5 4.5 4 7l2.5 2.5" />
                    </svg>
                    {remix.title}
                    <span aria-hidden="true">×</span>
                  </motion.button>
                ) : null}
              </AnimatePresence>

              <div className={styles.field}>
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  autoFocus
                  disabled={stage === "composing"}
                  aria-label="What do you want to do?"
                  maxLength={400}
                  enterKeyHint="go"
                  onChange={(event) => {
                    setDraft(event.target.value);
                    setError(null);
                    onDraftChange(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void submit();
                    }
                  }}
                />
                {draft.length === 0 ? (
                  <Placeholder text={remix ? ["What would you change?"] : EXAMPLES} />
                ) : null}
              </div>

              <div className={styles.submitSlot}>
                <AnimatePresence>
                  {ready && stage === "write" ? (
                    <motion.button
                      type="submit"
                      className={styles.go}
                      aria-label="Make it"
                      initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      transition={SPRING}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M4.5 10h11M10.5 5l5 5-5 5" />
                      </svg>
                    </motion.button>
                  ) : null}
                </AnimatePresence>
              </div>

              {error ? (
                <motion.p className={styles.error} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  {error}
                </motion.p>
              ) : null}

              {stage === "composing" ? <Assembling /> : null}

              <AnimatePresence>
                {showMatches ? (
                  <motion.ul
                    className={styles.matches}
                    initial="hidden"
                    animate="shown"
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={{ staggerChildren: 0.05 }}
                  >
                    {matches.slice(0, 3).map((match) => (
                      <motion.li key={match._id} variants={riseIn} layout="position">
                        <Link href={`/app/c/${match._id}`} className={styles.match} style={accentStyle(match.accent)}>
                          <Orb accent={match.accent} size={34} />
                          <span className={styles.matchTitle}>{match.title}</span>
                          <Faces faces={match.faces} count={match.memberCount} size={22} max={3} />
                          <span className={styles.matchAction}>{match.isMember ? "Open" : "Join"}</span>
                        </Link>
                      </motion.li>
                    ))}
                  </motion.ul>
                ) : null}
              </AnimatePresence>
            </motion.form>
          ) : spec ? (
            <motion.div
              key="preview"
              className={styles.preview}
              initial="hidden"
              animate="shown"
              transition={{ staggerChildren: 0.07, delayChildren: 0.05 }}
            >
              <motion.input
                variants={riseIn}
                className={styles.title}
                value={spec.title}
                aria-label="Name"
                maxLength={40}
                onChange={(event) => setSpec({ ...spec, title: event.target.value })}
              />
              <motion.p variants={riseIn} className={styles.goal}>
                {spec.goal}
              </motion.p>

              <motion.div variants={riseIn} className={styles.accents} role="radiogroup" aria-label="Colour">
                {GOAL_ACCENTS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={spec.accent === option}
                    aria-label={option}
                    className={styles.accentOption}
                    onClick={() => {
                      haptic();
                      setSpec({ ...spec, accent: option });
                    }}
                  >
                    <Orb accent={option} size={22} />
                  </button>
                ))}
              </motion.div>

              <motion.div variants={riseIn}>
                <button
                  type="button"
                  className={`${ui.candy} ${styles.start}`}
                  onClick={() => void begin()}
                  disabled={starting || !spec.title.trim()}
                >
                  {starting ? "Starting" : "Start"}
                </button>
              </motion.div>
              {error ? <p className={styles.error} role="alert">{error}</p> : null}

              <div className={styles.previewBlocks} aria-label="Inside this chapter" inert>
                {spec.metric ? (
                  <motion.div variants={riseIn}>
                    <MetricBlock
                      metric={spec.metric}
                      members={[{ ...you, isYou: true, stats: { total: 0 } }]}
                      canLog={false}
                    />
                  </motion.div>
                ) : null}
                {spec.cadence ? (
                  <motion.div variants={riseIn}>
                    <CadenceBlock cadence={spec.cadence} myDayKeys={[]} todayFaces={[]} canCheck={false} />
                  </motion.div>
                ) : null}
                {spec.milestones.length > 0 ? (
                  <motion.div variants={riseIn}>
                    <MilestonesBlock
                      milestones={spec.milestones}
                      marks={[]}
                      people={new Map()}
                      youId={null}
                      canToggle={false}
                    />
                  </motion.div>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Examples drift through the empty field instead of a static hint. */
function Placeholder({ text }: { text: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (text.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % text.length), 2800);
    return () => window.clearInterval(timer);
  }, [text.length]);

  return (
    <span className={styles.placeholder} aria-hidden="true">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={index}
          initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -14, filter: "blur(6px)" }}
          transition={{ duration: 0.6, ease: EASE_OUT }}
        >
          {text[index % text.length]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Block silhouettes settling into place while the chapter is composed. */
function Assembling() {
  return (
    <div className={styles.assembling} role="status" aria-label="Making your chapter">
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          data-shape={index}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING, delay: 0.25 + index * 0.22 }}
        />
      ))}
    </div>
  );
}
