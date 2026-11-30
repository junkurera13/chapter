import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText, Output } from "ai";

import { hasChapterAccess } from "@/lib/chapter-access-server";
import { authenticatedConvexClient } from "@/lib/convexServerClient";
import { GOAL_ACCENTS, goalSpecSchema } from "@/lib/goals/spec";

export const runtime = "nodejs";
export const maxDuration = 60;

type ComposeRequest = {
  prompt: string;
  remix?: { title: string; goal: string };
};

function isComposeRequest(value: unknown): value is ComposeRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const input = value as Partial<ComposeRequest>;
  if (typeof input.prompt !== "string") return false;
  const prompt = input.prompt.trim();
  if (prompt.length < 3 || prompt.length > 400) return false;
  if (input.remix === undefined) return true;
  return (
    typeof input.remix === "object" &&
    input.remix !== null &&
    typeof input.remix.title === "string" &&
    typeof input.remix.goal === "string" &&
    input.remix.title.length <= 80 &&
    input.remix.goal.length <= 200
  );
}

const INSTRUCTIONS = `You design chapters: small shared apps that a group of strangers joins to reach the same goal together.

You never write code. You configure four building blocks:
- metric: one number every member moves toward. Use it when progress is measurable.
  - format "duration" for times; target in SECONDS (a 30 minute 5K is 1800).
  - format "number" for everything else, with a short unit ("km", "pages", "$", "lbs", "words").
  - direction "lower" when smaller is better (race times), "higher" otherwise.
  - aggregate "best" for a personal record (fastest 5K, heaviest lift); "total" for things that add up (km this month, pages read, dollars saved).
  - label is 1-3 words naming what is measured, like "5K time" or "Pages read".
- cadence: a weekly rhythm of check-ins. perWeek 1-7, noun is the plural thing done ("runs", "sessions", "workouts", "days"). Use it when showing up regularly is the real work.
- milestones: 0-5 short steps that mark the way, each under 6 words, sentence case, no punctuation at the end. Skip them if they would be filler.
- chat is always present.

Choose only the blocks that earn their place. Most goals need two.

title: 2-4 words, sentence case, no punctuation, no emoji. A name people want to join, not a description. Specific beats clever ("Sub-30 5K", "First pull-up", "Read 12 books").
goal: one plain sentence, under 90 characters, stating what everyone is doing together. No "we", no "you", start with a verb.
durationDays: a realistic window for this goal, 7-180.
accent: pick the colour that suits the goal. raspberry (energetic, cardio), clay (craft, cooking, making), sea (calm, mind, water, sleep), moss (health, outdoors, growth, money), lilac (creative, learning, language), honey (career, building, discipline).`;

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  if (!(await hasChapterAccess())) {
    return Response.json({ error: "Access required." }, { status: 403 });
  }
  const convex = await authenticatedConvexClient();
  if (!convex) {
    return Response.json({ error: "Your session expired." }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  if (!isComposeRequest(body)) {
    return Response.json({ error: "Say a little more about the goal." }, { status: 400 });
  }
  if (!process.env.OPENROUTER_API_KEY) {
    return Response.json({ error: "Chapter can't compose right now." }, { status: 503 });
  }

  const prompt = body.prompt.trim().replace(/\s+/g, " ");
  try {
    const openrouter = createOpenRouter({
      apiKey: process.env.OPENROUTER_API_KEY,
      compatibility: "strict",
      appName: "Chapter",
      appUrl: "https://usechapter.xyz",
      extraBody: {
        provider: {
          allow_fallbacks: true,
          data_collection: "deny",
          require_parameters: true,
          zdr: true,
        },
      },
    });
    const modelId =
      process.env.CHAPTER_COMPOSE_MODEL ||
      process.env.CHAPTER_EXPERIENCE_MODEL ||
      "openai/gpt-5.6-luna";
    const result = await generateText({
      model: openrouter(modelId),
      system: INSTRUCTIONS,
      prompt: [
        body.remix
          ? `This is a remix of an existing chapter called "${body.remix.title}" (${body.remix.goal}). Keep what still fits and change what the person asks for.`
          : "",
        `The person wants: ${prompt}`,
        `Accent must be one of: ${GOAL_ACCENTS.join(", ")}.`,
      ]
        .filter(Boolean)
        .join("\n"),
      output: Output.object({
        name: "chapter",
        description: "The configuration of one goal chapter.",
        schema: goalSpecSchema,
      }),
      reasoning: "none",
      temperature: 0.4,
      maxOutputTokens: 1_500,
      maxRetries: 1,
      timeout: { totalMs: 40_000 },
      abortSignal: request.signal,
    });
    const spec = goalSpecSchema.parse(result.output);
    return Response.json({ spec });
  } catch (error) {
    console.error("[chapters:compose] request failed", {
      requestId,
      errorName: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message.slice(0, 300) : "Unknown error",
    });
    return Response.json({ error: "That one didn't come together. Try again?" }, { status: 502 });
  }
}
