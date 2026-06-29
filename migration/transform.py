#!/usr/bin/env python3
"""Transform Beam parquet export → Beacon events.jsonl.

Usage:
  python3 migration/transform.py          (from beacon/)
  /tmp/beacon-venv/bin/python3 migration/transform.py
"""
import json
import math
import sys
from pathlib import Path

import pandas as pd

PARQUET = Path(__file__).parent.parent / "data-export-1296d87d-34dd-4664-8e37-16da1f63ffdc.parquet"
OUTPUT = Path(__file__).parent / "events.jsonl"

OMIT_REFERRERS = {"Direct", ""}


def str_or_none(v) -> str | None:
    """Return None for missing/empty values, str otherwise."""
    if v is None or (isinstance(v, float) and math.isnan(v)) or str(v).strip() == "":
        return None
    return str(v)


def transform_row(row: pd.Series) -> dict:
    event: dict = {
        "siteId": str(row["domain"]),
        "type": "pageview",
        "path": str(row["pathname"]),
        "visitorHash": str(int(row["uid"])),  # float64 uid → integer string
        "sessionId": str(row["session_id"]),
        "timestamp": int(row["timestamp_utc"].timestamp() * 1000),
    }

    # Optional string fields — omit if missing/empty
    for src, dst in [
        ("title",                    "title"),
        ("locale",                   "locale"),
        ("screen_size",              "device"),
        ("browser",                  "browser"),
        ("browser_version",          "browserVersion"),
        ("operating_system",         "os"),
        ("operating_system_version", "osVersion"),
        ("country",                  "country"),
        ("country_code",             "countryCode"),
        ("region",                   "region"),
        ("region_name",              "regionName"),
        ("city",                     "city"),
        ("timezone",                 "timezone"),
    ]:
        v = str_or_none(row.get(src))
        if v:
            event[dst] = v

    # Referrer: omit if "Direct" or empty
    ref = str(row.get("referrer", "")).strip()
    if ref and ref not in OMIT_REFERRERS:
        event["referrer"] = ref

    # Geo coordinates: omit if NaN
    for col, key in [("lat", "lat"), ("lon", "lon")]:
        v = row.get(col)
        if v is not None and not (isinstance(v, float) and math.isnan(v)):
            event[key] = float(v)

    # UTM: omit empty (utm_campaign and utm_term are always empty per spec)
    for src, dst in [
        ("utm_source",   "utmSource"),
        ("utm_medium",   "utmMedium"),
        ("utm_campaign", "utmCampaign"),
        ("utm_content",  "utmContent"),
        ("utm_term",     "utmTerm"),
    ]:
        v = str_or_none(row.get(src))
        if v:
            event[dst] = v

    return event


def main():
    df = pd.read_parquet(PARQUET)
    rows_in = len(df)

    events = [transform_row(row) for _, row in df.iterrows()]
    rows_out = len(events)
    site_ids = sorted({e["siteId"] for e in events})

    assert rows_out == rows_in, f"Row count mismatch: {rows_in} in, {rows_out} out"
    assert rows_in == 4186, f"Expected 4186 rows, got {rows_in}"
    assert len(site_ids) == 6, f"Expected 6 siteIds, got {len(site_ids)}: {site_ids}"

    OUTPUT.write_text("\n".join(json.dumps(e) for e in events) + "\n", encoding="utf-8")

    print(f"rows_in={rows_in} rows_out={rows_out} siteIds={site_ids}", file=sys.stderr)
    print(f"Written → {OUTPUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
