import { v } from "convex/values";

import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { goalSpecValidator } from "./goalValidators";
import { findCurrentAccount, requireCurrentAccount } from "./lib/auth";
import {
  formatMetricWithUnit,
  goalSpecSchema,
  type GoalMetric,
} from "../lib/goals/spec";

const DAY_MS = 86_400_000;
const MEMBER_LIMIT = 100;
const FACE_LIMIT = 4;

type ReadCtx = QueryCtx | MutationCtx;

async function findMembership(
  ctx: ReadCtx,
  chapterId: Id<"goalChapters">,
  accountId: Id<"accounts">,
) {
  return await ctx.db
    .query("goalMembers")
    .withIndex("by_chapter_id_and_account_id", (q) =>
      q.eq("chapterId", chapterId).eq("accountId", accountId),
    )
    .unique();
}

async function requireChapter(ctx: ReadCtx, chapterId: Id<"goalChapters">) {
  const chapter = await ctx.db.get("goalChapters", chapterId);
  if (chapter === null) throw new Error("This chapter no longer exists.");
  return chapter;
}

async function requireMembership(ctx: MutationCtx, chapterId: Id<"goalChapters">) {
  const account = await requireCurrentAccount(ctx);
  const chapter = await requireChapter(ctx, chapterId);
  const membership = await findMembership(ctx, chapterId, account._id);
  if (membership === null) throw new Error("Join this chapter first.");
  return { account, chapter, membership };
}

function firstName(account: Doc<"accounts">) {
  return account.displayName.split(" ")[0] || account.displayName;
}

function cleanText(value: string, max: number, label: string) {
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length < 1 || cleaned.length > max) {
    throw new Error(`${label} must be between 1 and ${max} characters.`);
  }
  return cleaned;
}

/** Day keys come from the member's own clock, so allow a day either side. */
function cleanDayKey(dayKey: string, now: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) throw new Error("Invalid day.");
  const day = Date.parse(`${dayKey}T12:00:00Z`);
  if (!Number.isFinite(day) || Math.abs(day - now) > 1.6 * DAY_MS) {
    throw new Error("Check-ins are for today.");
  }
  return dayKey;
}

async function writeEvent(
  ctx: MutationCtx,
  chapterId: Id<"goalChapters">,
  accountId: Id<"accounts">,
  body: string,
  now: number,
) {
  await ctx.db.insert("goalMessages", {
    chapterId,
    kind: "event",
    accountId,
    body,
    createdAt: now,
  });
}

async function faces(ctx: QueryCtx, chapterId: Id<"goalChapters">) {
  const members = await ctx.db
    .query("goalMembers")
    .withIndex("by_chapter_id_and_joined_at", (q) => q.eq("chapterId", chapterId))
    .take(FACE_LIMIT);
  const accounts = await Promise.all(
    members.map((member) => ctx.db.get("accounts", member.accountId)),
  );
  return accounts.flatMap((account) =>
    account
      ? [{ id: account._id, name: account.displayName, imageUrl: account.imageUrl ?? null }]
      : [],
  );
}

async function cardFor(
  ctx: QueryCtx,
  chapter: Doc<"goalChapters">,
  accountId: Id<"accounts"> | null,
) {
  const membership = accountId ? await findMembership(ctx, chapter._id, accountId) : null;
  return {
    _id: chapter._id,
    title: chapter.title,
    goal: chapter.goal,
    accent: chapter.accent,
    memberCount: chapter.memberCount,
    endsAt: chapter.endsAt,
    faces: await faces(ctx, chapter._id),
    isMember: membership !== null,
  };
}

export const discover = query({
  args: { search: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { account } = await findCurrentAccount(ctx);
    const search = args.search?.trim().slice(0, 120) ?? "";
    const chapters =
      search.length >= 2
        ? await ctx.db
            .query("goalChapters")
            .withSearchIndex("search_text", (q) => q.search("searchText", search))
            .take(12)
        : await ctx.db
            .query("goalChapters")
            .withIndex("by_last_activity_at")
            .order("desc")
            .take(30);
    return await Promise.all(
      chapters.map((chapter) => cardFor(ctx, chapter, account?._id ?? null)),
    );
  },
});

