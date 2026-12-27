import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { eventFields } from "./schema";

export const writeEvent = internalMutation({
  args: eventFields,
  handler: async (ctx, args) => {
    const { siteId } = args;
    const site = await ctx.db
      .query("sites")
      .withIndex("by_siteId", (q) => q.eq("siteId", siteId))
      .unique();
    if (!site) return false;
    await ctx.db.insert("events", args);

    // Coalesce bursts per UTC day. A failed job can be retried on a later hit.
    const date = new Date(args.timestamp).toISOString().slice(0, 10);
    const pending = await ctx.db
      .query("pendingRollups")
      .withIndex("by_siteId_and_date", (q) => q.eq("siteId", siteId).eq("date", date))
      .unique();
    const scheduledAt = Date.now();
    if (!pending || scheduledAt - pending.scheduledAt > 60_000) {
      if (pending) await ctx.db.patch("pendingRollups", pending._id, { scheduledAt });
      else await ctx.db.insert("pendingRollups", { siteId, date, scheduledAt });
      await ctx.scheduler.runAfter(5000, internal.rollup.rollupDate, { siteId, date });
    }
    return true;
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
