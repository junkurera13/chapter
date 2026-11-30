"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import DiscoverView from "@/components/goals/DiscoverView";
import MakeView from "@/components/goals/MakeView";
import MineView from "@/components/goals/MineView";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { currentWeekDays, localDayKey, type GoalSpec } from "@/lib/goals/spec";

import BottomNavigation, { CHAPTER_TABS, type ChapterTabIndex } from "./BottomNavigation";
import styles from "./page.module.css";

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function ChapterApp({
  initialTab = 0,
  remixId = null,
}: {
  initialTab?: ChapterTabIndex;
  remixId?: string | null;
}) {
  const [activeIndex, setActiveIndex] = useState<ChapterTabIndex>(initialTab);
  const [remixOf, setRemixOf] = useState<Id<"goalChapters"> | null>(
    (remixId as Id<"goalChapters"> | null) ?? null,
  );

  const changeTab = useCallback((nextIndex: ChapterTabIndex) => {
    setActiveIndex(nextIndex);
    const url = new URL(window.location.href);
    url.searchParams.set("view", CHAPTER_TABS[nextIndex].toLowerCase());
    if (nextIndex !== 1) url.searchParams.delete("remix");
    window.history.replaceState(null, "", url);
  }, []);

  return (
    <main className={styles.canvas} aria-label="Chapter app">
      <section
        className={styles.panel}
        id={`chapter-panel-${activeIndex}`}
        role="tabpanel"
        aria-labelledby={`chapter-tab-${activeIndex}`}
      >
        {activeIndex === 0 ? (
          <Discover onMake={() => changeTab(1)} />
        ) : activeIndex === 1 ? (
          <Make
            key={remixOf ?? "new"}
            remixOf={remixOf}
            onClearRemix={() => {
              setRemixOf(null);
              const url = new URL(window.location.href);
              url.searchParams.delete("remix");
              window.history.replaceState(null, "", url);
            }}
          />
        ) : (
          <Mine onDiscover={() => changeTab(0)} />
        )}
      </section>
      <BottomNavigation activeIndex={activeIndex} onChange={changeTab} />
    </main>
  );
}

function Discover({ onMake }: { onMake: () => void }) {
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim(), 220);
  const cards = useQuery(api.goals.discover, { search: query || undefined });
  return <DiscoverView cards={cards} search={search} onSearch={setSearch} onMake={onMake} />;
}

function Mine({ onDiscover }: { onDiscover: () => void }) {
  const [weekStartKey] = useState(() => currentWeekDays()[0].key);
  const rows = useQuery(api.goals.mine, { weekStartKey });
  return <MineView rows={rows} onDiscover={onDiscover} />;
}

function Make({
  remixOf,
  onClearRemix,
}: {
  remixOf: Id<"goalChapters"> | null;
  onClearRemix: () => void;
}) {
  const router = useRouter();
  const account = useQuery(api.accounts.current);
  const create = useMutation(api.goals.create);
  const [draft, setDraft] = useState("");
  const [keys] = useState(() => ({ todayKey: localDayKey(), weekStartKey: currentWeekDays()[0].key }));
  const query = useDebounced(draft.trim(), 260);
  const matches = useQuery(
    api.goals.discover,
    query.length >= 3 ? { search: query } : "skip",
  );
  const base = useQuery(api.goals.room, remixOf ? { chapterId: remixOf, ...keys } : "skip");
  const remix = base ? { title: base.title, goal: base.goal, accent: base.accent } : null;

  async function compose(prompt: string): Promise<GoalSpec> {
    const response = await fetch("/api/chapters/compose", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt, remix: remix ? { title: remix.title, goal: remix.goal } : undefined }),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok || !payload || typeof payload !== "object" || !("spec" in payload)) {
      const message =
        payload && typeof payload === "object" && "error" in payload
          ? String(payload.error)
          : "That one didn't come together. Try again?";
      throw new Error(message);
    }
    return payload.spec as GoalSpec;
  }

  async function start(spec: GoalSpec) {
    const chapterId = await create({ spec, remixOfId: remixOf ?? undefined });
    router.push(`/app/c/${chapterId}`);
  }

  return (
    <MakeView
      you={{
        id: account?._id ?? "you",
        name: account?.displayName ?? "You",
        imageUrl: account?.imageUrl ?? null,
      }}
      matches={matches}
      remix={remix}
      onDraftChange={setDraft}
      onClearRemix={onClearRemix}
      compose={compose}
      start={start}
    />
  );
}
