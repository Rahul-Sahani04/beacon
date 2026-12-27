// Read-only checks for the development dashboard. Never submit a test event.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import { accessToken, createSession } from "../dashboard/lib/session.ts";

const settings = (file) => parseEnv(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
let stage = "Read .env.local and dashboard/.env.local. Run npm run setup if either is missing.";
try {
  const root = settings(".env.local");
  const dashboard = settings("dashboard/.env.local");
  const cloud = root.CONVEX_URL;
  const site = root.CONVEX_SITE_URL;
  stage =
    "Check that the development project and dashboard URLs match. Run npm run setup to repair them.";
  if (
    !cloud ||
    !site ||
    cloud !== dashboard.NEXT_PUBLIC_CONVEX_URL ||
    site !== dashboard.NEXT_PUBLIC_CONVEX_SITE_URL
  )
    throw new Error();
  const name = root.CONVEX_DEPLOYMENT?.match(/^dev:([a-z0-9-]+)$/)?.[1];
  const loopback = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
  if (
    name
      ? cloud !== `https://${name}.convex.cloud` || site !== `https://${name}.convex.site`
      : !(loopback.test(cloud) && loopback.test(site))
  )
    throw new Error();
  console.log("✓ Dashboard and development URLs match", cloud);

  stage = "Check DASHBOARD_TOKEN and BEACON_SIGNING_KEY in dashboard/.env.local.";
  if (!dashboard.DASHBOARD_TOKEN || !dashboard.BEACON_SIGNING_KEY) throw new Error();
  process.env.DASHBOARD_TOKEN = dashboard.DASHBOARD_TOKEN;
  process.env.BEACON_SIGNING_KEY = dashboard.BEACON_SIGNING_KEY;
  const jwt = await accessToken(await createSession());
  if (!jwt) throw new Error();
  const client = new ConvexHttpClient(cloud, {
    logger: false,
    fetch: (url, init) => fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(10000) }),
  });
  client.setAuth(jwt);
  stage =
    "Check connectivity, the development backend and BEACON_JWKS. Start npm run dev for a local backend.";
  const sites = await client.query(api.stats.listSites);
  console.log("✓ Authenticated dashboard access");
  stage =
    "Check the tracking setup query and collector URL. Sync the current backend with npm run setup.";
  if (sites.length) {
    const setup = await client.query(api.stats.trackingSetup, { siteId: sites[0].siteId });
    if (setup?.origin !== site) throw new Error();
  }
  console.log(
    sites.length
      ? `✓ ${sites.length} registered website${sites.length === 1 ? "" : "s"}`
      : "No websites yet. Select Add website in the dashboard.",
  );
  stage = "Check that /beacon.js serves the tracker from the selected deployment.";
  const script = await fetch(site + "/beacon.js", {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (
    !script.ok ||
    !script.headers.get("content-type")?.includes("javascript") ||
    !(await script.text()).includes("currentScript")
  )
    throw new Error();
  console.log("✓ Hosted tracker", site + "/beacon.js");
  stage = "Check the /track HTTP route and its CORS settings.";
  const preflight = await fetch(site + "/track", {
    method: "OPTIONS",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: { Origin: "https://example.org", "Access-Control-Request-Method": "POST" },
  });
  if (
    !preflight.ok ||
    !preflight.headers.get("access-control-allow-methods")?.includes("POST") ||
    preflight.headers.get("access-control-allow-origin") !== "https://example.org"
  )
    throw new Error();
  console.log("✓ Collector accepts POST preflight. No analytics events were sent.");
} catch {
  console.error("Check failed.", stage);
  process.exitCode = 1;
}
