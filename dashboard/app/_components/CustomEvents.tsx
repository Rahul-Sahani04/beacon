import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/lib/convex";
import type { DateRange } from "@/lib/ranges";

export function CustomEvents({
  siteId,
  range,
  rows,
}: {
  siteId: string;
  range: DateRange;
  rows: [string, number][];
}) {
  const [selected, setSelected] = useState<string>();
  const { startDate, endDate } = range;
  const events = useQuery(
    api.stats.recentCustomEvents,
    selected ? { siteId, eventName: selected, startDate, endDate } : "skip",
  );

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
      <h2 className="font-semibold mb-4">Custom events</h2>
      {!rows.length && (
        <p className="text-sm text-slate-500 dark:text-slate-400">No events for this period</p>
      )}
      {rows.map(([name, count]) => (
        <div key={name}>
          <button
            type="button"
            aria-expanded={name === selected}
            onClick={() => setSelected(name === selected ? undefined : name)}
            className="flex gap-2 w-full items-center rounded-md p-2 text-sm hover:bg-[var(--accent-soft)]"
          >
            <span aria-hidden className="text-[var(--accent-ink)]">
              {name === selected ? "−" : "+"}
            </span>
            <span className="truncate" title={name}>
              {name}
            </span>
            <span className="ml-auto tabular-nums">{count.toLocaleString()}</span>
          </button>
          {name === selected && (
            <div className="my-2 p-3 rounded-lg bg-slate-100 dark:bg-slate-950 text-xs">
              <p role="status">
                {events ? `Latest occurrences (${events.length}) · UTC` : "Loading events…"}
              </p>
              <ol className="max-h-72 overflow-y-auto divide-y divide-slate-400/25">
                {events?.map(({ path, timestamp, properties }, i) => (
                  <li key={i} className="py-2 break-all">
                    <time>{new Date(timestamp).toISOString().slice(0, 19).replace("T", " ")}</time> ·{" "}
                    {path}
                    <pre className="mt-1 whitespace-pre-wrap">
                      {properties == null ? "No properties" : JSON.stringify(properties, null, 2)}
                    </pre>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
