import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");
const config = { ...parseEnv(read(".env")), ...parseEnv(read(".env.local")), ...process.env };
const convex = "node_modules/convex/bin/main.js";
const run = (args, options = {}) =>
  execFileSync(process.execPath, args, { stdio: "inherit", ...options });

function configureDashboard() {
  const { CONVEX_URL: cloud, CONVEX_SITE_URL: site } = config;
  const deployment = config.CONVEX_DEPLOYMENT;
  if (deployment?.startsWith("dev:")) {
    const name = deployment.slice(4);
    if (cloud !== `https://${name}.convex.cloud` || site !== `https://${name}.convex.site`) {
      throw new Error(
        "The Convex deployment and URLs disagree. Run npx convex dev --once to refresh .env.local.",
      );
    }
  }
  if (!cloud || !site)
    throw new Error("Missing Convex URLs. Run npx convex dev --once to select a development project.");
  const publicKey = run(["scripts/setup-auth.mjs"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();
  const current = run([convex, "env", "get", "BEACON_JWKS"], { encoding: "utf8", stdio: "pipe" }).trim();
  if (current && current !== publicKey) {
    throw new Error(
      "This deployment already trusts another signing key. Restore its matching BEACON_SIGNING_KEY in dashboard/.env.local before running setup again.",
    );
  }
  if (!current) {
    run([convex, "env", "set", "BEACON_JWKS"], {
      input: publicKey,
      stdio: ["pipe", "inherit", "inherit"],
    });
  }

  const path = "dashboard/.env.local";
  let contents = read(path);
  for (const [name, value] of Object.entries({
    BEACON_DEVELOPMENT_URL: cloud,
    NEXT_PUBLIC_CONVEX_URL: cloud,
    NEXT_PUBLIC_CONVEX_SITE_URL: site,
  })) {
    const pattern = new RegExp("^[ \\t]*(?:export[ \\t]+)?" + name + "[ \\t]*=.*$", "gm");
    if (parseEnv(contents)[name] === value) continue;
    contents = pattern.test(contents)
      ? contents.replace(pattern, () => name + "=" + value)
      : contents.trimEnd() + "\n" + name + "=" + value + "\n";
  }
  chmodSync(path, 0o600);
  if (contents !== read(path)) writeFileSync(path, contents);
  console.log("Dashboard configured for " + cloud);
}

function setup() {
  if (
    config.CONVEX_DEPLOY_KEY ||
    config.CONVEX_SELF_HOSTED_URL ||
    (config.CONVEX_DEPLOYMENT && !/^(dev|local|anonymous):/.test(config.CONVEX_DEPLOYMENT))
  ) {
    throw new Error(
      "This setup command only configures development projects. See README.md for deployment.",
    );
  }
  if (process.argv.includes("--connect")) return configureDashboard();
  for (const cwd of [".", "dashboard"]) {
    const manifest = JSON.parse(read(cwd + "/package.json"));
    const lock = JSON.parse(read(cwd + "/package-lock.json"));
    const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
    const needsInstall = dependencies.some((name) => {
      const path = "node_modules/" + name;
      const installed = read(cwd + "/" + path + "/package.json");
      return !installed || JSON.parse(installed).version !== lock.packages[path]?.version;
    });
    if (needsInstall) {
      execFileSync("npm", ["ci"], { cwd, stdio: "inherit", shell: process.platform === "win32" });
    }
  }

  const start = process.argv.includes("--dev");
  const cloudReady =
    config.CONVEX_DEPLOYMENT?.startsWith("dev:") && config.CONVEX_URL && config.CONVEX_SITE_URL;
  if (cloudReady) configureDashboard();
  else {
    // The CLI writes the selected URLs and keeps local backends alive for --start.
    run([convex, "dev", "--once", "--start", "node scripts/setup.mjs --connect"]);
  }
  if (start) {
    console.log("Sign in using DASHBOARD_TOKEN from dashboard/.env.local.");
    run([convex, "dev", "--start", "node scripts/start-dashboard.mjs"]);
  } else {
    // Apply the verification key to auth.config.ts after initial configuration.
    run([convex, "dev", "--once"]);
    console.log("Run npm run dev and sign in using DASHBOARD_TOKEN from dashboard/.env.local.");
  }
}

try {
  setup();
} catch (error) {
  console.error("Setup failed. " + error.message);
  process.exitCode = 1;
}
