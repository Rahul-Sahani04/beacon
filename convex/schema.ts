import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const eventFields = {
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

export default defineSchema({
  events: defineTable(eventFields)
    .index("by_site_and_time", ["siteId", "timestamp"])
    .index("by_session", ["sessionId"])
    .index("by_site_and_event", ["siteId", "eventName"])
    .index("by_siteId_and_type_and_eventName_and_timestamp", [
      "siteId",
      "type",
      "eventName",
      "timestamp",
    ]),

  pendingRollups: defineTable({
    siteId: v.string(),
    date: v.string(),
    scheduledAt: v.number(),
  }).index("by_siteId_and_date", ["siteId", "date"]),

  dailyStats: defineTable({
    siteId: v.string(),
    date: v.string(),
    pageviews: v.number(),
    uniqueVisitors: v.number(),
    sessions: v.number(),
    bounceRate: v.number(),
    avgDurationSec: v.optional(v.number()),
    topPaths: v.array(v.object({ path: v.string(), count: v.number() })),
    topReferrers: v.array(v.object({ referrer: v.string(), count: v.number() })),
    countries: v.array(v.object({ country: v.string(), count: v.number() })),
    devices: v.array(v.object({ device: v.string(), count: v.number() })),
    browsers: v.array(v.object({ browser: v.string(), count: v.number() })),
    operatingSystems: v.optional(v.array(v.object({ os: v.string(), count: v.number() }))),
    campaigns: v.optional(v.array(v.object({ campaign: v.string(), count: v.number() }))),
    customEventCounts: v.array(v.object({ name: v.string(), count: v.number() })),
  }).index("by_site_and_date", ["siteId", "date"]),

  sites: defineTable({
    siteId: v.string(),
    displayName: v.string(),
    createdAt: v.number(),
  }).index("by_siteId", ["siteId"]),
});
