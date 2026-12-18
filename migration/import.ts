// DECISION: import into a clean events table (run once; not idempotent).
// Uses local `convex run` binary per batch to call the internal writeEventsBatch mutation.
import { execFileSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSONL = join(__dirname, "events.jsonl");
const BEACON_ROOT = join(__dirname, "..");
const CONVEX_BIN = join(BEACON_ROOT, "node_modules/.bin/convex");
const BATCH_SIZE = 500;

async function readEvents(): Promise<unknown[]> {
  const events: unknown[] = [];
  const rl = createInterface({ input: createReadStream(JSONL), crlfDelay: Infinity });
  for await (const line of rl) {
    if (line.trim()) {
      const event = JSON.parse(line) as { siteId: string };
      if (event.siteId === "rsahani.vercel.app") {
        events.push(event);
      }
    }
  }
  return events;
}

async function main() {
  const events = await readEvents();
  const total = events.length;
  console.log(`Loaded ${total} events from events.jsonl`);

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = events.slice(i, i + BATCH_SIZE);
    execFileSync(CONVEX_BIN, ["run", "ingest:writeEventsBatch", JSON.stringify({ events: batch })], {
      cwd: BEACON_ROOT,
      stdio: ["pipe", "pipe", "inherit"],
    });
    console.log(`Imported ${Math.min(i + BATCH_SIZE, total)} / ${total}`);
  }

  console.log("Done.");
}

main().catch((e) => { console.error(e); process.exit(1); });
