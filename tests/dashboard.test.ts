// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import { aggregate, dailyCsv, fmtDuration } from "../dashboard/lib/aggregate";
import { rangeError, selectedRange, previousRange } from "../dashboard/lib/ranges";
import { createSession, validSession, validLogin, accessToken } from "../dashboard/lib/session";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

test("session expires and cannot be reused as a Convex token or after key rotation", async () => {
  vi.useFakeTimers();
  const key = "x".repeat(64);
  vi.stubEnv("DASHBOARD_TOKEN", key);
  expect(validLogin(key)).toBe(true);
  expect(validLogin("é".repeat(64))).toBe(false);
  expect(await validSession(key)).toBe(false);
  expect(await accessToken("bad")).toBeNull();
  const cookie = await createSession();
  expect(await validSession(cookie)).toBe(true);
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  vi.stubEnv(
    "BEACON_SIGNING_KEY",
    Buffer.from(privateKey.export({ type: "pkcs8", format: "pem" })).toString("base64"),
  );
  const jwt = await accessToken(cookie);
  expect(jwt).toBeTruthy();
  expect(await validSession(jwt!)).toBe(false);
  vi.stubEnv("DASHBOARD_TOKEN", "changed");
  expect(await validSession(cookie)).toBe(false);
  vi.stubEnv("DASHBOARD_TOKEN", key);
  vi.advanceTimersByTime(30 * 86400000);
  expect(await validSession(cookie)).toBe(false);
});

test("custom dates and equal previous periods span leap day", () => {
  const dates = selectedRange(new URLSearchParams("from=2024-02-29&to=2024-03-01"), "2024-03-02");
  expect(dates.label).toBe("Custom");
  expect(previousRange(dates)).toEqual({ startDate: "2024-02-27", endDate: "2024-02-28" });
  expect(selectedRange(new URLSearchParams("from=bad&to=bad"), "2024-03-02").label).toBe("30D");
  expect(rangeError(dates, "2024-02-29")).toBeTruthy();
});

test("totals weight duration by engaged sessions and export zero-traffic dates", () => {
  const row = {
    date: "2024-02-28",
    pageviews: 11,
    sessions: 10,
    bounceRate: 0.9,
    uniqueVisitors: 3,
    avgDurationSec: 90,
    topPaths: [],
    topReferrers: [],
    countries: [],
    devices: [],
    browsers: [],
    customEventCounts: [],
  };
  const rows = [row, { ...row, date: "2024-03-01", sessions: 3, bounceRate: 0, avgDurationSec: 10 }];
  expect(aggregate(rows)?.avgDurationSec).toBe(30);
  expect(fmtDuration(59.6)).toBe("1m 0s");
  expect(dailyCsv(rows, row.date, "2024-03-01")).toContain("2024-02-29,0,0,0\r\n");
});
