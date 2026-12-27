/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const siteId = "example.test";
const day = "2026-12-01";
const range = { siteId, startDate: day, endDate: day };
const identity = { issuer: "https://beacon.invalid", subject: "operator" };
const hit = { siteId, type: "pageview", path: "/", sessionId: "tab" } as const;

async function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(day + "T12:00:00Z"));
  const t = convexTest(schema, modules);
  await t.mutation(internal.admin.seedSite, { siteId, displayName: "Example" });
  const track = (body: unknown) =>
    t.fetch("/track", {
      method: "POST",
      headers: { "cf-connecting-ip": "192.0.2.1", "cf-ipcountry": "IN", origin: "https://" + siteId },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  return { t, operator: t.withIdentity(identity), track };
}

afterEach(() => {
  vi.useRealTimers();
});

test("analytics require the dashboard operator, including direct calls", async () => {
  const { t, operator } = await setup();
  for (const client of [
    t,
    t.withIdentity({ ...identity, subject: "other" }),
    t.withIdentity({ ...identity, issuer: "https://other.invalid" }),
  ]) {
    await expect(client.query(api.stats.listSites)).rejects.toThrow("Operator access required");
    await expect(client.query(api.stats.getDailyStats, range)).rejects.toThrow(
      "Operator access required",
    );
  }
  expect(await operator.query(api.stats.listSites)).toEqual([{ siteId, displayName: "Example" }]);
});

test("ranges are calendar-valid, ordered and bounded", async () => {
  const { operator } = await setup();
  for (const endDate of ["2026-11-30", "2027-02-29", "2027-12-02", "foo"]) {
    await expect(operator.query(api.stats.getDailyStats, { ...range, endDate })).rejects.toThrow();
  }
  expect(await operator.query(api.stats.getDailyStats, { ...range, endDate: "2027-12-01" })).toEqual([]);
});

test("invalid payloads and unknown sites produce no writes", async () => {
  const { t, track } = await setup();
  for (const body of [
    "{",
    null,
    [],
    { ...hit, path: "no" },
    { ...hit, sessionId: "" },
    { ...hit, type: "custom", eventName: "  " },
  ]) {
    expect((await track(body)).status).toBe(400);
  }
  expect((await track("x".repeat(8193))).status).toBe(413);
  expect((await track({ ...hit, siteId: "foreign" })).status).toBe(404);
  expect(await t.run((ctx) => ctx.db.query("events").first())).toBeNull();
});

test("ingestion strips referrer details and computes the hash for the event day", async () => {
  const { t, track } = await setup();
  const response = await track({
    ...hit,
    referrer: "https://news.test/id?secret=test#fragment",
    path: "/post?private=1",
    timestamp: Date.now() + 10000,
    eventData: "ignored",
  });
  expect(response.status).toBe(204);
  expect(response.headers.get("access-control-allow-origin")).toBe("https://" + siteId);
  await track({ ...hit, timestamp: Date.now() - 5000 });
  await track({ ...hit, timestamp: Date.now() - 86400000 });
  const rows = await t.run((ctx) => ctx.db.query("events").take(3));
  expect(rows[0]).toMatchObject({ referrer: "https://news.test", path: "/post", timestamp: Date.now() });
  expect(rows[0].eventData).toBeUndefined();
  expect(JSON.stringify(rows)).not.toContain("192.0.2.1");
  expect(rows[0].visitorHash).toMatch(/^[a-f0-9]{64}$/);
  expect(rows[1].visitorHash).toBe(rows[0].visitorHash);
  expect(rows[2].visitorHash).not.toBe(rows[0].visitorHash);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
});

test("bursts share one job, rollups ignore custom hits in session metrics and reconcile idempotently", async () => {
  const { t, track, operator } = await setup();
  await track({ ...hit, timestamp: Date.now() - 15000, utmCampaign: "winter" });
  await track(hit);
  await track({ ...hit, sessionId: "second" });
  await track({ ...hit, type: "custom", eventName: "signup", sessionId: "third" });
  expect(await t.run((ctx) => ctx.db.query("pendingRollups").take(2))).toHaveLength(1);
  expect(await t.run((ctx) => ctx.db.system.query("_scheduled_functions").take(2))).toHaveLength(1);
  expect(await operator.query(api.stats.getDailyStats, range)).toEqual([]);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const rows = await operator.query(api.stats.getDailyStats, range);
  expect(rows).toMatchObject([
    {
      pageviews: 3,
      uniqueVisitors: 1,
      sessions: 2,
      bounceRate: 0.5,
      avgDurationSec: 15,
      countries: [{ country: "IN", count: 3 }],
      campaigns: [{ campaign: "winter", count: 1 }],
      customEventCounts: [{ name: "signup", count: 1 }],
    },
  ]);
  await t.mutation(internal.rollup.rollupYesterday, { date: day });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await operator.query(api.stats.getDailyStats, range)).toEqual(rows);
  await track(hit);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await operator.query(api.stats.getDailyStats, range)).toMatchObject([{ pageviews: 4 }]);
  await t.mutation(internal.admin.removeSite, { siteId });
  expect(await operator.query(api.stats.getDailyStats, range)).toEqual([]);
});

