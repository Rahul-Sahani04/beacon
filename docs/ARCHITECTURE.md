# Architecture — Beacon

## 1. System overview

```
┌─────────────┐   POST /track    ┌──────────────────────────────────┐
│  Tracked    │ ───────────────► │  Convex httpAction (ingestion)   │
│  site +     │  (fire & forget) │  - parse body                    │
│  beacon.js  │                  │  - enrich: geo, device, UA       │
└─────────────┘                  │  - compute visitorHash (no IP)   │
                                 │  - internalMutation: writeEvent  │
                                 └───────────────┬──────────────────┘
                                                 │
                                                 ▼
                                    ┌───────────────────────────┐
   ┌──────────────────┐ jobs + cron │   events  (raw log)       │
                                    │   pendingRollups (queue)  │
   │ rollup.ts        │ ◄───────────│   dailyStats (aggregates) │
   │ daily aggregate  │ ──writes──► │   sites (registry)        │
   └──────────────────┘             └─────────────┬─────────────┘
                                                  │ reactive query
                                                  ▼
                                    ┌───────────────────────────┐
                                    │ Next.js dashboard (Vercel)│
                                    │ reads dailyStats (fast);  │
                                    │ raw events for drill-down │
                                    └───────────────────────────┘

   migration/  parquet ──transform.py──► JSONL ──import.ts──► writeEventsBatch ──► events
```

## 2. Components

### 2.1 Tracker (`tracker/beacon.js`)
Vanilla JS, ~1–2 KB, no deps. Responsibilities: send a `pageview` on load; expose `window.beacon(name, data)` for custom events; collect only what the client knows cheaply (path, referrer, screen size hint). All geo/UA enrichment is server-side, so the client payload stays tiny and the snippet stays dumb. Uses `fetch` with `keepalive` (or `navigator.sendBeacon`) so events survive page unload. Never throws.

### 2.2 Ingestion (`convex/http.ts` → `convex/ingest.ts`)
A Convex `httpAction` exposes `POST /track`. It:
1. Parses the JSON body.
2. Reads the User-Agent and the optional country code from the Cloudflare header.
3. Parses UA → browser/OS/device.
4. Computes `visitorHash` from IP + UA + siteId + UTC date, then **drops the IP**.
5. Calls `internalMutation` `writeEvent` to check registration, persist the event and schedule a rollup in one transaction.

`httpAction` is chosen over a Next.js API route so ingestion lives next to the DB with no extra hop and no separate deployment. Direct writes are fine at personal scale; if volume ever spikes, a batching edge buffer can be added in front without changing the schema (see §5).

### 2.3 Storage (`convex/schema.ts`)
The schema includes `events` for the raw log, `dailyStats` for site/day summaries, `sites` for the registry and `pendingRollups` to group incoming hits by site and UTC date. See [the schema](../convex/schema.ts).

### 2.4 Rollups (`convex/rollup.ts` + `convex/crons.ts`)
The first live event schedules a refresh after five seconds. More events for that site and date share the pending refresh. A new hit can retry a stale job after a minute. The nightly cron schedules reconciliation of yesterday’s events, one transaction per site. This keeps dashboard reads cheap and bounded by date range, not total event count — the single most important performance decision in the system. Rollups are idempotent (recomputing a day overwrites it), so re-runs and backfills after migration are safe.

### 2.5 Dashboard (`dashboard/`)
Next.js App Router + Tailwind. Core metric views subscribe to `dailyStats` via Convex's reactive `query` (live updates for free). Drill-downs (e.g. the latest 20 occurrences of a custom event) query raw `events` with the appropriate index. Both query paths verify an operator identity. The Next.js server exchanges a signed session cookie for a five-minute ES256 token. Convex verifies the token using the public key in `BEACON_JWKS`.

### 2.6 Migration (`migration/`)
One-time. `transform.py` reads the Beam parquet, maps to the Beacon event shape, emits JSONL. `import.ts` reads JSONL and pushes through `writeEventsBatch` (≤500/call). After import, run the rollup over the historical date range to populate `dailyStats`. The live collector checks site registration. The bulk import path is internal and permits later registration.

## 3. Key decisions

| Decision | Choice | Why |
|----------|--------|-----|
| Backend platform | Convex only | DB + cron + HTTP + reactivity + auth in one; no Firebase needed. Matches operator's existing Convex experience (`internalAction`/`internalMutation` pattern). |
| Ingestion location | Convex `httpAction` | Co-located with DB, no extra hop, single deploy. |
| Visitor identity | Daily-rotating server hash | Accurate daily-uniques with zero cookies and zero persistent ID. Same approach as Plausible/Fathom. |
| Read performance | Pre-aggregated `dailyStats` via scheduled jobs | Dashboard cost scales with days viewed, not events stored. |
| Multi-site | `siteId` on every row | Beam already tracked 6 domains under one account; mirror that. |
| Geo richness | Keep city + lat/lon | Beam captured it; enables a map view at no extra cost. |
| Funnels | Deferred, but keep `sessionId` | Avoids a migration later; funnels become an additive feature. |

## 4. Data flow rules

- Client sends minimal data; server enriches. Never trust client-provided geo/UA-derived fields.
- IP is transient: used for hashing + geo, never stored.
- `events` is append-only. Corrections happen at the rollup layer, not by mutating raw events.
- `dailyStats` is derived and disposable — it can always be rebuilt from `events`.

## 5. Scaling escape hatch (not v1 work)

If traffic ever outgrows direct writes: insert a Cloudflare Worker / Vercel Edge function in front of `/track` that buffers and batches events, then calls `writeEventsBatch`. Schema and dashboard are unaffected. Documented here only so the v1 design doesn't paint into a corner — **do not build this in v1.**

## 6. Deployment

- Convex: its own deployment (`npx convex deploy`); ingestion URL is `https://<deployment>.convex.site/track`.
- Dashboard: Vercel, env-wired to the Convex deployment.
- Tracker: Convex serves a shared `GET /beacon.js`. It reads the registered site ID from the script element and resolves `/track` relative to its own URL. Static and inline builds remain available.
