import { query } from "./_generated/server";
import { v } from "convex/values";

export const listSites = query({
  args: {},
  handler: async (ctx) => {
    return ctx.db.query("sites").withIndex("by_siteId").collect();
  },
});

export const getDailyStats = query({
  args: { siteId: v.string(), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { siteId, startDate, endDate }) => {
    return ctx.db
      .query("dailyStats")
      .withIndex("by_site_and_date", (q) =>
        q.eq("siteId", siteId).gte("date", startDate).lte("date", endDate)
      )
      .collect();
  },
});
