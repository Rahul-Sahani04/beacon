import { env, mutation, query, type QueryCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";

async function requireOperator(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (identity?.issuer !== "https://beacon.invalid" || identity.subject !== "operator") {
    throw new ConvexError("Operator access required");
  }
}

const MAX_SITES = 100;

export const addSite = mutation({
  args: { domain: v.string(), displayName: v.optional(v.string()) },
  handler: async (ctx, { domain, displayName }) => {
    await requireOperator(ctx);
    const siteId = domain.trim().toLowerCase().replace(/\.$/, "");
    const labels = siteId.split(".");
    if (
      siteId.length > 253 ||
      labels.length < 2 ||
      !/[a-z]/.test(labels.at(-1)!) ||
      labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
    ) {
      throw new ConvexError("Enter a valid domain such as example.com.");
    }

    const name = displayName?.trim() || siteId;
    if (displayName?.trim() && name.length > 80) {
      throw new ConvexError("Use at most 80 characters for the website name.");
    }
    // Registration is idempotent, including simultaneous submissions from two tabs.
    const sites = await ctx.db.query("sites").withIndex("by_siteId").take(MAX_SITES);
    const existing = sites.find((site) => site.siteId === siteId);
    if (existing) return { siteId, displayName: existing.displayName, created: false };
    if (sites.length === MAX_SITES) throw new ConvexError("The dashboard supports up to 100 websites.");
    await ctx.db.insert("sites", { siteId, displayName: name, createdAt: Date.now() });
    return { siteId, displayName: name, created: true };
  },
});

// Read the collector URL from the connected deployment. The operator never has
// to match a dashboard address with a separate tracker endpoint.
export const trackingSetup = query({
  args: { siteId: v.string() },
  handler: async (ctx, { siteId }) => {
    await requireOperator(ctx);
    const site = await ctx.db
      .query("sites")
      .withIndex("by_siteId", (q) => q.eq("siteId", siteId))
      .unique();
    if (!site) return null;
    const latest = await ctx.db
      .query("events")
      .withIndex("by_site_and_time", (q) => q.eq("siteId", siteId))
      .order("desc")
      .first();
    return { origin: env.CONVEX_SITE_URL, lastEventAt: latest?.timestamp ?? null };
  },
});

export const listSites = query({
  args: {},
  handler: async (ctx) => {
    await requireOperator(ctx);
    const sites = await ctx.db
      .query("sites")
      .withIndex("by_siteId")
      .take(MAX_SITES + 1);
    if (sites.length > MAX_SITES) throw new ConvexError("Dashboard supports up to 100 sites");
    return sites.map(({ siteId, displayName }) => ({ siteId, displayName }));
  },
});

function parseDate(date: string) {
  const day = new Date(date + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    throw new ConvexError("Expected a UTC date in YYYY-MM-DD format");
  }
  return day.getTime();
}

const rangeFields = { siteId: v.string(), startDate: v.string(), endDate: v.string() };

async function authorizedRange(ctx: QueryCtx, siteId: string, startDate: string, endDate: string) {
  await requireOperator(ctx);
  const start = parseDate(startDate);
  const end = parseDate(endDate) + 86_400_000;
  if (end <= start || end - start > 366 * 86_400_000) {
    throw new ConvexError("Select between 1 and 366 days");
  }
  const site = await ctx.db
    .query("sites")
    .withIndex("by_siteId", (q) => q.eq("siteId", siteId))
    .unique();
  return site ? { start, end } : null;
}

export const getDailyStats = query({
  args: rangeFields,
  handler: async (ctx, { siteId, startDate, endDate }) => {
    if (!(await authorizedRange(ctx, siteId, startDate, endDate))) return [];
    return ctx.db
      .query("dailyStats")
      .withIndex("by_site_and_date", (q) =>
        q.eq("siteId", siteId).gte("date", startDate).lte("date", endDate),
      )
      .take(366);
  },
});

// Only requested when the operator opens an event. Keep identifiers off the wire.
export const recentCustomEvents = query({
  args: { ...rangeFields, eventName: v.string() },
  handler: async (ctx, { siteId, eventName, startDate, endDate }) => {
    const range = await authorizedRange(ctx, siteId, startDate, endDate);
    if (!range) return [];
    const events = await ctx.db
      .query("events")
      .withIndex("by_siteId_and_type_and_eventName_and_timestamp", (q) =>
        q
          .eq("siteId", siteId)
          .eq("type", "custom")
          .eq("eventName", eventName)
          .gte("timestamp", range.start)
          .lt("timestamp", range.end),
      )
      .order("desc")
      .take(20);
    return events.map(({ path, timestamp, eventData }) => ({
      path,
      timestamp,
      properties: eventData ?? null,
    }));
  },
});
