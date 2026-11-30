"use client";

import { RedirectToSignIn } from "@clerk/nextjs";
import { AuthLoading, Authenticated, Unauthenticated, useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import ChapterLoadingMark from "@/components/chapter-loading-mark";
import Orb from "@/components/goals/Orb";
import RoomView from "@/components/goals/RoomView";
import ui from "@/components/goals/ui.module.css";
import { api } from "@/convex/_generated/api";
import { currentWeekDays, localDayKey } from "@/lib/goals/spec";

import AccountGate from "../../AccountGate";
import styles from "../../page.module.css";

export default function RoomScreen({ chapterId }: { chapterId: string }) {
  return (
    <>
      <AuthLoading>
        <main className={styles.accountState}>
          <ChapterLoadingMark label="Opening Chapter" />
        </main>
      </AuthLoading>
      <Authenticated>
        <AccountGate>
          <Room chapterId={chapterId} />
        </AccountGate>
      </Authenticated>
      <Unauthenticated>
        <RedirectToSignIn />
      </Unauthenticated>
    </>
  );
}

function Room({ chapterId }: { chapterId: string }) {
  const router = useRouter();
  const [keys] = useState(() => ({
    todayKey: localDayKey(),
    weekStartKey: currentWeekDays()[0].key,
  }));
  const room = useQuery(api.goals.room, { chapterId, ...keys });
  const messages = useQuery(
    api.goals.messages,
    room?.isMember ? { chapterId: room._id } : "skip",
  );
  const join = useMutation(api.goals.join);
  const leave = useMutation(api.goals.leave);
  const logMetric = useMutation(api.goals.logMetric);
  const toggleCheckIn = useMutation(api.goals.toggleCheckIn);
  const toggleMilestone = useMutation(api.goals.toggleMilestone);
  const sendMessage = useMutation(api.goals.sendMessage);

  function back() {
    if (window.history.length > 1) router.back();
    else router.push("/app?view=mine");
  }

  if (room === undefined) {
    return (
      <main className={styles.accountState}>
        <ChapterLoadingMark label="Opening chapter" />
      </main>
    );
  }

  if (room === null) {
    return (
      <main className={ui.empty}>
        <div className={ui.emptyOrbs}>
          <Orb accent="sea" size={52} />
        </div>
        <h1>This chapter is gone.</h1>
        <button type="button" className={ui.dark} onClick={() => router.push("/app")}>
          Discover
        </button>
      </main>
    );
  }

  const id = room._id;
  return (
    <RoomView
      room={room}
      messages={messages}
      actions={{
        back,
        join: () => join({ chapterId: id }),
        leave: () => leave({ chapterId: id }),
        remix: () => router.push(`/app?view=make&remix=${id}`),
        logMetric: (value) => logMetric({ chapterId: id, value }),
        toggleCheckIn: (dayKey) => toggleCheckIn({ chapterId: id, dayKey }),
        toggleMilestone: (milestoneIndex) => toggleMilestone({ chapterId: id, milestoneIndex }),
        send: (body) => sendMessage({ chapterId: id, body }),
      }}
    />
  );
}
