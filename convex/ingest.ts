import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

const eventFields = {
  siteId: v.string(),
  type: v.union(v.literal("pageview"), v.literal("custom")),
  path: v.string(),
  title: v.optional(v.string()),
  referrer: v.optional(v.string()),
  locale: v.optional(v.string()),
  visitorHash: v.string(),
  sessionId: v.string(),
  device: v.optional(v.string()),
  browser: v.optional(v.string()),
  browserVersion: v.optional(v.string()),
  os: v.optional(v.string()),
  osVersion: v.optional(v.string()),
  country: v.optional(v.string()),
  countryCode: v.optional(v.string()),
  region: v.optional(v.string()),
  regionName: v.optional(v.string()),
  city: v.optional(v.string()),
  lat: v.optional(v.number()),
  lon: v.optional(v.number()),
  timezone: v.optional(v.string()),
  utmSource: v.optional(v.string()),
  utmMedium: v.optional(v.string()),
  utmCampaign: v.optional(v.string()),
  utmContent: v.optional(v.string()),
  utmTerm: v.optional(v.string()),
  eventName: v.optional(v.string()),
  eventData: v.optional(v.any()),
  timestamp: v.number(),
};

export const writeEvent = internalMutation({
  args: eventFields,
  handler: async (ctx, args) => {
    await ctx.db.insert("events", args);
  },
});

export const writeEventsBatch = internalMutation({
  args: { events: v.array(v.object(eventFields)) },
  handler: async (ctx, { events }) => {
    for (const e of events) {
      await ctx.db.insert("events", e);
    }
    return events.length;
  },
});
