# Migration — Beam → Beacon

One-time import of Beam's parquet exports into the live `events` table, followed by a rollup backfill.

## 0. Inputs

- `data-export-*.parquet` — Beam export(s). **Both uploaded files are byte-identical (same MD5); deduplicate to one before importing.**
- Schema + field mapping: `docs/DATA_MODEL.md` §2.
- Snapshot of expected contents: `docs/DATA_MODEL.md` §3.

## 1. Pipeline

```
parquet ──(transform.py)──► events.jsonl ──(import.ts)──► writeEventsBatch ──► events
                                                                              │
                                                          ──(rollup over historical range)──► dailyStats
```

Three steps: **transform**, **import**, **backfill rollups**. Each is independently re-runnable.

## 2. Step 1 — Transform (`migration/transform.py`)

Reads parquet, maps each row to the Beacon event shape, writes JSONL (one JSON object per line).

Requirements:
- Use `pandas` + `pyarrow`.
- Apply the mapping table in `docs/DATA_MODEL.md` §2 exactly.
- `timestamp_utc` → epoch ms integer.
- `name == "page_view"` → `type: "pageview"`.
- Normalize `referrer == "Direct"` and empty strings → omit the field.
- Omit empty UTM fields (`utm_campaign`, `utm_term` are always empty).
- Drop `hash`, `token`, `zip`, `currency`, `isp`, `continent`, `continent_code`.
- Coerce `uid` to string for `visitorHash`; drop `lat`/`lon` when NaN.
- Filter to only `rsahani.vercel.app` siteId events.
- Emit a final summary line to stderr: row count in, row count out, distinct siteIds — should be 1 siteId (rsahani.vercel.app).

Output: `migration/events.jsonl`.

> Validation gate: the transform's reported counts must match `docs/DATA_MODEL.md` §3 (should match the row count in the parquet for rsahani.vercel.app; 1 siteId).

## 3. Step 2 — Import (`migration/import.ts` + `convex/ingest.ts`)

### Convex side — batch writer (`convex/ingest.ts`)

```ts
import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

export const writeEventsBatch = internalMutation({
  args: { events: v.array(v.any()) }, // shape validated upstream by transform
  handler: async (ctx, { events }) => {
    for (const e of events) {
      await ctx.db.insert("events", e);
    }
    return events.length;
  },
});
```

### Importer side (`migration/import.ts`)

- Read `events.jsonl`.
- Chunk into batches of **≤500**.
- Call `writeEventsBatch` per chunk via the Convex client.
- Log progress (`imported X / 4186`).
- **Idempotency:** the import is not naturally idempotent (no natural key). To make re-runs safe, either (a) run only against an empty `events` table, or (b) add a transient `importBatchId` and a guard that clears prior import rows first. Default to (a) — import once into a clean table. Document whichever is chosen with a `// DECISION:` note.

## 4. Step 3 — Backfill rollups

After import, run the same `rollup` logic used by the daily cron, but over the historical range **2025-12-06 → 2026-06-29**, for every siteId. This populates `dailyStats` so the dashboard shows history immediately. Rollups are idempotent, so this is safe to re-run.

## 5. Cutover

1. Deploy Convex (schema + functions) to a clean deployment.
2. Run transform → import → rollup backfill. Verify dashboard shows the historical snapshot (spot-check: `/` is the top path on `rsahani.vercel.app`; India is the top country).
3. Register the 1 site in the `sites` table.
4. Swap each live site's Beam snippet for `beacon.js` (correct `SITE_ID`, correct `ENDPOINT`). From this point new events append to the same table.
5. Confirm live events arrive and that today's `dailyStats` updates after the next cron (or trigger a manual rollup).
6. Export and archive the raw parquet somewhere durable as a cold backup before decommissioning Beam.

## 6. Acceptance

- `events` contains exactly the migrated count plus any live events since cutover.
- A query for `rsahani.vercel.app` over the historical range reproduces the §3 snapshot totals.
- No row has a stored IP or any dropped/Beam-only column.
- Dashboard renders continuous trends across the Beam→Beacon boundary with no visible seam.
