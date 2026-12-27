// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";

const standalone = readFileSync("tracker/sites/rsahani.vercel.app.js", "utf8");
const component = readFileSync("tracker/BeaconScript.tsx", "utf8");
const embedded = JSON.parse(component.match(/^const TRACKER = (.*);$/m)![1]) as string;

test.each([standalone, embedded])(
  "tracker handles disabled storage, blocked beacons and SPA changes",
  (code) => {
    const events: Record<string, unknown>[] = [];
    const listeners: Record<string, () => void> = {};
    const listen = (name: string, fn: () => void) => {
      listeners[name] = fn;
    };
    const location = new URL("https://example.test/post?utm_campaign=spring&private=test");
    const window = {
      location,
      screen: { width: 1440 },
      crypto,
      navigator: { language: "en", sendBeacon: vi.fn(() => false) },
      get sessionStorage(): never {
        throw new Error("Disabled");
      },
      beacon: (_name: string, _data: unknown) => {},
      addEventListener: listen,
      navigation: { addEventListener: listen },
      fetch: async (_url: string, init: { body: string }) => {
        events.push(JSON.parse(init.body));
      },
    };
    runInNewContext(code, {
      window,
      URL,
      document: { title: "Example", referrer: "https://news.test/private?secret" },
    });
    location.hash = "same";
    listeners.currententrychange();
    location.href = "https://example.test/next";
    listeners.currententrychange();
    listeners.popstate();
    window.beacon("signup", false);
    expect(events).toMatchObject([
      { type: "pageview", path: "/post", referrer: "https://news.test", utmCampaign: "spring" },
      { type: "pageview", path: "/next" },
      { type: "custom", eventName: "signup", eventData: false, path: "/next" },
    ]);
    expect(new Set(events.map((e) => e.sessionId)).size).toBe(1);
    expect(JSON.stringify(events)).not.toContain("private");
    expect(events[1].referrer).toBeUndefined();
  },
);

test("the hosted HTML snippet sends to its own deployment with the chosen website ID", async () => {
  const { trackerSource } = await import("../convex/trackerSource");
  const { websiteDomain, trackingCode } = await import("../dashboard/lib/tracking");
  const domain = websiteDomain("https://News.Example.com/articles?id=1#home");
  expect(domain).toBe("news.example.com");
  expect(() => websiteDomain("ftp://example.com")).toThrow();
  expect(() => websiteDomain("https://user:pass@example.com")).toThrow();
  const origin = "https://demo.convex.site";
  const code = trackingCode(origin, domain, "HTML");
  expect(code).toBe(
    '<script defer src="https://demo.convex.site/beacon.js" data-site="news.example.com"></script>',
  );
  const sendBeacon = vi.fn((_url: string, _body: string) => true);
  const window = {
    location: new URL("https://news.example.com/home"),
    screen: { width: 1200 },
    crypto,
    navigator: { sendBeacon },
    addEventListener: vi.fn(),
  };
  const document = { currentScript: { dataset: { site: domain }, src: origin + "/beacon.js" } };
  runInNewContext(trackerSource, { window, URL, document });
  expect(sendBeacon).toHaveBeenCalledExactlyOnceWith(origin + "/track", expect.any(String));
  expect(JSON.parse(sendBeacon.mock.calls[0][1])).toMatchObject({
    siteId: domain,
    path: "/home",
    type: "pageview",
  });
});
