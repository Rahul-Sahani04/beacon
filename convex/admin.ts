import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

// ponytail: migration-only helpers — delete after cutover is complete
export const clearEvents = internalMutation({
  args: {},
  handler: async (ctx) => {
    let deleted = 0;
    let batch;
    do {
      batch = await ctx.db.query("events").take(500);
      for (const doc of batch) await ctx.db.delete(doc._id);
      deleted += batch.length;
    } while (batch.length === 500);
    return deleted;
  },
});

// Idempotent site registration — safe to re-run
export const seedSite = internalMutation({
  args: { siteId: v.string(), displayName: v.string() },
  handler: async (ctx, { siteId, displayName }) => {
    const existing = await ctx.db
      .query("sites")
      .withIndex("by_siteId", (q) => q.eq("siteId", siteId))
      .unique();
    if (!existing) {
      await ctx.db.insert("sites", { siteId, displayName, createdAt: Date.now() });
    }
  },
});
