import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
  env: { BEACON_JWKS: v.optional(v.string()) },
});
