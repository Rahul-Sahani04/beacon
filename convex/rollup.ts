import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { MutationCtx } from "./_generated/server";

const TOP_N = 20;

function counter(items: (string | undefined)[]): [string, number][] {
  const map = new Map<string, number>();
  for (const item of items) {
    if (item) map.set(item, (map.get(item) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

function getYesterdayUTC(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function computeAndSave(ctx: MutationCtx, siteId: string, date: string) {
  const dayStart = new Date(date + "T00:00:00.000Z").getTime();
  const dayEnd = dayStart + 86_400_000;

  // DECISION: .collect() is safe here — personal-scale traffic is hundreds of events/day max
  const events = await ctx.db
    .query("events")
    .withIndex("by_site_and_time", (q) =>
      q.eq("siteId", siteId).gte("timestamp", dayStart).lt("timestamp", dayEnd)
    )
    .collect();

  if (events.length === 0) return; // nothing to store for empty days

  const pageviews = events.filter((e) => e.type === "pageview");
  const customEvents = events.filter((e) => e.type === "custom");

  const uniqueVisitors = new Set(pageviews.map((e) => e.visitorHash)).size;

  // Per-session timestamps (pageviews only)
  const sessionTs = new Map<string, number[]>();
  for (const e of pageviews) {
    const ts = sessionTs.get(e.sessionId) ?? [];
    ts.push(e.timestamp);
    sessionTs.set(e.sessionId, ts);
  }

  const sessions = sessionTs.size;
  let bounced = 0;
  let totalDurationMs = 0;
  let multiCount = 0;
  for (const ts of sessionTs.values()) {
    if (ts.length === 1) {
      bounced++;
    } else {
      totalDurationMs += ts.reduce((a, b) => Math.max(a, b)) - ts.reduce((a, b) => Math.min(a, b));
      multiCount++;
    }
  }

  const stats = {
    siteId,
    date,
    pageviews: pageviews.length,
    uniqueVisitors,
    sessions,
    bounceRate: sessions > 0 ? bounced / sessions : 0,
    avgDurationSec: multiCount > 0 ? totalDurationMs / multiCount / 1000 : undefined,
    topPaths: counter(pageviews.map((e) => e.path)).slice(0, TOP_N).map(([path, count]) => ({ path, count })),
    topReferrers: counter(pageviews.map((e) => e.referrer)).slice(0, TOP_N).map(([referrer, count]) => ({ referrer, count })),
    countries: counter(pageviews.map((e) => e.country)).slice(0, TOP_N).map(([country, count]) => ({ country, count })),
    devices: counter(pageviews.map((e) => e.device)).map(([device, count]) => ({ device, count })),
    browsers: counter(pageviews.map((e) => e.browser)).slice(0, TOP_N).map(([browser, count]) => ({ browser, count })),
    customEventCounts: counter(customEvents.map((e) => e.eventName)).map(([name, count]) => ({ name, count })),
  };

  // Idempotent upsert
  const existing = await ctx.db
    .query("dailyStats")
    .withIndex("by_site_and_date", (q) => q.eq("siteId", siteId).eq("date", date))
    .unique();

  if (existing) {
    await ctx.db.replace(existing._id, stats);
  } else {
    await ctx.db.insert("dailyStats", stats);
  }
}

export const rollupDate = internalMutation({
  args: { siteId: v.string(), date: v.string() },
  handler: async (ctx, { siteId, date }) => {
    await computeAndSave(ctx, siteId, date);
  },
});

export const rollupDateBatch = internalMutation({
  args: { pairs: v.array(v.object({ siteId: v.string(), date: v.string() })) },
  handler: async (ctx, { pairs }) => {
    for (const { siteId, date } of pairs) {
      await computeAndSave(ctx, siteId, date);
    }
    return pairs.length;
  },
});

// Called by cron — rolls up yesterday for every registered site
export const rollupYesterday = internalMutation({
  args: {},
  handler: async (ctx) => {
    const yesterday = getYesterdayUTC();
    const sites = await ctx.db.query("sites").collect();
    for (const site of sites) {
      await computeAndSave(ctx, site.siteId, yesterday);
    }
  },
});
