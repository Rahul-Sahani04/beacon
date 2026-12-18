# PRD — Beacon Web Analytics

## 1. Problem

Beam Analytics shuts down **September 1, 2026**. It currently provides cookie-free, privacy-compliant web analytics for several personal sites (`rsahani.vercel.app` and related). When it closes, that tracking and ~7 months of historical data disappear unless migrated. Re-hosting on a third party (Plausible, Fathom, PostHog) costs money or re-introduces the same vendor-dependency risk.

## 2. Goal

Build and self-host a cookie-free analytics service that:

1. Replaces Beam for all owned domains with no loss of capability for the features actually used.
2. Imports and retains the full Beam history so trends remain continuous across the cutover.
3. Is extensible — new features (custom events now; funnels later) can be added without re-architecting.

**Non-goal:** building a commercial multi-tenant SaaS. This is single-operator, personal-scale. Design accordingly.

## 3. Users

- **Primary (operator):** the site owner, viewing a private dashboard.
- **Implicit (tracked visitors):** anonymous end-users of the tracked sites. They are never identified, never cookied, and never see the tool.

## 4. Success criteria

- A single JS snippet, pasted into a site, produces pageview data in the dashboard within seconds.
- All 4,186 historical Beam events are queryable alongside new events, with no schema branching.
- Dashboard core views load fast at any history size because they read pre-aggregated rollups, not raw event scans.
- Zero cookies and zero stored PII (verifiable: no IPs in the DB, no client-side identifiers).
- Custom events can be fired from site code with a one-line call and appear in the dashboard.

## 5. Scope

### In scope (v1)

**Tracking**
- Pageview tracking via embedded snippet
- Custom event tracking via a global `window.beacon(name, data)` call
- Multi-site support (one instance, many `siteId`s)
- Server-side enrichment: country/region/city (from request geo), device, browser, OS, referrer, UTM params
- Cookie-free visitor identity (daily-rotating server hash)

**Dashboard**
- Per-site selector
- Date-range selector
- Core metrics: total pageviews, unique visitors (= unique sessions), bounce rate, avg visit duration
- Top pages, top referrers, traffic by country, device/browser/OS breakdown
- Custom events: list event names + counts, drill into event properties
- A geo/map view (Beam captured city + lat/lon — keep this; it's a nice-to-have that's cheap given the data)

**Migration**
- One-time import of Beam parquet exports into the live `events` table

### Out of scope (v1) — deferred, not rejected

- **Funnels** (ordered multi-step conversion paths). Schema keeps `sessionId` so this is addable later — see ROADMAP "Stretch."
- A/B testing tooling
- Real-time "live visitors right now" counter (nice later; Convex reactivity makes it cheap)
- Email reports / alerts
- Public/shareable dashboards
- Bot filtering beyond trivial UA checks

### Explicitly never

- Cookies, fingerprinting beyond coarse daily hashing, cross-site tracking, selling/exporting visitor data, storing raw IPs.

## 6. Functional requirements

| ID | Requirement |
|----|-------------|
| FR-1 | Snippet sends a `pageview` on load with path, referrer, and screen/UA hints. |
| FR-2 | `window.beacon(name, data?)` sends a `custom` event with an arbitrary JSON `data` payload. |
| FR-3 | Ingestion endpoint enriches each event server-side with geo, device, browser, OS from the request, then writes to `events`. |
| FR-4 | Visitor identity is `sha256(ip + userAgent + siteId + utcDate)`; the IP is discarded immediately after. |
| FR-5 | A daily cron rolls raw `events` into `dailyStats` per site. |
| FR-6 | Dashboard core metrics read from `dailyStats`; only drill-downs touch raw `events`. |
| FR-7 | Dashboard is access-controlled (operator-only). |
| FR-8 | Migration imports parquet rows mapped to the live schema in batches. |
| FR-9 | All queries treat migrated and live events identically. |

## 7. Non-functional requirements

- **Privacy:** GDPR/CCPA/PECR-friendly posture — no consent banner required by design.
- **Performance:** core dashboard views O(days-in-range), not O(events). Ingestion latency irrelevant to the host page (fire-and-forget).
- **Cost:** must fit comfortably in Convex + Vercel free tiers at personal-scale traffic.
- **Footprint:** tracker ≤ ~2 KB, zero dependencies, no render-blocking.
- **Resilience:** tracker failures are silent and never affect the host site.

## 8. Reference: what the data actually looks like

See `docs/DATA_MODEL.md` §"Beam export reference" for the full field inventory and the live snapshot (event counts, domains, geo, referrer mix). The build agent should assume the migrated dataset matches that shape exactly.
