# Roadmap — Beacon

Phased build plan. **Build vertically:** prove one event flows end-to-end before adding breadth. Each phase has an exit criterion; don't advance until it's met.

---

## Phase 0 — Project setup
**Goal:** runnable skeleton.

- [ ] Init Convex project (`npx convex dev`).
- [ ] Init Next.js (App Router + Tailwind) for the dashboard.
- [ ] Add `convex/schema.ts` per `docs/DATA_MODEL.md` §1 (`events`, `dailyStats`, `sites`).
- [ ] Wire Convex client into the Next.js app.

**Exit:** schema deploys; dashboard boots with an empty Convex connection.

---

## Phase 1 — Ingestion vertical slice
**Goal:** one real pageview from a page reaches the DB.

- [ ] `convex/ingest.ts` → `writeEvent` (`internalMutation`).
- [ ] `convex/http.ts` → `POST /track` (`httpAction`): parse body, enrich (geo headers + UA parse), compute `visitorHash`, **drop IP**, call `writeEvent`.
- [ ] `tracker/beacon.js`: send `pageview` on load via `sendBeacon`/`fetch keepalive`; configurable `SITE_ID` + `ENDPOINT`; never throws.
- [ ] Manually embed the snippet on a test page and confirm a row lands in `events`.

**Exit:** loading a test page creates a correct, IP-free `events` row.

---

## Phase 2 — Migration
**Goal:** 7 months of Beam history in the live table.

- [ ] `migration/transform.py`: parquet → `events.jsonl` per `docs/MIGRATION.md` §2. Assert 4,186 rows.
- [ ] `convex/ingest.ts` → `writeEventsBatch` (`internalMutation`, ≤500/call).
- [ ] `migration/import.ts`: chunked import with progress logging.
- [ ] Import into a clean `events` table; spot-check the §3 snapshot.

**Exit:** `events` holds the migrated history; counts match `docs/DATA_MODEL.md` §3.

---

## Phase 3 — Rollups
**Goal:** cheap dashboard reads.

- [ ] `convex/rollup.ts`: compute `dailyStats` for a given site+date from `events` (idempotent).
- [ ] `convex/crons.ts`: schedule the daily rollup.
- [ ] Backfill rollups over 2025-12-06 → 2026-06-29 for all 6 sites.

**Exit:** `dailyStats` populated for all history; recomputing a day is a no-op diff.

---

## Phase 4 — Dashboard core
**Goal:** the views that replace Beam's main screen.

- [ ] `convex/stats.ts`: queries reading `dailyStats` (site + date range).
- [ ] Operator-only access control.
- [ ] Site selector + date-range selector.
- [ ] Metric cards: pageviews, unique visitors, sessions, bounce rate.
- [ ] Charts/lists: pageviews over time, top pages, top referrers, countries, device/browser/OS.

**Exit:** core metrics for any site/range render from `dailyStats`, live-updating.

---

## Phase 5 — Custom events
**Goal:** the one capability beyond Beam parity that's in v1 scope.

- [ ] Extend `beacon.js` with `window.beacon(name, data)`.
- [ ] Ingestion handles `type: "custom"` (`eventName` + `eventData`).
- [ ] Rollup includes `customEventCounts`.
- [ ] Dashboard: custom-events list (name + count) + drill-down into `eventData` (uses `by_site_and_event`).

**Exit:** firing `window.beacon("signup_click", {...})` shows up in the dashboard with its props.

---

## Phase 6 — Cutover & polish
**Goal:** Beacon is the live system.

- [ ] Register all 6 sites in `sites`.
- [ ] Replace Beam snippet with `beacon.js` on each live site.
- [ ] Confirm live events append and roll up.
- [ ] Geo/map view (city + lat/lon already captured).
- [ ] Archive raw parquet as cold backup; decommission Beam.

**Exit:** all owned sites report to Beacon; trends are continuous across the boundary; Beam can be retired before Sept 1, 2026.

---

## Stretch (post-v1, not scheduled)

- **Funnels** — ordered multi-step paths via `sessionId` + `by_session`. Schema already supports it; additive only.
- **Live visitors counter** — Convex reactivity makes "active now" cheap.
- **Email/Slack weekly digest.**
- **Bot filtering** beyond trivial UA checks.

Do not start stretch items until Phase 6 is complete and stable.

---

## Cross-cutting checklist (verify every phase)

- [ ] No cookies, no `localStorage`, no persistent client ID.
- [ ] No raw IP stored anywhere.
- [ ] Bulk writes are batched.
- [ ] Dashboard core reads hit `dailyStats`, not raw scans.
- [ ] Queries behave identically on migrated vs live data.
