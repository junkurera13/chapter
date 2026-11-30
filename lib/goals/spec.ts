import { z } from "zod";

/**
 * A chapter is a small app built around one goal. The composer never writes
 * code: it chooses and configures a fixed set of blocks, so every chapter is
 * reliable no matter how it was phrased.
 *
 *   metric      a number everyone moves toward (5K time, km run, pages read)
 *   cadence     a weekly rhythm of check-ins (3 runs a week)
 *   milestones  a short shared path of steps
 *   chat        always present
 */

export const GOAL_ACCENTS = [
  "raspberry",
  "clay",
  "sea",
  "moss",
  "lilac",
  "honey",
] as const;

export type GoalAccent = (typeof GOAL_ACCENTS)[number];

export const goalMetricSchema = z.object({
  label: z.string().trim().min(1).max(28),
  unit: z.string().trim().max(12),
  format: z.enum(["duration", "number"]),
  direction: z.enum(["lower", "higher"]),
  aggregate: z.enum(["best", "total"]),
  target: z.number().positive().max(1_000_000),
});

export const goalCadenceSchema = z.object({
  perWeek: z.number().int().min(1).max(7),
  noun: z.string().trim().min(1).max(20),
});

export const goalSpecSchema = z.object({
  title: z.string().trim().min(1).max(40),
  goal: z.string().trim().min(1).max(120),
  accent: z.enum(GOAL_ACCENTS),
  durationDays: z.number().int().min(7).max(180),
  metric: goalMetricSchema.nullable(),
  cadence: goalCadenceSchema.nullable(),
  milestones: z.array(z.string().trim().min(1).max(60)).max(6),
});

export type GoalMetric = z.infer<typeof goalMetricSchema>;
export type GoalCadence = z.infer<typeof goalCadenceSchema>;
export type GoalSpec = z.infer<typeof goalSpecSchema>;

/** Orb material shared with the rest of Chapter: light, body, shadow. */
export const ACCENT_PALETTES: Record<GoalAccent, readonly [string, string, string]> = {
  raspberry: ["#ffd4e1", "#f0719d", "#7c2a49"],
  clay: ["#fff1e8", "#c7795f", "#442422"],
  sea: ["#dff7f4", "#4d9997", "#173f48"],
  moss: ["#edf4de", "#7f9a65", "#304634"],
  lilac: ["#f2d9fb", "#b985d2", "#5b3d6e"],
  honey: ["#fff4d6", "#d9a441", "#5c3f12"],
};

export function accentOrbGradient(accent: GoalAccent) {
  const [light, mid, dark] = ACCENT_PALETTES[accent];
  return `radial-gradient(circle at 34% 24%, ${light}, ${mid} 48%, ${dark} 100%)`;
}

/** Durations are stored in seconds and shown as m:ss or h:mm:ss. */
export function formatDuration(totalSeconds: number) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${rest}`;
  return `${minutes}:${rest}`;
}

/** Accepts "28:41", "1:02:10", "28" (minutes) or "28.5" (minutes). */
export function parseDuration(input: string): number | null {
  const value = input.trim();
  if (!value) return null;
  if (/^\d+(\.\d+)?$/.test(value)) {
    const minutes = Number(value);
    return minutes > 0 ? Math.round(minutes * 60) : null;
  }
  const parts = value.split(":");
  if (parts.length < 2 || parts.length > 3) return null;
  if (!parts.every((part) => /^\d+$/.test(part))) return null;
  const numbers = parts.map(Number);
  const [h, m, s] = numbers.length === 3 ? numbers : [0, numbers[0], numbers[1]];
  if (s >= 60 || (numbers.length === 3 && m >= 60)) return null;
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : null;
}

function formatNumber(value: number) {
  return Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

export function formatMetricValue(metric: GoalMetric, value: number) {
  if (metric.format === "duration") return formatDuration(value);
  return formatNumber(value);
}

export function formatMetricWithUnit(metric: GoalMetric, value: number) {
  const formatted = formatMetricValue(metric, value);
  if (metric.format === "duration" || !metric.unit) return formatted;
  return `${formatted} ${metric.unit}`;
}

export function parseMetricInput(metric: GoalMetric, input: string) {
  if (metric.format === "duration") return parseDuration(input);
  const value = Number(input.replace(/,/g, "").trim());
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Where a member stands on the way to the target, from 0 to 1. */
export function metricProgress(
  metric: GoalMetric,
  stats: { first?: number; best?: number; total: number },
) {
  if (metric.aggregate === "total") {
    return clamp01(stats.total / metric.target);
  }
  if (stats.best === undefined || stats.first === undefined) return 0;
  if (metric.direction === "higher") {
    if (stats.best >= metric.target) return 1;
    const span = metric.target - stats.first;
    if (span <= 0) return 1;
    return clamp01((stats.best - stats.first) / span) * 0.92 + 0.04;
  }
  if (stats.best <= metric.target) return 1;
  const span = stats.first - metric.target;
  if (span <= 0) return 1;
  // Starting a goal is already a step: nobody sits exactly on the start line.
  return clamp01((stats.first - stats.best) / span) * 0.92 + 0.04;
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

/** Local calendar day as YYYY-MM-DD, used for once-a-day check-ins. */
export function localDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** The seven local days of the current week, Monday first. */
export function currentWeekDays(today = new Date()) {
  const start = new Date(today);
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return {
      key: localDayKey(day),
      letter: "MTWTFSS"[index],
      isToday: localDayKey(day) === localDayKey(today),
      isFuture: day > today && localDayKey(day) !== localDayKey(today),
    };
  });
}

export function daysLeft(endsAt: number, now = Date.now()) {
  return Math.max(0, Math.ceil((endsAt - now) / 86_400_000));
}
