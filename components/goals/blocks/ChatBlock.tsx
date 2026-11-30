"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState, type FormEvent } from "react";

import { SPRING } from "../accent";
import type { RoomMessage } from "../types";
import styles from "./blocks.module.css";

const GROUP_WINDOW_MS = 5 * 60_000;

export default function ChatBlock({
  messages,
  onSend,
  onJoin,
}: {
  /** null when the viewer is outside the chapter. */
  messages: RoomMessage[] | null | undefined;
  onSend?: (body: string) => Promise<unknown>;
  onJoin?: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending || !onSend) return;
    setSending(true);
    setDraft("");
    try {
      await onSend(body);
    } catch {
      setDraft(body);
    } finally {
      setSending(false);
    }
  }

  if (messages === null) {
    return (
      <section className={`${styles.block} ${styles.chatLocked}`} aria-label="Chat">
        <div className={styles.ghosts} aria-hidden="true">
          <span data-side="left" style={{ width: "58%" }} />
          <span data-side="right" style={{ width: "42%" }} />
          <span data-side="left" style={{ width: "66%" }} />
          <span data-side="right" style={{ width: "34%" }} />
        </div>
        <button type="button" className={styles.lockedJoin} onClick={onJoin}>
          Join to talk
        </button>
      </section>
    );
  }

  return (
    <section className={`${styles.block} ${styles.chat}`} aria-label="Chat">
      <ol className={styles.messages} aria-live="polite">
        <AnimatePresence initial={false}>
          {(messages ?? []).map((message, index, all) => {
            const previous = all[index - 1];
            if (message.kind === "event") {
              return (
                <motion.li
                  key={message._id}
                  layout="position"
                  className={styles.event}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={SPRING}
                >
                  <span className={styles.eventDot} aria-hidden="true" />
                  {message.body}
                </motion.li>
              );
            }
            const continues =
              previous?.kind === "message" &&
              previous.author?.id === message.author?.id &&
              message.createdAt - previous.createdAt < GROUP_WINDOW_MS;
            return (
              <motion.li
                key={message._id}
                layout="position"
                className={styles.message}
                data-you={message.isYou}
                data-continues={continues}
                initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={SPRING}
              >
                {!message.isYou ? (
                  <span className={styles.messageFace} aria-hidden="true">
                    {continues ? null : message.author?.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={message.author.imageUrl} alt="" />
                    ) : (
                      <span>{message.author?.name.slice(0, 1).toUpperCase()}</span>
                    )}
                  </span>
                ) : null}
                <div className={styles.bubbleColumn}>
                  {!message.isYou && !continues ? (
                    <span className={styles.author}>{message.author?.name.split(" ")[0]}</span>
                  ) : null}
                  <p className={styles.bubble}>{message.body}</p>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

      <form className={styles.composer} onSubmit={send}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Message"
          aria-label="Message"
          maxLength={1000}
          enterKeyHint="send"
        />
        <AnimatePresence>
          {draft.trim() ? (
            <motion.button
              type="submit"
              aria-label="Send"
              className={styles.send}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={SPRING}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M10 15.5v-11M5.5 9 10 4.5 14.5 9" />
              </svg>
            </motion.button>
          ) : null}
        </AnimatePresence>
      </form>
    </section>
  );
}
