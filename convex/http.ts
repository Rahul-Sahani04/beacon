import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import UAParser from "ua-parser-js";

// ponytail: sendBeacon sends credentials:include by default, so wildcard origin is banned; reflect request origin
function corsHeaders(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin ?? "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Credentials": "true",
    "Vary": "Origin",
  };
}

async function sha256hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const VALID_DEVICES = new Set(["Mobile", "Tablet", "Desktop", "Laptop"]);

const http = httpRouter();

http.route({
  path: "/track",
  method: "OPTIONS",
  handler: httpAction(async (_ctx, req) => new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) })),
});

http.route({
  path: "/track",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json() as Record<string, unknown>;
      const { siteId, type, path, sessionId } = body;

      if (
        typeof siteId !== "string" || !siteId ||
        typeof type !== "string" || (type !== "pageview" && type !== "custom") ||
        typeof path !== "string" || !path ||
        typeof sessionId !== "string" || !sessionId
      ) {
        return new Response(null, { status: 400, headers: corsHeaders(req.headers.get("origin")) });
      }

      const ua = req.headers.get("user-agent") ?? "";
      const ip =
        req.headers.get("cf-connecting-ip") ??
        req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
        "unknown";

      const now = Date.now();
      const utcDate = new Date(now).toISOString().slice(0, 10);
      const visitorHash = await sha256hex(`${ip}:${ua}:${siteId}:${utcDate}`);

      const parser = new UAParser(ua);
      const browser = parser.getBrowser();
      const os = parser.getOS();
      const uaDevice = parser.getDevice();

      const device =
        typeof body.device === "string" && VALID_DEVICES.has(body.device)
          ? body.device
          : uaDevice.type === "mobile"
            ? "Mobile"
            : uaDevice.type === "tablet"
              ? "Tablet"
              : "Desktop";

      const countryCode = req.headers.get("cf-ipcountry") ?? undefined;

      await ctx.runMutation(internal.ingest.writeEvent, {
        siteId,
        type,
        path,
        visitorHash,
        sessionId,
        timestamp: typeof body.timestamp === "number"
          ? Math.min(now + 5_000, Math.max(now - 86_400_000, body.timestamp))
          : now,
        ...(typeof body.title === "string" && body.title ? { title: body.title } : {}),
        ...(typeof body.referrer === "string" && body.referrer ? { referrer: body.referrer } : {}),
        ...(typeof body.locale === "string" && body.locale ? { locale: body.locale } : {}),
        ...(device ? { device } : {}),
        ...(browser.name ? { browser: browser.name } : {}),
        ...(browser.version ? { browserVersion: browser.version } : {}),
        ...(os.name ? { os: os.name } : {}),
        ...(os.version ? { osVersion: os.version } : {}),
        ...(countryCode ? { countryCode } : {}),
        ...(typeof body.utmSource === "string" ? { utmSource: body.utmSource } : {}),
        ...(typeof body.utmMedium === "string" ? { utmMedium: body.utmMedium } : {}),
        ...(typeof body.utmCampaign === "string" ? { utmCampaign: body.utmCampaign } : {}),
        ...(typeof body.utmContent === "string" ? { utmContent: body.utmContent } : {}),
        ...(typeof body.utmTerm === "string" ? { utmTerm: body.utmTerm } : {}),
        ...(typeof body.eventName === "string" ? { eventName: body.eventName } : {}),
        ...(body.eventData !== undefined ? { eventData: body.eventData } : {}),
      });
    } catch {
      // fire-and-forget: swallow all errors
    }

    return new Response(null, { status: 204, headers: corsHeaders(req.headers.get("origin")) });
  }),
});

export default http;