test("event details return only the selected occurrences, newest first, without visitor or session identifiers", async () => {
  const { t, operator } = await setup();
  const args = { ...range, eventName: "signup" };
  await expect(t.query(api.stats.recentCustomEvents, args)).rejects.toThrow("Operator access required");
  const timestamp = Date.parse(day);
  const event = {
    ...hit,
    timestamp,
    visitorHash: "visitor",
    type: "custom" as const,
    eventName: "signup",
  };
  await t.mutation(internal.ingest.writeEventsBatch, {
    events: [
      event,
      { ...event, timestamp: timestamp + 4, eventData: { source: "docs" } },
      { ...event, timestamp: timestamp - 1 },
      { ...event, timestamp: timestamp + 86400000 },
      { ...event, siteId: "other" },
      { ...event, eventName: "other" },
    ],
  });
  expect(await operator.query(api.stats.recentCustomEvents, args)).toEqual([
    { path: "/", timestamp: timestamp + 4, properties: { source: "docs" } },
    { path: "/", timestamp, properties: null },
  ]);
});

test("only the operator can add a site and retrieve its installation status", async () => {
  const { t, operator, track } = await setup();
  const domain = "blog.example.test";
  await expect(t.mutation(api.stats.addSite, { domain })).rejects.toThrow("Operator access required");
  await expect(t.query(api.stats.trackingSetup, { siteId })).rejects.toThrow("Operator access required");
  expect(await operator.query(api.stats.trackingSetup, { siteId: domain })).toBeNull();
  const added = await operator.mutation(api.stats.addSite, {
    domain: " BLOG.Example.test. ",
    displayName: " Blog ",
  });
  expect(added).toEqual({ siteId: domain, created: true, displayName: "Blog" });
  expect(await operator.mutation(api.stats.addSite, { domain, displayName: "Rename" })).toEqual({
    ...added,
    created: false,
  });
  expect(await operator.query(api.stats.listSites)).toHaveLength(2);
  expect((await operator.query(api.stats.trackingSetup, { siteId: domain }))?.lastEventAt).toBeNull();
  expect((await track({ ...hit, siteId: domain })).status).toBe(204);
  expect((await operator.query(api.stats.trackingSetup, { siteId: domain }))?.lastEventAt).toBe(
    Date.now(),
  );
  expect((await operator.query(api.stats.trackingSetup, { siteId }))?.lastEventAt).toBeNull();
  await t.finishAllScheduledFunctions(vi.runAllTimers);
});

test("registration rejects invalid domains, unsafe attributes and oversized labels", async () => {
  const { operator } = await setup();
  for (const domain of [
    "",
    "localhost",
    "a..test",
    "a.test/x",
    'x.example" onload=',
    "*.example.com",
    "1.2.3.4",
    "-a.invalid",
    "x".repeat(64) + ".test",
  ]) {
    await expect(operator.mutation(api.stats.addSite, { domain })).rejects.toThrow("valid domain");
  }
  await expect(
    operator.mutation(api.stats.addSite, { domain: "blog.test", displayName: "n".repeat(81) }),
  ).rejects.toThrow("80 characters");
  expect(await operator.mutation(api.stats.addSite, { domain: "blog.test" })).toMatchObject({
    displayName: "blog.test",
  });
});

test("the public tracker is cacheable JavaScript without a hard-coded destination", async () => {
  const { t } = await setup();
  const res = await t.fetch("/beacon.js");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("javascript");
  const script = await res.text();
  expect(script).toContain("currentScript");
  expect(script).not.toContain(".convex.site");
});
