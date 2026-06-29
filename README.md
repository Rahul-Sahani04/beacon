# Beacon — Self-Hosted Web Analytics

> Privacy-first, cookie-free web analytics. A self-hosted replacement for [Beam Analytics](https://beamanalytics.io/) (shutting down Sept 1, 2026), built on Convex.

**Status:** Spec / pre-build
**Owner:** Rahul Sahani
**Working name:** Beacon _(placeholder — rename freely)_

---

## What this is

Beam Analytics is shutting down. This project replaces it with a self-hosted, cookie-free analytics service that:

- Tracks pageviews + custom events across multiple sites from one instance
- Stores **7 months of existing Beam history** (migrated from parquet exports) alongside new data
- Serves a real-time dashboard with no cookie banner required (GDPR/CCPA-friendly by design)

Primary use case: replace Beam for `rsahani.space`, `rsahani.tech`, and related domains.

## Document map

Read these in order. Each is self-contained; cross-references are explicit.

| Doc | Purpose | Read when |
|-----|---------|-----------|
| [`CLAUDE.md`](./CLAUDE.md) | Agent operating instructions, conventions, guardrails | **First, always** |
| [`docs/PRD.md`](./docs/PRD.md) | Product requirements: problem, goals, scope, features, success criteria | Understanding *what* to build |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | System design, stack, data flow, components, key decisions | Understanding *how* it fits together |
| [`docs/DATA_MODEL.md`](./docs/DATA_MODEL.md) | Convex schema, indexes, Beam→Beacon field mapping | Writing schema or queries |
| [`docs/MIGRATION.md`](./docs/MIGRATION.md) | One-time Beam parquet import spec | Building the importer |
| [`docs/ROADMAP.md`](./docs/ROADMAP.md) | Phased build plan with task checklists | Deciding *what to do next* |

## Tech stack (summary)

- **Backend / DB / cron / ingestion:** [Convex](https://convex.dev)
- **Dashboard:** Next.js (App Router) + Tailwind, deployed on Vercel
- **Tracker:** vanilla JS snippet, ~1–2 KB, zero dependencies
- **Migration:** Python (pyarrow/pandas) → Convex `internalMutation` batch import

Full rationale in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Quick start (for the build agent)

1. Read [`CLAUDE.md`](./CLAUDE.md), then [`docs/ROADMAP.md`](./docs/ROADMAP.md).
2. Start at **Phase 0** in the roadmap. Do not skip ahead — ingestion must work before the dashboard.
3. Build vertically: get one real event from snippet → `httpAction` → DB → dashboard before adding breadth.

## Existing data snapshot

From the Beam export (`data-export-*.parquet`, deduplicated — both uploaded files are identical):

- **4,186 events**, all `page_view` (no custom events were ever used on Beam)
- **Range:** 2025-12-06 → 2026-06-29 (~7 months)
- **6 domains:** `www.rsahani.space` (3,712), `rsahani.space`, `rsahani.vercel.app`, `rsahani.in`, `blue-hour-amber.vercel.app`, `blue-hour-backup.vercel.app`
- **1,412 sessions** (Beam's `uid` is per-session, not a persistent visitor — see [`docs/DATA_MODEL.md`](./docs/DATA_MODEL.md))
- Traffic: mostly **Mobile**, mostly **India**, top non-direct referrer is **Reddit**
