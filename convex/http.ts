import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { trackerSource } from "./trackerSource";
import UAParser from "ua-parser-js";

// Existing sendBeacon clients use credentialed CORS. This endpoint never
// consumes cookies or returns operator data.
function reply(req: Request, status: number) {
  return new Response(null, {
    status,
    headers: {
      "Access-Control-Allow-Origin": req.headers.get("origin") ?? "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Credentials": "true",
      Vary: "Origin",
    },
  });
}

async function sha256hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function field(value: unknown, limit = 256) {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text && text.length <= limit ? text : undefined;
}

function referrerOrigin(value: unknown) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return field(url.origin);
  } catch {
    // Drop invalid referrers without losing the pageview.
  }
}

const VALID_DEVICES = new Set(["Mobile", "Tablet", "Desktop", "Laptop"]);
const MAX_BYTES = 8 * 1024;
const http = httpRouter();

http.route({
  path: "/beacon.js",
  method: "GET",
  handler: httpAction(
    async () =>
      new Response(trackerSource, {
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          "Access-Control-Allow-Origin": "*",
          "Cross-Origin-Resource-Policy": "cross-origin",
          "X-Content-Type-Options": "nosniff",
        },
      }),
  ),
});

http.route({
  path: "/track",
  method: "OPTIONS",
  handler: httpAction(async (_ctx, req) => reply(req, 204)),
});

http.route({
  path: "/track",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (Number(req.headers.get("content-length")) > MAX_BYTES) return reply(req, 413);
    const bytes = await req.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return reply(req, 413);

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return reply(req, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply(req, 400);

    const siteId = field(body.siteId);
    const sessionId = field(body.sessionId, 128);
    const path = field(body.path, 1024)?.split(/[?#]/, 1)[0];
    const type = body.type;
    const eventName = type === "custom" ? field(body.eventName, 100) : undefined;
    if (
      !siteId ||
      !sessionId ||
      !path?.startsWith("/") ||
      (type !== "pageview" && type !== "custom") ||
      (type === "custom" && !eventName)
    ) {
      return reply(req, 400);
    }

    const ua = req.headers.get("user-agent") ?? "";
    const ip =
      req.headers.get("cf-connecting-ip") ??
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const now = Date.now();
    const timestamp =
      typeof body.timestamp === "number" && Number.isFinite(body.timestamp)
        ? Math.min(now, Math.max(now - 86_400_000, body.timestamp))
        : now;
    const date = new Date(timestamp).toISOString().slice(0, 10);
    const visitorHash = await sha256hex(`${ip}:${ua}:${siteId}:${date}`);

    const parser = new UAParser(ua);
    const browser = parser.getBrowser();
    const os = parser.getOS();
    const uaDevice = parser.getDevice().type;
    const device =
      typeof body.device === "string" && VALID_DEVICES.has(body.device)
        ? body.device
        : uaDevice === "mobile"
          ? "Mobile"
          : uaDevice === "tablet"
            ? "Tablet"
            : "Desktop";
    const code = req.headers.get("cf-ipcountry")?.toUpperCase();

    const accepted = await ctx.runMutation(internal.ingest.writeEvent, {
      siteId,
      type,
      path,
      visitorHash,
      sessionId,
      timestamp,
      device,
      title: field(body.title, 512),
      referrer: referrerOrigin(body.referrer),
      locale: field(body.locale, 64),
      browser: browser.name,
      browserVersion: browser.version,
      os: os.name,
      osVersion: os.version,
      countryCode: code && /^[A-Z]{2}$/.test(code) ? code : undefined,
      utmSource: field(body.utmSource),
      utmMedium: field(body.utmMedium),
      utmCampaign: field(body.utmCampaign),
      utmContent: field(body.utmContent),
      utmTerm: field(body.utmTerm),
      eventName,
      eventData: type === "custom" ? body.eventData : undefined,
    });
    return reply(req, accepted ? 204 : 404);
  }),
});

export default http;
