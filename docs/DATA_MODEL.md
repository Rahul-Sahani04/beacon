# Data Model — Beacon

## 1. Convex schema

The [Convex schema](../convex/schema.ts) is the source of truth for stored fields and validators. Timestamps use UTC milliseconds. Both live and imported data use the same event fields.

| Table | Purpose | Access pattern |
|---|---|---|
| `sites` | Registered domains and dashboard names | Lookup by site ID |
| `events` | Raw pageviews and custom events | Site and timestamp for daily rollups, or site, type, name and timestamp for recent event properties |
| `pendingRollups` | One pending refresh per active site and date | Exact site ID and UTC date |
| `dailyStats` | Rebuildable counts, session metrics and daily top lists | Site and inclusive UTC date range |

Campaign and operating-system lists are optional on historical summaries. Recomputing a day uses the stored raw events. Event property queries return only the path, timestamp and custom data.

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

- **Rows:** 86 — all `name == "page_view"` for `rsahani.vercel.app`. **No custom events.**
- **Range:** 2025-12-06 08:19 UTC → 2026-06-29 17:46 UTC.
- **Domains (`siteId`):**
  - `rsahani.vercel.app` — 86
- **Sessions:** 86. **Distinct `uid`:** 86 (1:1 — see §4).
- **Top paths:** `/` (86).
- **Top referrers:** Direct (72), `reddit.com` (8), `github.com` (4), `l.instagram.com` (2).
- **Top countries:** India (82), US (4).
- **Devices:** Mobile (58), Desktop (28), Laptop (0), Tablet (0).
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
