import { useState } from "react";
import { fmtPct } from "@/lib/aggregate";

export function TopList({
  title,
  rows,
  total,
}: {
  title: string;
  rows: [string, number][];
  total: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const limit = 5;

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-semibold">{title}</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">Views · Share</span>
      </div>
      {!rows.length && (
        <p className="text-sm text-slate-500 dark:text-slate-400">No data for this period</p>
      )}
      <ol className="space-y-1">
        {rows.slice(0, expanded ? rows.length : limit).map(([label, count]) => (
          <li
            key={label}
            className="relative isolate flex items-center justify-between gap-3 p-2 text-sm"
          >
            <div
              aria-hidden
              className="absolute inset-y-0 left-0 -z-10 rounded-md bg-[var(--accent-soft)]"
              style={{ width: `${(count / rows[0][1]) * 100}%` }}
            />
            <span className="truncate" title={label}>
              {label}
            </span>
            <span className="shrink-0 tabular-nums">
              {count.toLocaleString()}
              {!!total && (
                <span className="inline-block w-16 text-right text-xs text-slate-600 dark:text-slate-300">
                  {fmtPct(count / total)}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      {rows.length > limit && (
        <button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="mt-3 text-sm font-medium text-[var(--accent-ink)] hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </>
  );
}
