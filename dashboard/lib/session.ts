import { timingSafeEqual } from "node:crypto";
import { importPKCS8, jwtVerify, SignJWT } from "jose";

export const sessionLifetime = 30 * 24 * 60 * 60;

export function validLogin(value: unknown) {
  const expected = process.env.DASHBOARD_TOKEN;
  if (!expected || typeof value !== "string") return false;
  const input = Buffer.from(value);
  const key = Buffer.from(expected);
  return input.length === key.length && timingSafeEqual(input, key);
}

export async function createSession() {
  const secret = process.env.DASHBOARD_TOKEN;
  if (!secret) throw new Error("Missing dashboard access key");
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("beacon-session")
    .setIssuedAt()
    .setExpirationTime(`${sessionLifetime}s`)
    .sign(Buffer.from(secret));
}

export async function validSession(cookie?: string) {
  const secret = process.env.DASHBOARD_TOKEN;
  if (!cookie || !secret) return false;
  try {
    await jwtVerify(cookie, Buffer.from(secret), {
      algorithms: ["HS256"],
      audience: "beacon-session",
      requiredClaims: ["exp"],
    });
    return true;
  } catch {
    return false;
  }
}

export async function accessToken(cookie?: string) {
  if (!(await validSession(cookie))) return null;
  const key = process.env.BEACON_SIGNING_KEY;
  if (!key) throw new Error("Run npm run setup:auth from the Beacon root");
  const signer = await importPKCS8(Buffer.from(key, "base64").toString(), "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: "beacon", typ: "JWT" })
    .setIssuer("https://beacon.invalid")
    .setSubject("operator")
    .setAudience("beacon-dashboard")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(signer);
}
