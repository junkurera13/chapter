"use client";

import { motion } from "framer-motion";
import Link from "next/link";

import { accentStyle, riseIn } from "./accent";
import Faces from "./Faces";
import Orb from "./Orb";
import type { ChapterCardData } from "./types";
import styles from "./ChapterCard.module.css";

export default function ChapterCard({
  chapter,
  href,
}: {
  chapter: ChapterCardData;
  href: string;
}) {
  return (
    <motion.div variants={riseIn} layout="position">
      <Link
        href={href}
        className={styles.card}
        style={accentStyle(chapter.accent)}
        data-member={chapter.isMember}
      >
        <span className={styles.atmosphere} aria-hidden="true" />
        <Orb accent={chapter.accent} size={52} className={styles.orb} />
        <h2>{chapter.title}</h2>
        <p>{chapter.goal}</p>
        <span className={styles.footer}>
          <Faces faces={chapter.faces} count={chapter.memberCount} size={24} />
          {chapter.isMember ? (
            <span className={styles.joined} aria-label="You're in">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m4.2 8.4 2.4 2.3 5.2-5.4" />
              </svg>
            </span>
          ) : null}
        </span>
      </Link>
    </motion.div>
  );
}
