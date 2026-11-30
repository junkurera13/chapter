# Chapter

Chapter turns a goal into a small app that strangers join to reach it
together. [`VISION.md`](./VISION.md) is the product source of truth.

[`TODAY.md`](./TODAY.md) holds the current day's outcomes, while
[`DAILY_LOG.md`](./DAILY_LOG.md) records the verified closeout for each day.

## Current slice

- **Discover** lists every chapter, with search.
- **Make** takes a goal in plain words, shows matching chapters while you type,
  then composes a new one with OpenRouter (`/api/chapters/compose`).
- **Mine** lists the chapters you're in, with your progress and this week.
- **A chapter** (`/app/c/[id]`) renders its blocks (metric track, weekly
  rhythm, milestones, chat) and can be joined, left and remixed.
- Convex (`convex/goals.ts`) owns chapters, members, entries, milestone marks
  and messages. Conversation and writes are members-only.

The iMessage agent and the earlier memory and experience tables are still in
the repository but no longer surface in the web app.

## Architecture

```text
Make → /api/chapters/compose → OpenRouter → goal spec (lib/goals/spec.ts)
                                              ↓
Discover · Mine · Chapter  ←→  Convex goals (chapters, members, entries, chat)
```

The spec is a fixed vocabulary of blocks, never generated code. The same zod
schema validates the model's output and the Convex `create` mutation.

## Design preview

`/preview` renders every goal screen from fixtures with no account or backend
(`?screen=discover|make|mine|room|room-guest|empty`). It's served only in
development.

## Local development

Use Node 24:

```bash
npm install
npm run dev
npm run agent:dev
```

The public web app is waitlist-first. Clerk sign-in, sign-up, invitations, and
`/app` remain installed but sit behind a server-verified shared access cookie.
`CHAPTER_ACCESS_PASSWORD` changes the shared password,
`CHAPTER_ACCESS_COOKIE_SECRET` signs the cookie, and `CHAPTER_APP_OPEN=true`
reopens the web app without the shared gate. Waitlist emails are stored in the
Convex `waitlistEntries` table.

The iMessage agent uses Photon project credentials, a private sender allowlist,
and a shared `CHAPTER_AGENT_SECRET` configured in both the app runtime and the
linked Convex deployment. Composition uses `OPENROUTER_API_KEY`; research uses
`PARALLEL_API_KEY`. See [`docs/agent-brain.md`](./docs/agent-brain.md).

## Verification

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
npm run agent:build
```

Never commit real `.env` files or secrets.