export const mine = query({
  args: { weekStartKey: v.string() },
  handler: async (ctx, args) => {
    const account = await requireCurrentAccount(ctx);
    const memberships = await ctx.db
      .query("goalMembers")
      .withIndex("by_account_id_and_joined_at", (q) => q.eq("accountId", account._id))
      .order("desc")
      .take(50);
    const rows = await Promise.all(
      memberships.map(async (membership) => {
        const chapter = await ctx.db.get("goalChapters", membership.chapterId);
        if (chapter === null) return null;
        const checkIns = await ctx.db
          .query("goalEntries")
          .withIndex("by_chapter_id_and_account_id_and_day_key", (q) =>
            q
              .eq("chapterId", chapter._id)
              .eq("accountId", account._id)
              .gte("dayKey", args.weekStartKey),
          )
          .take(7);
        return {
          ...(await cardFor(ctx, chapter, account._id)),
          metric: chapter.metric ?? null,
          cadence: chapter.cadence ?? null,
          stats: {
            first: membership.firstValue,
            best: membership.bestValue,
            total: membership.totalValue,
          },
          weekDayKeys: checkIns.flatMap((entry) => (entry.dayKey ? [entry.dayKey] : [])),
        };
      }),
    );
    return rows.filter((row) => row !== null);
  },
});

export const room = query({
  // A plain string so a mistyped link reads as "not found" rather than failing.
  args: { chapterId: v.string(), todayKey: v.string(), weekStartKey: v.string() },
  handler: async (ctx, args) => {
    const account = await requireCurrentAccount(ctx);
    const chapterId = ctx.db.normalizeId("goalChapters", args.chapterId);
    const chapter = chapterId ? await ctx.db.get("goalChapters", chapterId) : null;
    if (chapter === null) return null;

    const memberRows = await ctx.db
      .query("goalMembers")
      .withIndex("by_chapter_id_and_joined_at", (q) => q.eq("chapterId", chapter._id))
      .take(MEMBER_LIMIT);
    const members = (
      await Promise.all(
        memberRows.map(async (member) => {
          const person = await ctx.db.get("accounts", member.accountId);
          if (person === null) return null;
          return {
            id: person._id,
            name: person.displayName,
            imageUrl: person.imageUrl ?? null,
            isYou: person._id === account._id,
            stats: {
              first: member.firstValue,
              best: member.bestValue,
              last: member.lastValue,
              total: member.totalValue,
              count: member.entryCount,
            },
          };
        }),
      )
    ).filter((member) => member !== null);
    const isMember = members.some((member) => member.isYou);

    const todayCheckIns = await ctx.db
      .query("goalEntries")
      .withIndex("by_chapter_id_and_day_key", (q) =>
        q.eq("chapterId", chapter._id).eq("dayKey", args.todayKey),
      )
      .take(MEMBER_LIMIT);
    const myWeek = isMember
      ? await ctx.db
          .query("goalEntries")
          .withIndex("by_chapter_id_and_account_id_and_day_key", (q) =>
            q
              .eq("chapterId", chapter._id)
              .eq("accountId", account._id)
              .gte("dayKey", args.weekStartKey),
          )
          .take(7)
      : [];
    const marks = await ctx.db
      .query("goalMilestoneMarks")
      .withIndex("by_chapter_id", (q) => q.eq("chapterId", chapter._id))
      .take(MEMBER_LIMIT * 6);
    const remixOf = chapter.remixOfId
      ? await ctx.db.get("goalChapters", chapter.remixOfId)
      : null;

    return {
      _id: chapter._id,
      title: chapter.title,
      goal: chapter.goal,
      accent: chapter.accent,
      durationDays: chapter.durationDays,
      metric: chapter.metric ?? null,
      cadence: chapter.cadence ?? null,
      milestones: chapter.milestones,
      endsAt: chapter.endsAt,
      memberCount: chapter.memberCount,
      isCreator: chapter.creatorAccountId === account._id,
      isMember,
      members,
      todayCheckInIds: todayCheckIns.map((entry) => entry.accountId),
      myWeekDayKeys: myWeek.flatMap((entry) => (entry.dayKey ? [entry.dayKey] : [])),
      milestoneMarks: marks.map((mark) => ({
        accountId: mark.accountId,
        index: mark.milestoneIndex,
      })),
      remixOf: remixOf ? { _id: remixOf._id, title: remixOf.title } : null,
    };
  },
});

/** Conversation is for the people inside. Outsiders see that it exists. */
export const messages = query({
  args: { chapterId: v.id("goalChapters") },
  handler: async (ctx, args) => {
    const account = await requireCurrentAccount(ctx);
    const membership = await findMembership(ctx, args.chapterId, account._id);
    if (membership === null) return null;
    const rows = await ctx.db
      .query("goalMessages")
      .withIndex("by_chapter_id_and_created_at", (q) => q.eq("chapterId", args.chapterId))
      .order("desc")
      .take(80);
    const authors = new Map<Id<"accounts">, Doc<"accounts"> | null>();
    for (const row of rows) {
      if (!authors.has(row.accountId)) {
        authors.set(row.accountId, await ctx.db.get("accounts", row.accountId));
      }
    }
    return rows.reverse().map((row) => {
      const author = authors.get(row.accountId) ?? null;
      return {
        _id: row._id,
        kind: row.kind,
        body: row.body,
        createdAt: row.createdAt,
        isYou: row.accountId === account._id,
        author: author
          ? { id: author._id, name: author.displayName, imageUrl: author.imageUrl ?? null }
          : null,
      };
    });
  },
});

