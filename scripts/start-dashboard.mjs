import { execFileSync } from "node:child_process";

// Convex passes the root .env to --start. Even an empty variable there takes
// precedence over Next's dashboard/.env.local unless we remove it first.
const env = { ...process.env };
for (const key of [
  "NEXT_PUBLIC_CONVEX_URL",
  "NEXT_PUBLIC_CONVEX_SITE_URL",
  "BEACON_DEVELOPMENT_URL",
  "DASHBOARD_TOKEN",
  "BEACON_SIGNING_KEY",
]) {
  delete env[key];
}

execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1"], {
  cwd: new URL("../dashboard/", import.meta.url),
  stdio: "inherit",
  env,
});
