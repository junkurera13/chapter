"use client";

import { useState } from "react";

import DiscoverView from "@/components/goals/DiscoverView";
import MakeView from "@/components/goals/MakeView";
import MineView from "@/components/goals/MineView";
import RoomView from "@/components/goals/RoomView";
import type { ChapterCardData, MineRowData, RoomData, RoomMessage } from "@/components/goals/types";
import { currentWeekDays, type GoalSpec } from "@/lib/goals/spec";

import BottomNavigation, { type ChapterTabIndex } from "../app/BottomNavigation";
import styles from "../app/page.module.css";

/* eslint-disable @typescript-eslint/no-explicit-any */
const id = (value: string) => value as any;

const DAY = 86_400_000;
const now = Date.now();
const face = (key: string, name: string) => ({ id: id(key), name, imageUrl: null });
const people = {
  you: face("you", "Jun Park"),
  maya: face("maya", "Maya Chen"),
  theo: face("theo", "Theo Lindqvist"),
  ana: face("ana", "Ana Ruiz"),
  sam: face("sam", "Sam Okafor"),
  lea: face("lea", "Léa Martin"),
};

const cards: ChapterCardData[] = [
  { _id: id("c1"), title: "Sub-30 5K", goal: "Run 5K in under 30 minutes before spring.", accent: "raspberry", memberCount: 14, endsAt: now + 41 * DAY, faces: [people.maya, people.theo, people.ana, people.sam], isMember: true },
  { _id: id("c2"), title: "Read 12 books", goal: "Finish a book a month, together.", accent: "lilac", memberCount: 38, endsAt: now + 300 * DAY, faces: [people.lea, people.sam, people.theo], isMember: false },
  { _id: id("c3"), title: "First pull-up", goal: "Go from hanging to one clean pull-up.", accent: "honey", memberCount: 9, endsAt: now + 60 * DAY, faces: [people.ana, people.maya], isMember: false },
  { _id: id("c4"), title: "Quiet mornings", goal: "Ten minutes of stillness before the phone.", accent: "sea", memberCount: 22, endsAt: now + 21 * DAY, faces: [people.theo, people.lea, people.maya, people.sam], isMember: true },
  { _id: id("c5"), title: "Save $5,000", goal: "Put away $5,000 by the end of summer.", accent: "moss", memberCount: 6, endsAt: now + 180 * DAY, faces: [people.sam, people.ana], isMember: false },
  { _id: id("c6"), title: "Sourdough weekly", goal: "Bake one loaf every week until it's good.", accent: "clay", memberCount: 11, endsAt: now + 49 * DAY, faces: [people.lea, people.maya, people.theo], isMember: false },
];

const week = currentWeekDays();
const pastDays = week.filter((day) => !day.isFuture && !day.isToday).map((day) => day.key);

const fiveK = {
  label: "5K time",
  unit: "min",
  format: "duration" as const,
  direction: "lower" as const,
  aggregate: "best" as const,
  target: 1800,
};

const mine: MineRowData[] = [
  { ...cards[0], metric: fiveK, cadence: { perWeek: 3, noun: "runs" }, stats: { first: 2160, best: 1932, total: 0 }, weekDayKeys: pastDays.slice(0, 2) },
  { ...cards[3], metric: null, cadence: { perWeek: 7, noun: "mornings" }, stats: { first: undefined, best: undefined, total: 0 }, weekDayKeys: pastDays },
  { ...cards[1], isMember: true, metric: { label: "Books read", unit: "books", format: "number", direction: "higher", aggregate: "total", target: 12 }, cadence: null, stats: { first: undefined, best: undefined, total: 5 }, weekDayKeys: [] },
];

function room(isMember: boolean): RoomData {
  const member = (who: typeof people.you, stats: Partial<RoomData["members"][number]["stats"]>, isYou = false) => ({
    ...who,
    isYou,
    stats: { first: undefined, best: undefined, last: undefined, total: 0, count: 0, ...stats },
  });
  const members = [
    member(people.maya, { first: 2050, best: 1790, count: 9 }),
    member(people.theo, { first: 2280, best: 1984, count: 6 }),
    member(people.ana, { first: 2400, best: 2275, count: 3 }),
    member(people.sam, { first: 1990, best: 1905, count: 7 }),
    member(people.lea, { first: 2140, best: 2110, count: 2 }),
  ];
  if (isMember) members.push(member(people.you, { first: 2160, best: 1932, last: 1932, count: 5 }, true));
  return {
    _id: id("c1"),
    title: "Sub-30 5K",
    goal: "Run 5K in under 30 minutes before spring.",
    accent: "raspberry",
    durationDays: 56,
    metric: fiveK,
    cadence: { perWeek: 3, noun: "runs" },
    milestones: ["Run 3K without stopping", "Hold 6:00 per km for 2K", "Run the full 5K", "Race day"],
    endsAt: now + 41 * DAY,
    memberCount: members.length + 8,
    isCreator: false,
    isMember,
    members,
    todayCheckInIds: [id("maya"), id("sam")],
    myWeekDayKeys: isMember ? pastDays.slice(0, 2) : [],
    milestoneMarks: [
      { accountId: id("maya"), index: 0 },
      { accountId: id("maya"), index: 1 },
      { accountId: id("sam"), index: 0 },
      { accountId: id("theo"), index: 0 },
      ...(isMember ? [{ accountId: id("you"), index: 0 }] : []),
    ],
    remixOf: null,
  };
}

