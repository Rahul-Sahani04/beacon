// Backfill dailyStats for all migrated history + seed the sites table.
// Run once after import.ts completes:
//   node --experimental-strip-types migration/backfill.ts
import { execFileSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSONL = join(__dirname, "events.jsonl");
const BEACON_ROOT = join(__dirname, "..");
const CONVEX_BIN = join(BEACON_ROOT, "node_modules/.bin/convex");
const BATCH_SIZE = 30; // pairs per convex run call

const SITES = [
  { siteId: "www.rsahani.space",           displayName: "rsahani.space (www)" },
  { siteId: "rsahani.space",               displayName: "rsahani.space" },
  { siteId: "rsahani.vercel.app",          displayName: "rsahani.vercel.app" },
  { siteId: "www.rsahani.in",              displayName: "rsahani.in (www)" },
  { siteId: "blue-hour-amber.vercel.app",  displayName: "blue-hour-amber" },
  { siteId: "blue-hour-backup.vercel.app", displayName: "blue-hour-backup" },
];

function run(fn: string, args: unknown) {
  execFileSync(CONVEX_BIN, ["run", fn, JSON.stringify(args)], {
    cwd: BEACON_ROOT,
    stdio: ["pipe", "pipe", "inherit"],
  });
}

async function readPairs(): Promise<{ siteId: string; date: string }[]> {
  const seen = new Set<string>();
  const pairs: { siteId: string; date: string }[] = [];
  const rl = createInterface({ input: createReadStream(JSONL), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    const { siteId, timestamp } = JSON.parse(line) as { siteId: string; timestamp: number };
    const date = new Date(timestamp).toISOString().slice(0, 10);
    const key = `${siteId}|${date}`;
    if (!seen.has(key)) { seen.add(key); pairs.push({ siteId, date }); }
  }
  return pairs.sort((a, b) => a.date.localeCompare(b.date) || a.siteId.localeCompare(b.siteId));
}

async function main() {
  // 1. Seed sites table (idempotent — clearEvents already ran; sites table is empty)
  console.log("Seeding sites table...");
  for (const site of SITES) {
    run("admin:seedSite", { siteId: site.siteId, displayName: site.displayName });
  }
  console.log(`Seeded ${SITES.length} sites.`);

  // 2. Backfill rollups for all unique (siteId, date) pairs
  const pairs = await readPairs();
  console.log(`Backfilling ${pairs.length} (siteId, date) pairs...`);

  for (let i = 0; i < pairs.length; i += BATCH_SIZE) {
    const batch = pairs.slice(i, i + BATCH_SIZE);
    run("rollup:rollupDateBatch", { pairs: batch });
    console.log(`Rolled up ${Math.min(i + BATCH_SIZE, pairs.length)} / ${pairs.length}`);
  }

  console.log("Backfill complete.");
}

main().catch((e) => { console.error(e); process.exit(1); });
