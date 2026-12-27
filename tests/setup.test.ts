// @vitest-environment node
import { execFileSync } from "node:child_process";
import { createPublicKey, verify } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { expect, test, vi } from "vitest";
import { accessToken, createSession } from "../dashboard/lib/session";

test("Convex root environment placeholders cannot override dashboard settings on startup", () => {
  const root = mkdtempSync(join(tmpdir(), "beacon-start-"));
  try {
    const bin = join(root, "dashboard/node_modules/next/dist/bin");
    mkdirSync(bin, { recursive: true });
    mkdirSync(join(root, "scripts"));
    copyFileSync("scripts/start-dashboard.mjs", join(root, "scripts/start-dashboard.mjs"));
    writeFileSync(join(root, "dashboard/.env.local"), "NEXT_PUBLIC_CONVEX_URL=https://demo.convex.cloud\nDASHBOARD_TOKEN=test");
    writeFileSync(join(bin, "next"), `
      process.loadEnvFile(".env.local");
      if (process.env.NEXT_PUBLIC_CONVEX_URL !== "https://demo.convex.cloud" ||
          process.env.DASHBOARD_TOKEN !== "test" ||
          process.env.PORT !== "3100") process.exit(1);
    `);
    execFileSync(process.execPath, ["scripts/start-dashboard.mjs"], {
      cwd: root,
      env: { NEXT_PUBLIC_CONVEX_URL: "", DASHBOARD_TOKEN: "wrong", PORT: "3100" },
    });
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("setup preserves existing settings and publishes only the public half of the working key pair", async () => {
  const root = mkdtempSync(join(tmpdir(), "beacon-setup-"));
  try {
    const script = join(root, "scripts/setup-auth.mjs");
    const envFile = join(root, "dashboard/.env.local");
    mkdirSync(join(root, "scripts"));
    mkdirSync(join(root, "dashboard"));
    copyFileSync("scripts/setup-auth.mjs", script);
    const original = "DASHBOARD_TOKEN=existing-test-token\nNEXT_PUBLIC_CONVEX_URL=http://localhost:3210";
    writeFileSync(envFile, original);
    const setup = () =>
      execFileSync(process.execPath, [script], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    const url = setup();
    expect(setup()).toBe(url);
    const env = readFileSync(envFile, "utf8");
    expect(env.startsWith(original)).toBe(true);
    expect(env.match(/BEACON_SIGNING_KEY=/g)).toHaveLength(1);
    const {
      keys: [jwk],
    } = JSON.parse(Buffer.from(url.split(",")[1], "base64").toString());
    expect(jwk.d).toBeUndefined();
    const config = parseEnv(env);
    vi.stubEnv("DASHBOARD_TOKEN", config.DASHBOARD_TOKEN);
    vi.stubEnv("BEACON_SIGNING_KEY", config.BEACON_SIGNING_KEY);
    const token = await accessToken(await createSession());
    const [header, payload, signature] = token!.split(".");
    expect(
      verify(
        "sha256",
        Buffer.from(header + "." + payload),
        {
          key: createPublicKey({ key: jwk, format: "jwk" }),
          dsaEncoding: "ieee-p1363",
        },
        Buffer.from(signature, "base64url"),
      ),
    ).toBe(true);
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    expect(claims).toMatchObject({
      sub: "operator",
      iss: "https://beacon.invalid",
      aud: "beacon-dashboard",
    });
    expect(claims.exp - claims.iat).toBe(300);
  } finally {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true });
  }
});

test("setup aligns the dashboard with development, preserves secrets and refuses key replacement", () => {
  const root = mkdtempSync(join(tmpdir(), "beacon-connect-"));
  try {
    for (const dir of ["dashboard", "scripts", "node_modules/convex/bin"]) {
      mkdirSync(join(root, dir), { recursive: true });
    }
    for (const script of ["setup.mjs", "setup-auth.mjs"]) {
      copyFileSync("scripts/" + script, join(root, "scripts", script));
    }
    writeFileSync(
      join(root, "node_modules/convex/bin/main.js"),
      `
      const fs = require("node:fs");
      if (process.argv[3] === "get") {
        if(fs.existsSync("key")) process.stdout.write(fs.readFileSync("key"));
      } else if(process.argv[3] === "set") {
        fs.writeFileSync("key", fs.readFileSync(0), {flag:"wx"});
      } else throw new Error("Unexpected Convex command");
    `,
    );
    const file = join(root, "dashboard/.env.local");
    writeFileSync(
      file,
      "DASHBOARD_TOKEN=existing\nNEXT_PUBLIC_CONVEX_URL=https://wrong.convex.cloud\nOTHER=keep\n",
    );
    const configure = (deployment = "dev:demo") =>
      execFileSync(process.execPath, ["scripts/setup.mjs", "--connect"], {
        cwd: root,
        stdio: "pipe",
        env: {
          CONVEX_DEPLOYMENT: deployment,
          CONVEX_URL: "https://demo.convex.cloud",
          CONVEX_SITE_URL: "https://demo.convex.site",
        },
      });
    expect(() => configure("prod:demo")).toThrow();
    expect(() => configure("dev:other")).toThrow();
    configure();
    const first = readFileSync(file, "utf8");
    expect(parseEnv(first)).toMatchObject({
      DASHBOARD_TOKEN: "existing",
      OTHER: "keep",
      BEACON_DEVELOPMENT_URL: "https://demo.convex.cloud",
      NEXT_PUBLIC_CONVEX_URL: "https://demo.convex.cloud",
      NEXT_PUBLIC_CONVEX_SITE_URL: "https://demo.convex.site",
    });
    configure();
    expect(readFileSync(file, "utf8")).toBe(first);
    writeFileSync(join(root, "key"), "other-key");
    expect(() => configure()).toThrow();
    expect(readFileSync(join(root, "key"), "utf8")).toBe("other-key");
  } finally {
    rmSync(root, { recursive: true });
  }
});