export const create = mutation({
  args: {
    spec: goalSpecValidator,
    remixOfId: v.optional(v.id("goalChapters")),
  },
  handler: async (ctx, args) => {
    const account = await requireCurrentAccount(ctx);
    const parsed = goalSpecSchema.safeParse(args.spec);
    if (!parsed.success) throw new Error("That chapter isn't quite right yet.");
    const spec = parsed.data;
    if (args.remixOfId) await requireChapter(ctx, args.remixOfId);

    const now = Date.now();
    const chapterId = await ctx.db.insert("goalChapters", {
      creatorAccountId: account._id,
      title: spec.title,
      goal: spec.goal,
      accent: spec.accent,
      durationDays: spec.durationDays,
      metric: spec.metric ?? undefined,
      cadence: spec.cadence ?? undefined,
      milestones: spec.milestones,
      remixOfId: args.remixOfId,
      searchText: [spec.title, spec.goal, spec.metric?.label, ...spec.milestones]
        .filter(Boolean)
        .join(" "),
      memberCount: 1,
      endsAt: now + spec.durationDays * DAY_MS,
      lastActivityAt: now,
      createdAt: now,
    });
    await ctx.db.insert("goalMembers", {
      chapterId,
      accountId: account._id,
      joinedAt: now,
      totalValue: 0,
      entryCount: 0,
      lastActiveAt: now,
    });
    await writeEvent(ctx, chapterId, account._id, `${firstName(account)} started this`, now);
    return chapterId;
  },
});

export const join = mutation({
  args: { chapterId: v.id("goalChapters") },
  handler: async (ctx, args) => {
    const account = await requireCurrentAccount(ctx);
    const chapter = await requireChapter(ctx, args.chapterId);
    const existing = await findMembership(ctx, chapter._id, account._id);
    if (existing !== null) return existing._id;
    if (chapter.memberCount >= MEMBER_LIMIT) throw new Error("This chapter is full.");

    const now = Date.now();
    const membershipId = await ctx.db.insert("goalMembers", {
      chapterId: chapter._id,
      accountId: account._id,
      joinedAt: now,
      totalValue: 0,
      entryCount: 0,
      lastActiveAt: now,
    });
    await ctx.db.patch("goalChapters", chapter._id, {
      memberCount: chapter.memberCount + 1,
      lastActivityAt: now,
    });
    await writeEvent(ctx, chapter._id, account._id, `${firstName(account)} joined`, now);
    return membershipId;
  },
});

export const leave = mutation({
  args: { chapterId: v.id("goalChapters") },
  handler: async (ctx, args) => {
    const account = await requireCurrentAccount(ctx);
    const chapter = await requireChapter(ctx, args.chapterId);
    const membership = await findMembership(ctx, chapter._id, account._id);
    if (membership === null) return null;
    await ctx.db.delete("goalMembers", membership._id);
    await ctx.db.patch("goalChapters", chapter._id, {
      memberCount: Math.max(0, chapter.memberCount - 1),
    });
    return null;
  },
});

function isBetter(metric: GoalMetric, value: number, best: number | undefined) {
  if (best === undefined) return true;
  return metric.direction === "lower" ? value < best : value > best;
}

function reached(metric: GoalMetric, value: number) {
  return metric.direction === "lower" ? value <= metric.target : value >= metric.target;
}