const minute = 60_000;
const conversation: RoomMessage[] = [
  { _id: id("m1"), kind: "event", body: "Theo joined", createdAt: now - 300 * minute, isYou: false, author: people.theo },
  { _id: id("m2"), kind: "message", body: "Anyone doing the river loop Saturday? 8am by the bridge", createdAt: now - 180 * minute, isYou: false, author: people.maya },
  { _id: id("m3"), kind: "message", body: "In. Need someone to drag me past 3K", createdAt: now - 176 * minute, isYou: false, author: people.theo },
  { _id: id("m4"), kind: "message", body: "Same, I'll be there", createdAt: now - 120 * minute, isYou: true, author: people.you },
  { _id: id("m5"), kind: "event", body: "Maya set a new best · 29:50", createdAt: now - 60 * minute, isYou: false, author: people.maya },
  { _id: id("m6"), kind: "message", body: "UNDER 30!!", createdAt: now - 59 * minute, isYou: false, author: people.maya },
  { _id: id("m7"), kind: "message", body: "first one of us 🎉", createdAt: now - 58 * minute, isYou: false, author: people.maya },
];

const composed: GoalSpec = {
  title: "Sub-30 5K",
  goal: "Run 5K in under 30 minutes before spring.",
  accent: "raspberry",
  durationDays: 56,
  metric: fiveK,
  cadence: { perWeek: 3, noun: "runs" },
  milestones: ["Run 3K without stopping", "Hold 6:00 per km for 2K", "Run the full 5K"],
};

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function Preview({ screen }: { screen: string }) {
  const [tab, setTab] = useState<ChapterTabIndex>(screen === "make" ? 1 : screen === "mine" ? 2 : 0);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState(conversation);
  const [member, setMember] = useState(screen !== "room-guest");
  const [checkIns, setCheckIns] = useState(room(true).myWeekDayKeys);

  if (screen.startsWith("room")) {
    const data = { ...room(member), myWeekDayKeys: member ? checkIns : [] };
    return (
      <RoomView
        room={data}
        messages={member ? messages : null}
        actions={{
          back: () => history.back(),
          join: async () => {
            await pause(300);
            setMember(true);
          },
          leave: async () => setMember(false),
          remix: () => {},
          logMetric: async () => ({ improved: true, reached: false }),
          toggleCheckIn: async (dayKey) => {
            await pause(200);
            setCheckIns((keys) => (keys.includes(dayKey) ? keys.filter((key) => key !== dayKey) : [...keys, dayKey]));
          },
          toggleMilestone: async () => pause(200),
          send: async (body) => {
            setMessages((list) => [
              ...list,
              { _id: id(`m${list.length + 1}`), kind: "message", body, createdAt: Date.now(), isYou: true, author: people.you },
            ]);
          },
        }}
      />
    );
  }

  return (
    <main className={styles.canvas}>
      <section className={styles.panel}>
        {tab === 0 ? (
          <DiscoverView cards={screen === "empty" ? [] : cards} search="" onSearch={() => {}} onMake={() => setTab(1)} />
        ) : tab === 1 ? (
          <MakeView
            you={people.you}
            matches={draft.toLowerCase().includes("5k") ? cards.slice(0, 1) : draft.length > 3 ? cards.slice(2, 3) : []}
            remix={null}
            onDraftChange={setDraft}
            onClearRemix={() => {}}
            compose={async () => {
              await pause(2200);
              return composed;
            }}
            start={async () => {
              await pause(600);
            }}
          />
        ) : (
          <MineView rows={mine} onDiscover={() => setTab(0)} />
        )}
      </section>
      <BottomNavigation activeIndex={tab} onChange={setTab} profile={<span className={styles.previewProfile} />} />
    </main>
  );
}

