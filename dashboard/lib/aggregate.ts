import type { Doc } from "./convex";

type Row = Omit<Doc<"dailyStats">, "_id" | "_creationTime" | "siteId">;

function mergeMap<T extends Record<string, unknown>>(arrays: T[][], key: keyof T): [string, number][] {
  const m = new Map<string, number>();
  for (const arr of arrays) {
    for (const item of arr) {
      const k = item[key] as string;
      if (k) m.set(k, (m.get(k) ?? 0) + (item.count as number));
    }
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export function aggregate(rows: Row[]) {
  if (!rows.length) return null;

  const pageviews = rows.reduce((s, r) => s + r.pageviews, 0);
  const sessions = rows.reduce((s, r) => s + r.sessions, 0);
  const uniqueVisitors = rows.reduce((s, r) => s + r.uniqueVisitors, 0);
  const bounceRate = sessions ? rows.reduce((s, r) => s + r.bounceRate * r.sessions, 0) / sessions : 0;

  // Daily durations exclude bounces. Recover that same denominator for legacy rows.
  let durationSessions = 0;
  let totalDuration = 0;
  for (const row of rows) {
    if (row.avgDurationSec == null) continue;
    const engaged = Math.round(row.sessions * (1 - row.bounceRate));
    durationSessions += engaged;
    totalDuration += row.avgDurationSec * engaged;
  }
  const avgDurationSec = durationSessions ? totalDuration / durationSessions : undefined;

  return {
    pageviews,
    uniqueVisitors,
    sessions,
    bounceRate,
    avgDurationSec,
    topPaths: mergeMap(
      rows.map((r) => r.topPaths),
      "path",
    ).slice(0, 20),
    topReferrers: mergeMap(
      rows.map((r) => r.topReferrers),
      "referrer",
    ).slice(0, 20),
    countries: mergeMap(
      rows.map((r) => r.countries),
      "country",
    ).slice(0, 20),
    devices: mergeMap(
      rows.map((r) => r.devices),
      "device",
    ),
    browsers: mergeMap(
      rows.map((r) => r.browsers),
      "browser",
    ).slice(0, 10),
    operatingSystems: mergeMap(
      rows.map((r) => r.operatingSystems ?? []),
      "os",
    ).slice(0, 10),
    campaigns: mergeMap(
      rows.map((r) => r.campaigns ?? []),
      "campaign",
    ).slice(0, 20),
    customEvents: mergeMap(
      rows.map((r) => r.customEventCounts),
      "name",
    ).slice(0, 20),
  };
}

export function buildChartData(rows: Row[], startDate: string, endDate: string) {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const result: { date: string; pageviews: number; visitors: number; sessions: number }[] = [];
  const d = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");
  while (d <= end) {
    const date = d.toISOString().slice(0, 10);
    const r = byDate.get(date);
    result.push({
      date,
      pageviews: r?.pageviews ?? 0,
      visitors: r?.uniqueVisitors ?? 0,
      sessions: r?.sessions ?? 0,
    });
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return result;
}

/** Percent change from previous → current. Null when previous is 0/empty. */
export function pctChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return (current - previous) / previous;
}

export function fmtDelta(ratio: number | null): string | undefined {
  if (ratio == null || !isFinite(ratio)) return undefined;
  const sign = ratio > 0 ? "+" : "";
  return `${sign}${(ratio * 100).toFixed(1)}% vs prev`;
}

export function fmtDuration(sec: number | undefined): string {
  if (sec == null) return "—";
  const m = Math.floor(Math.round(sec) / 60);
  const s = Math.round(sec) % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function fmtPct(n: number): string {
  return (n * 100).toFixed(1) + "%";
}

/** Numeric daily totals only. Never include raw events or visitor identifiers. */
export function dailyCsv(rows: Row[], startDate: string, endDate: string) {
  const days = buildChartData(rows, startDate, endDate);
  return (
    [
      "date_utc,pageviews,daily_visitors,sessions",
      ...days.map((day) => [day.date, day.pageviews, day.visitors, day.sessions].join(",")),
    ].join("\r\n") + "\r\n"
  );
}
