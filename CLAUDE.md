# CLAUDE.md — Agent Operating Instructions

This file is auto-loaded by Claude Code. Read it before doing anything. It defines how to work in this repo, not what to build (that's in `docs/`).

## Project in one line

Self-hosted, cookie-free web analytics on Convex that replaces Beam Analytics, preserves 7 months of migrated Beam history, and serves a real-time multi-site dashboard.

## Read order

1. This file (conventions + guardrails)
2. `docs/PRD.md` (requirements + scope boundaries)
3. `docs/ARCHITECTURE.md` (system design + decisions)
4. `docs/ROADMAP.md` (what to build, in order)
5. `docs/DATA_MODEL.md` and `docs/MIGRATION.md` as referenced by the roadmap

## Hard rules

- **Cookie-free, always.** No cookies, no `localStorage`, no persistent client-side identifier. Visitor identity is a server-computed daily-rotating hash. If a feature needs a cookie, it is out of scope — flag it, don't implement it.
- **Privacy by default.** Do not store raw IP addresses. The IP is an *input* to the visitor hash and must be discarded after hashing. No PII in the events table.
- **Ingestion is fire-and-forget.** The tracker must never throw, block, or degrade the host page. All client errors are swallowed.
- **One events table, two sources.** Migrated Beam data and live data share the same `events` table and schema. Queries must not branch on origin.
- **Batch all bulk writes.** Never insert rows one-at-a-time in a loop. Migration and any backfill use batched `internalMutation` (≤ ~500 docs/call).
- **Scope discipline.** v1 is **pageviews + custom events**. Funnels are explicitly deferred (see PRD). Do not build funnels unless the roadmap phase for them is active.

## Conventions

- **Language:** TypeScript everywhere except the migration script (Python).
- **Convex:** functions in `convex/`. Public ingestion via `httpAction`. Internal-only writes via `internalMutation`. Reads via `query`. Scheduled rollups via `crons.ts`.
- **Dashboard:** Next.js App Router, Tailwind, server components where possible; client components only for live/interactive views.
- **Naming:** `camelCase` for fields and functions, `siteId` (not `domain`) as the canonical multi-site key in our schema.
- **Time:** store all timestamps as `number` (epoch ms, UTC). Convert at the display edge only.
- **Secrets/config:** `.env.local` (Next.js) and Convex environment variables. Never hardcode deployment URLs in the tracker — make `SITE_ID` and `ENDPOINT` configurable.

## Repo layout (target)

```
beacon/
├── convex/
│   ├── schema.ts          # tables: events, dailyStats, sites
│   ├── http.ts            # httpAction ingestion endpoint (/track)
│   ├── ingest.ts          # internalMutation: writeEvent / writeEventsBatch
│   ├── stats.ts           # queries for the dashboard (read dailyStats)
│   ├── rollup.ts          # internalMutation: compute daily rollups
│   └── crons.ts           # schedule rollup
├── tracker/
│   └── beacon.js          # the ~1-2KB snippet
├── dashboard/             # Next.js app (or app/ at root)
├── migration/
│   ├── transform.py       # parquet -> JSONL (Beacon shape)
│   └── import.ts          # push JSONL via writeEventsBatch
└── docs/
```

## Definition of done (per feature)

A feature is done when: it compiles, it has no cookie/PII violations, the dashboard reads from `dailyStats` (not raw scans) where applicable, and it works against **both** migrated and live data.

## When unsure

Prefer the simplest thing that satisfies the PRD for *personal-scale traffic* (hundreds–low-thousands of events/day). Do not pre-optimize for scale the PRD doesn't require. If a decision isn't covered here or in `docs/`, leave a `// DECISION:` comment explaining the choice rather than silently picking.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
