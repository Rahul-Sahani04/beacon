import { generateKeyPairSync, createPublicKey, createPrivateKey, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const path = new URL("../dashboard/.env.local", import.meta.url);
const env = existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
const additions = [];
if (!env.DASHBOARD_TOKEN) additions.push("DASHBOARD_TOKEN=" + randomBytes(32).toString("hex"));
let privateKey;
if (env.BEACON_SIGNING_KEY) {
  try {
    privateKey = createPrivateKey(Buffer.from(env.BEACON_SIGNING_KEY, "base64"));
    if (privateKey.asymmetricKeyDetails?.namedCurve !== "prime256v1") throw new Error();
  } catch {
    throw new Error(
      "BEACON_SIGNING_KEY is invalid. Restore the original base64-encoded P-256 key in dashboard/.env.local.",
    );
  }
} else {
  privateKey = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey;
  additions.push(
    "BEACON_SIGNING_KEY=" +
      Buffer.from(privateKey.export({ type: "pkcs8", format: "pem" })).toString("base64"),
  );
}
if (additions.length) {
  appendFileSync(path, "\n" + additions.join("\n") + "\n", { mode: 0o600 });
  console.error("Added missing credentials to dashboard/.env.local");
}
// Only the public verification key goes to Convex.
const publicKey = createPublicKey(privateKey).export({ format: "jwk" });
const keys = [{ ...publicKey, kid: "beacon", use: "sig", alg: "ES256" }];
console.log(
  "data:text/plain;charset=utf-8;base64," + Buffer.from(JSON.stringify({ keys })).toString("base64"),
);
