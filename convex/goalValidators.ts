import { v } from "convex/values";

export const goalAccentValidator = v.union(
  v.literal("raspberry"),
  v.literal("clay"),
  v.literal("sea"),
  v.literal("moss"),
  v.literal("lilac"),
  v.literal("honey"),
);

export const goalMetricValidator = v.object({
  label: v.string(),
  unit: v.string(),
  format: v.union(v.literal("duration"), v.literal("number")),
  direction: v.union(v.literal("lower"), v.literal("higher")),
  aggregate: v.union(v.literal("best"), v.literal("total")),
  target: v.number(),
});

export const goalCadenceValidator = v.object({
  perWeek: v.number(),
  noun: v.string(),
});

export const goalSpecValidator = v.object({
  title: v.string(),
  goal: v.string(),
  accent: goalAccentValidator,
  durationDays: v.number(),
  metric: v.union(goalMetricValidator, v.null()),
  cadence: v.union(goalCadenceValidator, v.null()),
  milestones: v.array(v.string()),
});