export const logMetric = mutation({
  args: { chapterId: v.id("goalChapters"), value: v.number() },
  handler: async (ctx, args) => {
    const { account, chapter, membership } = await requireMembership(ctx, args.chapterId);
    const metric = chapter.metric;
    if (!metric) throw new Error("This chapter doesn't track a number.");
    if (!Number.isFinite(args.value) || args.value <= 0 || args.value > 10_000_000) {
      throw new Error("That number doesn't look right.");
    }

    const now = Date.now();
    await ctx.db.insert("goalEntries", {
      chapterId: chapter._id,
      accountId: account._id,
      kind: "metric",
      value: args.value,
      createdAt: now,
    });

    const totalBefore = membership.totalValue;
    const totalValue = totalBefore + args.value;
    const improved =
      metric.aggregate === "best" && isBetter(metric, args.value, membership.bestValue);
    const bestValue = improved ? args.value : membership.bestValue;
    await ctx.db.patch("goalMembers", membership._id, {
      firstValue: membership.firstValue ?? args.value,
      bestValue: metric.aggregate === "best" ? bestValue : membership.bestValue,
      lastValue: args.value,
      totalValue,
      entryCount: membership.entryCount + 1,
      lastActiveAt: now,
    });
    await ctx.db.patch("goalChapters", chapter._id, { lastActivityAt: now });

    const name = firstName(account);
    const value = formatMetricWithUnit(metric, args.value);
    if (metric.aggregate === "best") {
      const wasReached = membership.bestValue !== undefined && reached(metric, membership.bestValue);
      if (!wasReached && reached(metric, args.value)) {
        await writeEvent(ctx, chapter._id, account._id, `${name} reached the goal · ${value}`, now);
      } else if (improved && membership.bestValue !== undefined) {
        await writeEvent(ctx, chapter._id, account._id, `${name} set a new best · ${value}`, now);
      }
    } else if (totalBefore < metric.target && totalValue >= metric.target) {
      await writeEvent(ctx, chapter._id, account._id, `${name} reached the goal`, now);
    }

    return { improved: improved && membership.bestValue !== undefined, reached: reached(metric, metric.aggregate === "total" ? totalValue : args.value) };
  },
});

export const toggleCheckIn = mutation({
  args: { chapterId: v.id("goalChapters"), dayKey: v.string() },
  handler: async (ctx, args) => {
    const { account, chapter, membership } = await requireMembership(ctx, args.chapterId);
    if (!chapter.cadence) throw new Error("This chapter doesn't have check-ins.");
    const now = Date.now();
    const dayKey = cleanDayKey(args.dayKey, now);
    const existing = await ctx.db
      .query("goalEntries")
      .withIndex("by_chapter_id_and_account_id_and_day_key", (q) =>
        q.eq("chapterId", chapter._id).eq("accountId", account._id).eq("dayKey", dayKey),
      )
      .first();
    if (existing !== null) {
      await ctx.db.delete("goalEntries", existing._id);
      return false;
    }
    await ctx.db.insert("goalEntries", {
      chapterId: chapter._id,
      accountId: account._id,
      kind: "checkin",
      dayKey,
      createdAt: now,
    });
    await ctx.db.patch("goalMembers", membership._id, { lastActiveAt: now });
    await ctx.db.patch("goalChapters", chapter._id, { lastActivityAt: now });
    return true;
  },
});

export const toggleMilestone = mutation({
  args: { chapterId: v.id("goalChapters"), milestoneIndex: v.number() },
  handler: async (ctx, args) => {
    const { account, chapter } = await requireMembership(ctx, args.chapterId);
    const label = chapter.milestones[args.milestoneIndex];
    if (!Number.isInteger(args.milestoneIndex) || label === undefined) {
      throw new Error("That step doesn't exist.");
    }
    const existing = await ctx.db
      .query("goalMilestoneMarks")
      .withIndex("by_chapter_id_and_account_id_and_milestone_index", (q) =>
        q
          .eq("chapterId", chapter._id)
          .eq("accountId", account._id)
          .eq("milestoneIndex", args.milestoneIndex),
      )
      .unique();
    if (existing !== null) {
      await ctx.db.delete("goalMilestoneMarks", existing._id);
      return false;
    }
    const now = Date.now();
    await ctx.db.insert("goalMilestoneMarks", {
      chapterId: chapter._id,
      accountId: account._id,
      milestoneIndex: args.milestoneIndex,
      createdAt: now,
    });
    await ctx.db.patch("goalChapters", chapter._id, { lastActivityAt: now });
    await writeEvent(ctx, chapter._id, account._id, `${firstName(account)} checked off “${label}”`, now);
    return true;
  },
});

export const sendMessage = mutation({
  args: { chapterId: v.id("goalChapters"), body: v.string() },
  handler: async (ctx, args) => {
    const { account, chapter, membership } = await requireMembership(ctx, args.chapterId);
    const body = cleanText(args.body, 1_000, "Messages");
    const now = Date.now();
    await ctx.db.insert("goalMessages", {
      chapterId: chapter._id,
      kind: "message",
      accountId: account._id,
      body,
      createdAt: now,
    });
    await ctx.db.patch("goalMembers", membership._id, { lastActiveAt: now });
    await ctx.db.patch("goalChapters", chapter._id, { lastActivityAt: now });
    return null;
  },
});
