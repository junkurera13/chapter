/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import schema from "./schema";
import { localDayKey } from "../lib/goals/spec";

const modules = import.meta.glob("./**/*.ts");

const spec = {
  title: "Sub-30 5K",
  goal: "Run 5K in under 30 minutes by spring.",
  accent: "raspberry" as const,
  durationDays: 56,
  metric: {
    label: "5K time",
    unit: "min",
    format: "duration" as const,
    direction: "lower" as const,
    aggregate: "best" as const,
    target: 1800,
  },
  cadence: { perWeek: 3, noun: "runs" },
  milestones: ["Run 3K without stopping"],
};

async function setup() {
  const t = convexTest(schema, modules);
  const maya = t.withIdentity({ subject: "maya", name: "Maya Chen" });
  const theo = t.withIdentity({ subject: "theo", name: "Theo" });
  await maya.mutation(api.accounts.ensureCurrent, { displayName: "Maya Chen" });
  await theo.mutation(api.accounts.ensureCurrent, { displayName: "Theo" });
  const chapterId = await maya.mutation(api.goals.create, { spec });
  return { t, maya, theo, chapterId };
}

const today = localDayKey();
const keys = { todayKey: today, weekStartKey: "2000-01-01" };

describe("goal chapters", () => {
  test("conversation and writes belong to members only", async () => {
    const { theo, chapterId } = await setup();

    expect(await theo.query(api.goals.messages, { chapterId })).toBeNull();
    await expect(
      theo.mutation(api.goals.sendMessage, { chapterId, body: "hi" }),
    ).rejects.toThrow("Join this chapter first.");
    await expect(
      theo.mutation(api.goals.logMetric, { chapterId, value: 1900 }),
    ).rejects.toThrow("Join this chapter first.");

    await theo.mutation(api.goals.join, { chapterId });
    await theo.mutation(api.goals.sendMessage, { chapterId, body: "hi" });
    const messages = await theo.query(api.goals.messages, { chapterId });
    expect(messages?.map((message) => message.body)).toEqual([
      "Maya started this",
      "Theo joined",
      "hi",
    ]);
  });

  test("membership count survives repeated joins and leaves", async () => {
    const { theo, maya, chapterId } = await setup();

    await theo.mutation(api.goals.join, { chapterId });
    await theo.mutation(api.goals.join, { chapterId });
    let room = await maya.query(api.goals.room, { chapterId, ...keys });
    expect(room?.memberCount).toBe(2);
    expect(room?.members).toHaveLength(2);

    await theo.mutation(api.goals.leave, { chapterId });
    await theo.mutation(api.goals.leave, { chapterId });
    room = await maya.query(api.goals.room, { chapterId, ...keys });
    expect(room?.memberCount).toBe(1);
    expect(room?.isMember).toBe(true);
  });

  test("a check-in is once a day and toggles off", async () => {
    const { maya, chapterId } = await setup();

    expect(await maya.mutation(api.goals.toggleCheckIn, { chapterId, dayKey: today })).toBe(true);
    let room = await maya.query(api.goals.room, { chapterId, ...keys });
    expect(room?.myWeekDayKeys).toEqual([today]);

    expect(await maya.mutation(api.goals.toggleCheckIn, { chapterId, dayKey: today })).toBe(false);
    room = await maya.query(api.goals.room, { chapterId, ...keys });
    expect(room?.myWeekDayKeys).toEqual([]);

    await expect(
      maya.mutation(api.goals.toggleCheckIn, { chapterId, dayKey: "2001-01-01" }),
    ).rejects.toThrow("Check-ins are for today.");
  });

  test("progress keeps the first, best and last values", async () => {
    const { maya, chapterId } = await setup();

    await maya.mutation(api.goals.logMetric, { chapterId, value: 2100 });
    await maya.mutation(api.goals.logMetric, { chapterId, value: 1950 });
    await maya.mutation(api.goals.logMetric, { chapterId, value: 2000 });
    const room = await maya.query(api.goals.room, { chapterId, ...keys });
    expect(room?.members[0].stats).toMatchObject({ first: 2100, best: 1950, last: 2000, count: 3 });

    const messages = await maya.query(api.goals.messages, { chapterId });
    expect(messages?.at(-1)?.body).toBe("Maya set a new best · 32:30");
  });
});
