# Data Model — Beacon

## 1. Convex schema

Target file: `convex/schema.ts`. Timestamps are epoch ms (UTC) as `number`.

```ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Raw append-only event log. Migrated Beam data and live data both land here.
  events: defineTable({
    siteId: v.string(),                 // canonical multi-site key (was Beam `domain`)
    type: v.union(v.literal("pageview"), v.literal("custom")),

    // page context
    path: v.string(),                   // Beam `pathname`
    title: v.optional(v.string()),
    referrer: v.optional(v.string()),   // "Direct" normalized to undefined
    locale: v.optional(v.string()),

    // identity (cookie-free, non-persistent)
    visitorHash: v.string(),            // sha256(ip+ua+siteId+utcDate); Beam `uid` on import
    sessionId: v.string(),              // kept for future funnels; Beam `session_id` on import

    // device / client
    device: v.optional(v.string()),     // Mobile | Desktop | Laptop | Tablet (Beam `screen_size`)
    browser: v.optional(v.string()),
    browserVersion: v.optional(v.string()),
    os: v.optional(v.string()),
    osVersion: v.optional(v.string()),

    // geo
    country: v.optional(v.string()),
    countryCode: v.optional(v.string()),
    region: v.optional(v.string()),
    regionName: v.optional(v.string()),
    city: v.optional(v.string()),
    lat: v.optional(v.number()),
    lon: v.optional(v.number()),
    timezone: v.optional(v.string()),

    // acquisition
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
    utmContent: v.optional(v.string()),
    utmTerm: v.optional(v.string()),

    // custom events
    eventName: v.optional(v.string()),  // set when type === "custom"
    eventData: v.optional(v.any()),     // arbitrary JSON props

    timestamp: v.number(),              // epoch ms UTC (Beam `timestamp_utc`)
  })
    .index("by_site_and_time", ["siteId", "timestamp"])
    .index("by_session", ["sessionId"])
    .index("by_site_and_event", ["siteId", "eventName"]),

  // Pre-aggregated per site/day. Disposable — always rebuildable from `events`.
  dailyStats: defineTable({
    siteId: v.string(),
    date: v.string(),                   // "YYYY-MM-DD" (UTC)
    pageviews: v.number(),
    uniqueVisitors: v.number(),         // distinct visitorHash that day
    sessions: v.number(),
    bounceRate: v.number(),             // 0..1
    avgDurationSec: v.optional(v.number()),
    topPaths: v.array(v.object({ path: v.string(), count: v.number() })),
    topReferrers: v.array(v.object({ referrer: v.string(), count: v.number() })),
    countries: v.array(v.object({ country: v.string(), count: v.number() })),
    devices: v.array(v.object({ device: v.string(), count: v.number() })),
    browsers: v.array(v.object({ browser: v.string(), count: v.number() })),
    customEventCounts: v.array(v.object({ name: v.string(), count: v.number() })),
  }).index("by_site_and_date", ["siteId", "date"]),

  // Site registry + display config.
  sites: defineTable({
    siteId: v.string(),                 // e.g. "www.rsahani.space"
    displayName: v.string(),
    createdAt: v.number(),
  }).index("by_siteId", ["siteId"]),
});
```

### Index rationale
- `by_site_and_time` — primary access pattern: events for a site within a date range (rollups, drill-downs).
- `by_session` — funnels later; session reconstruction.
- `by_site_and_event` — custom-event drill-downs by name.
- `dailyStats.by_site_and_date` — the dashboard's hot path.

## 2. Beam → Beacon field mapping

Beam exports 35 columns. Mapping for the importer (`migration/transform.py`):

| Beam column | Beacon field | Transform |
|-------------|--------------|-----------|
| `timestamp_utc` | `timestamp` | to epoch ms (UTC) |
| `domain` | `siteId` | verbatim |
| `name` (`page_view`) | `type` | `"page_view"` → `"pageview"` |
| `pathname` | `path` | verbatim |
| `title` | `title` | verbatim |
| `referrer` | `referrer` | `"Direct"` / empty → omit |
| `locale` | `locale` | verbatim |
| `uid` | `visitorHash` | stringify (Beam `uid` is per-session — see §4) |
| `session_id` | `sessionId` | verbatim |
| `screen_size` | `device` | verbatim (Mobile/Desktop/Laptop/Tablet) |
| `browser` | `browser` | verbatim |
| `browser_version` | `browserVersion` | verbatim |
| `operating_system` | `os` | verbatim |
| `operating_system_version` | `osVersion` | verbatim |
| `country` | `country` | verbatim |
| `country_code` | `countryCode` | verbatim |
| `region` | `region` | verbatim |
| `region_name` | `regionName` | verbatim |
| `city` | `city` | verbatim |
| `lat`, `lon` | `lat`, `lon` | float (drop NaN) |
| `timezone` | `timezone` | verbatim |
| `utm_source/medium/campaign/content/term` | `utmSource/...` | empty → omit |
| `hash`, `token`, `zip`, `currency`, `isp`, `continent`, `continent_code` | — | **dropped** (not needed for v1 dashboard) |

For migrated rows: `eventName`/`eventData` are unset (no custom events existed in Beam). `type` is always `"pageview"`.

## 3. Beam export reference (live snapshot)

From the actual export (both uploaded parquet files are byte-identical; use one):

- **Rows:** 4,186 — all `name == "page_view"`. **No custom events.**
- **Range:** 2025-12-06 08:19 UTC → 2026-06-29 17:46 UTC.
- **Domains (`siteId`):**
  - `www.rsahani.space` — 3,712
  - `rsahani.space` — 306
  - `rsahani.vercel.app` — 86
  - `www.rsahani.in` — 45
  - `blue-hour-amber.vercel.app` — 32
  - `blue-hour-backup.vercel.app` — 5
- **Sessions:** 1,412. **Distinct `uid`:** 1,412 (1:1 — see §4).
- **Top paths:** `/` (1,755), `/about` (1,034), `/projects` (369), `/hobbies` (191), `/guestbook` (178), `/gaming` (164), `/contact` (84), `/admin` (59).
- **Top referrers:** Direct (2,611), `android-app://com.reddit.frontpage/` (871), `reddit.com` (317), `linkedin.com` (56), `github.com` (54), `l.instagram.com` (49).
- **Top countries:** India (3,098), US (434), UK (109), Pakistan (69), Indonesia (44).
- **Devices:** Mobile (2,079), Desktop (1,335), Laptop (674), Tablet (98).
- **Always-empty columns:** `utm_campaign`, `utm_term`.

## 4. Critical modeling note: Beam `uid` is per-session

Distinct `uid` count (1,412) exactly equals distinct `session_id` count (1,412). Beam's `uid` is **not** a persistent cross-session visitor ID — it is effectively session-scoped. Consequences:

- "Unique visitors" in Beam == "unique sessions". Beacon's `uniqueVisitors` (distinct `visitorHash`) is defined the same way, so historical and live numbers stay consistent.
- Do **not** present migrated `uid` as a long-lived visitor identity in the dashboard.
- On import, map `uid → visitorHash` directly; it already carries the right (session-scoped) semantics.

## 5. Derived metric definitions

- **uniqueVisitors:** count of distinct `visitorHash` in the period.
- **sessions:** count of distinct `sessionId` in the period.
- **bounceRate:** sessions with exactly one pageview ÷ total sessions.
- **avgDurationSec:** mean of (last − first event timestamp) per multi-event session. Single-event sessions count as 0 duration. (Optional in v1 if duration data is noisy.)
