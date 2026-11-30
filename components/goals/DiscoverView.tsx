"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRef } from "react";

import ChapterLoadingMark from "@/components/chapter-loading-mark";

import ChapterCard from "./ChapterCard";
import Orb from "./Orb";
import type { ChapterCardData } from "./types";
import styles from "./DiscoverView.module.css";
import ui from "./ui.module.css";

export default function DiscoverView({
  cards,
  search,
  onSearch,
  onMake,
}: {
  cards: ChapterCardData[] | undefined;
  search: string;
  onSearch: (value: string) => void;
  onMake: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const searching = search.trim().length > 0;

  return (
    <div className={styles.view}>
      <div className={styles.searchBar}>
        <label className={styles.search} data-filled={searching}>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <circle cx="8.7" cy="8.7" r="4.7" />
            <path d="m12.2 12.2 3.8 3.8" />
          </svg>
          <input
            ref={inputRef}
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search"
            aria-label="Search chapters"
            enterKeyHint="search"
          />
          <AnimatePresence>
            {searching ? (
              <motion.button
                type="button"
                aria-label="Clear search"
                className={styles.clear}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.16 }}
                onClick={() => {
                  onSearch("");
                  inputRef.current?.focus();
                }}
              >
                ×
              </motion.button>
            ) : null}
          </AnimatePresence>
        </label>
      </div>

      {cards === undefined ? (
        <div className={styles.loading}>
          <ChapterLoadingMark label="Opening Discover" />
        </div>
      ) : cards.length === 0 ? (
        <motion.section
          className={ui.empty}
          initial="hidden"
          animate="shown"
          transition={{ staggerChildren: 0.05 }}
        >
          <motion.div className={ui.emptyOrbs} variants={{ hidden: { opacity: 0, scale: 0.8 }, shown: { opacity: 1, scale: 1 } }}>
            <Orb accent="sea" size={52} breathing />
            <Orb accent="raspberry" size={52} breathing />
          </motion.div>
          <motion.h1 variants={{ hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0 } }}>
            {searching ? "Nothing like that yet." : "Nothing here yet."}
          </motion.h1>
          <motion.button
            type="button"
            className={ui.dark}
            onClick={onMake}
            variants={{ hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0 } }}
          >
            Start one
          </motion.button>
        </motion.section>
      ) : (
        <motion.div
          key={searching ? "results" : "all"}
          className={styles.grid}
          initial="hidden"
          animate="shown"
          transition={{ staggerChildren: 0.04 }}
        >
          {cards.map((card) => (
            <ChapterCard key={card._id} chapter={card} href={`/app/c/${card._id}`} />
          ))}
        </motion.div>
      )}
    </div>
  );
}
