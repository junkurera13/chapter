"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { daysLeft } from "@/lib/goals/spec";

import { SPRING, accentStyle, haptic, riseIn } from "./accent";
import CadenceBlock from "./blocks/CadenceBlock";
import ChatBlock from "./blocks/ChatBlock";
import MetricBlock from "./blocks/MetricBlock";
import MilestonesBlock from "./blocks/MilestonesBlock";
import Burst from "./blocks/Burst";
import Faces, { type Face } from "./Faces";
import Orb from "./Orb";
import type { RoomData, RoomMessage } from "./types";
import styles from "./RoomView.module.css";
import ui from "./ui.module.css";

export type RoomActions = {
  back: () => void;
  join: () => Promise<unknown>;
  leave: () => Promise<unknown>;
  remix: () => void;
  logMetric: (value: number) => Promise<{ improved: boolean; reached: boolean }>;
  toggleCheckIn: (dayKey: string) => Promise<unknown>;
  toggleMilestone: (index: number) => Promise<unknown>;
  send: (body: string) => Promise<unknown>;
};

export default function RoomView({
  room,
  messages,
  actions,
}: {
  room: RoomData;
  messages: RoomMessage[] | null | undefined;
  actions: RoomActions;
}) {
  const [joining, setJoining] = useState(false);
  const [joinedAt, setJoinedAt] = useState<number | null>(null);
  const [glint, setGlint] = useState(0);

  const people = useMemo(() => {
    const map = new Map<string, Face>();
    for (const member of room.members) {
      map.set(member.id, { id: member.id, name: member.name, imageUrl: member.imageUrl });
    }
    return map;
  }, [room.members]);
  const youId = room.members.find((member) => member.isYou)?.id ?? null;
  const todayFaces = room.todayCheckInIds.flatMap((id) => {
    const face = people.get(id);
    return face ? [face] : [];
  });
  // You lead your own face stack once you're in.
  const faces = [...room.members].sort((a, b) => Number(b.isYou) - Number(a.isYou));
  const remaining = daysLeft(room.endsAt);

  async function join() {
    if (joining) return;
    setJoining(true);
    try {
      await actions.join();
      haptic();
      setJoinedAt(Date.now());
      setGlint((value) => value + 1);
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className={styles.room} style={accentStyle(room.accent)} data-guest={!room.isMember}>
      <div className={styles.atmosphere} aria-hidden="true" />

      <div className={styles.topBar}>
        <button type="button" className={ui.round} aria-label="Back" onClick={actions.back}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 4.5 6.5 10l5.5 5.5" />
          </svg>
        </button>
        <RoomMenu isMember={room.isMember} onRemix={actions.remix} onLeave={actions.leave} />
      </div>

      <motion.main
        className={styles.column}
        initial="hidden"
        animate="shown"
        transition={{ staggerChildren: 0.06, delayChildren: 0.04 }}
      >
        <motion.div
          className={styles.heroOrb}
          variants={{
            hidden: { opacity: 0, scale: 0.6, filter: "blur(8px)" },
            shown: { opacity: 1, scale: 1, filter: "blur(0px)", transition: SPRING },
          }}
        >
          <Orb accent={room.accent} size={92} breathing glint={glint} />
        </motion.div>

        <motion.h1 variants={riseIn}>{room.title}</motion.h1>
        <motion.p className={styles.goal} variants={riseIn}>
          {room.goal}
        </motion.p>

        <motion.div className={styles.meta} variants={riseIn}>
          <span className={styles.metaFaces}>
            <Faces faces={faces} count={room.memberCount} size={26} max={5} />
            {joinedAt ? <Burst key={joinedAt} /> : null}
          </span>
          <span className={styles.metaDot} aria-hidden="true" />
          <span>{remaining > 0 ? `${remaining} ${remaining === 1 ? "day" : "days"} left` : "Finished"}</span>
          {room.remixOf ? (
            <>
              <span className={styles.metaDot} aria-hidden="true" />
              <Link href={`/app/c/${room.remixOf._id}`} className={styles.metaLink}>
                from {room.remixOf.title}
              </Link>
            </>
          ) : null}
        </motion.div>

        <div className={styles.blocks}>
          {room.metric ? (
            <motion.div variants={riseIn}>
              <MetricBlock
                metric={room.metric}
                members={room.members}
                canLog={room.isMember}
                onLog={actions.logMetric}
              />
            </motion.div>
          ) : null}
          {room.cadence ? (
            <motion.div variants={riseIn}>
              <CadenceBlock
                cadence={room.cadence}
                myDayKeys={room.myWeekDayKeys}
                todayFaces={todayFaces}
                canCheck={room.isMember}
                onToggle={actions.toggleCheckIn}
              />
            </motion.div>
          ) : null}
          {room.milestones.length > 0 ? (
            <motion.div variants={riseIn}>
              <MilestonesBlock
                milestones={room.milestones}
                marks={room.milestoneMarks}
                people={people}
                youId={youId}
                canToggle={room.isMember}
                onToggle={actions.toggleMilestone}
              />
            </motion.div>
          ) : null}
          <motion.div variants={riseIn}>
            <ChatBlock messages={room.isMember ? messages : null} onSend={actions.send} onJoin={() => void join()} />
          </motion.div>
        </div>
      </motion.main>

      <AnimatePresence>
        {!room.isMember ? (
          <motion.div
            className={styles.joinBar}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9, filter: "blur(4px)" }}
            transition={{ ...SPRING, delay: 0.25 }}
          >
            <button type="button" className={`${ui.candy} ${styles.join}`} onClick={() => void join()} disabled={joining}>
              Join
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function RoomMenu({
  isMember,
  onRemix,
  onLeave,
}: {
  isMember: boolean;
  onRemix: () => void;
  onLeave: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 900);
    } catch {
      setOpen(false);
    }
  }

  return (
    <div className={styles.menuRoot} ref={rootRef}>
      <button
        type="button"
        className={ui.round}
        aria-label="More"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="10" r="1.5" />
          <circle cx="10" cy="10" r="1.5" />
          <circle cx="15" cy="10" r="1.5" />
        </svg>
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            className={styles.menu}
            role="menu"
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }}
            transition={SPRING}
          >
            <button type="button" role="menuitem" onClick={onRemix}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 7h9.5a3 3 0 0 1 0 6H9M6.5 4.5 4 7l2.5 2.5" />
              </svg>
              Remix
            </button>
            <button type="button" role="menuitem" onClick={() => void copyLink()}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                {copied ? (
                  <path d="m5 10.4 3.2 3.1L15 6.6" />
                ) : (
                  <path d="M8.5 11.5 11.5 8.5M9 5.8l1.2-1.2a3 3 0 0 1 4.2 4.2L13.2 10M11 14.2l-1.2 1.2a3 3 0 0 1-4.2-4.2L6.8 10" />
                )}
              </svg>
              {copied ? "Copied" : "Copy link"}
            </button>
            {isMember ? (
              <button
                type="button"
                role="menuitem"
                data-tone="danger"
                onClick={() => {
                  setOpen(false);
                  void onLeave();
                }}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M11.5 5.5V4.6a1.1 1.1 0 0 0-1.1-1.1H5.6a1.1 1.1 0 0 0-1.1 1.1v10.8a1.1 1.1 0 0 0 1.1 1.1h4.8a1.1 1.1 0 0 0 1.1-1.1v-.9M8.5 10h8M14 7.5l2.5 2.5-2.5 2.5" />
                </svg>
                Leave
              </button>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
