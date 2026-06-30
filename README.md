# Beacon — Self-Hosted Web Analytics

Privacy-first, cookie-free analytics on [Convex](https://convex.dev). Built to replace [Beam Analytics](https://beamanalytics.io/) (shutting down Sept 1, 2026), with 7 months of migrated history and a real-time multi-site dashboard.

> Built by [Rahul Sahani](https://www.rsahani.space) with the help of [Claude](https://claude.ai) (Anthropic).

---

## Features

- **Cookie-free** — visitor identity is a server-computed daily-rotating hash of `IP + UA + siteId + date`. IP is discarded after hashing. No cookie banner needed.
- **Multi-site** — one Convex instance, one dashboard, up to N sites.
- **Migrated history** — 4,186 Beam events (Dec 2025 → Jun 2026) imported alongside live data in the same table.
- **Pre-aggregated reads** — dashboard queries `dailyStats`, not raw events. O(days) not O(events).
- **Custom events** — `window.beacon("event_name", data)` from any page. Shows up in the dashboard automatically.
- **Nightly rollup** — cron runs at 2am UTC, rolls yesterday's events into `dailyStats`.

---

## Stack

| Layer | Tech |
|-------|------|
| Backend / DB / cron | [Convex](https://convex.dev) |
| Ingestion endpoint | Convex `httpAction` (`POST /track`) |
| Dashboard | Next.js 16 (App Router) + Tailwind + Recharts |
| Tracker snippet | Vanilla JS IIFE, ~1 KB, zero dependencies |
| Migration | Python (pyarrow) → `internalMutation` batch import |

---

## Repo layout

```
beacon/
├── convex/           # Backend: schema, HTTP action, rollups, cron, queries
│   ├── schema.ts
│   ├── http.ts       # POST /track ingestion endpoint
│   ├── ingest.ts     # writeEvent / writeEventsBatch
│   ├── rollup.ts     # computeAndSave → dailyStats
│   ├── stats.ts      # listSites, getDailyStats (public queries)
│   ├── admin.ts      # seedSite, clearEvents
│   └── crons.ts      # daily rollup at 2am UTC
├── dashboard/        # Next.js app — login + analytics dashboard
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── _components/
│   │   │   ├── Dashboard.tsx      # main view with useQuery
│   │   │   ├── PageviewsChart.tsx # Recharts AreaChart
│   │   │   └── TopList.tsx        # reusable bar-list
│   │   └── login/
│   │       ├── page.tsx
│   │       └── actions.ts         # server actions: login / logout
│   ├── lib/
│   │   ├── aggregate.ts           # client-side rollup across date rows
│   │   └── convex.ts              # re-exports generated api
│   └── proxy.ts                   # auth middleware (checks _ba cookie)
├── tracker/
│   ├── beacon.js                  # tracker template (configure SITE_ID + ENDPOINT)
│   ├── build.sh                   # generates per-site files from the template
│   ├── sites/                     # ready-to-embed per-site tracker files
│   └── BeaconScript.tsx           # Next.js component — reads from NEXT_PUBLIC_ env vars
└── migration/
    ├── transform.py               # parquet → events.jsonl (Beacon shape)
    ├── import.ts                  # pushes JSONL into Convex via writeEventsBatch
    └── backfill.ts                # seeds sites + runs rollupDateBatch for all dates
```

---

## How it works

### Ingestion

When a user visits a tracked site, the tracker snippet fires immediately:

1. Reads `path`, `referrer`, `device` (from screen width), UTM params, language
2. Assigns a `sessionId` from `sessionStorage` (tab-scoped, clears on close)
3. POSTs to `https://<your-deployment>.convex.site/track` via `sendBeacon`

Convex receives the event, computes `sha256(ip + ua + siteId + date)` as the `visitorHash` (IP is never stored), parses the UA server-side, and writes the event to the `events` table.

### Rollup

Every night at 2am UTC a cron calls `rollupYesterday`. For each registered site it:
- Queries all events for that site × date using the `by_site_and_time` index
- Computes pageviews, unique visitors, sessions, bounce rate, avg duration, top-N paths / referrers / countries / devices / browsers / custom events
- Upserts a single row in `dailyStats`

The dashboard reads only from `dailyStats` — a date-range query, never a full events scan.

### Dashboard

Protected by a single `DASHBOARD_TOKEN` env var. The `proxy.ts` middleware checks the `_ba` httpOnly cookie on every request before Next.js renders anything.

Uses Convex's reactive `useQuery` — the dashboard live-updates without polling.

---

## Local development

```bash
# 1. Install root deps (Convex CLI + ua-parser-js)
cd beacon && npm install

# 2. Start Convex dev (syncs functions, opens dashboard)
npm run convex:dev

# 3. In a second terminal, start the Next.js dashboard
cd dashboard && npm install && npm run dev
# → http://localhost:3001
```

Copy `dashboard/.env.local.example` → `dashboard/.env.local` and fill in:

```env
NEXT_PUBLIC_CONVEX_URL=https://<your-deployment>.convex.cloud
NEXT_PUBLIC_CONVEX_SITE_URL=https://<your-deployment>.convex.site
DASHBOARD_TOKEN=<run: openssl rand -hex 32>
```

---

## Deployment

### 1 — Deploy Convex to production

```bash
cd beacon
npx convex deploy
```

### 2 — Re-run migration against production

```bash
CONVEX_DEPLOYMENT=prod:<name> node --experimental-strip-types migration/import.ts
CONVEX_DEPLOYMENT=prod:<name> node --experimental-strip-types migration/backfill.ts
```

### 3 — Deploy dashboard to Vercel

Set root directory to `beacon/dashboard`. Add these env vars in Vercel:

| Key | Value |
|-----|-------|
| `NEXT_PUBLIC_CONVEX_URL` | `https://<prod>.convex.cloud` |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | `https://<prod>.convex.site` |
| `DASHBOARD_TOKEN` | your 64-char hex token |

### 4 — Embed tracker on each site

**For Next.js sites:** copy `tracker/BeaconScript.tsx` into the site, add two env vars, and mount `<BeaconScript />` in `layout.tsx`:

```tsx
// app/layout.tsx
import { BeaconScript } from "./_components/BeaconScript";
// inside <body>:
<BeaconScript />
```

```env
NEXT_PUBLIC_BEACON_SITE_ID=rsahani.space
NEXT_PUBLIC_BEACON_ENDPOINT=https://<prod>.convex.site/track
```

**For any other site:** use the pre-built file from `tracker/sites/<siteId>.js` — embed it inline or serve from `/public/`. To regenerate after changing the endpoint:

```bash
bash tracker/build.sh
```

---

## Registered sites

| Display name | `NEXT_PUBLIC_BEACON_SITE_ID` |
|---|---|
| rsahani.space (www) | `www.rsahani.space` |
| rsahani.space | `rsahani.space` |
| rsahani.in (www) | `www.rsahani.in` |
| rsahani.vercel.app | `rsahani.vercel.app` |
| blue-hour-amber | `blue-hour-amber.vercel.app` |
| blue-hour-backup | `blue-hour-backup.vercel.app` |

---

## Custom events

From any tracked page:

```js
window.beacon("signup_click", { plan: "pro" });
window.beacon("video_played", { id: "intro" });
```

Events appear in the **Custom Events** panel on the dashboard once the nightly rollup runs (or after a manual `convex run rollup:rollupDate`).

---

## Privacy

- No cookies. No `localStorage`. No persistent client-side identifier.
- Raw IP is used only to compute the visitor hash, then discarded — never stored.
- `visitorHash` rotates daily, making cross-day tracking impossible by design.
- GDPR/CCPA-friendly: nothing requires consent.

---

## Built with

- [Convex](https://convex.dev) — backend, database, cron, HTTP actions
- [Next.js](https://nextjs.org) — dashboard
- [Recharts](https://recharts.org) — pageview chart
- [Tailwind CSS](https://tailwindcss.com) — styling
- [Claude](https://claude.ai) (Anthropic) — this project was designed and built with the help of Claude Code
