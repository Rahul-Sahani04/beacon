export function TopList({
  title,
  rows,
  emptyText = "No data",
  loading,
}: {
  title: string;
  rows: [string, number][];
  emptyText?: string;
  loading?: boolean;
}) {
  const max = rows[0]?.[1] ?? 1;
  const total = rows.reduce((s, [, c]) => s + c, 0);

  return (
    <div>
      <h3 className="text-base font-medium tracking-wide text-slate-900 dark:text-white mb-6">{title}</h3>
      {loading ? (
        <div className="space-y-4">
          {[80, 60, 45, 35, 20].map((w) => (
            <div key={w} className="flex items-center gap-3">
              <div className="skeleton h-2 rounded flex-1" style={{ maxWidth: `${w}%` }} />
              <div className="skeleton h-2 w-8 rounded ml-auto" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm font-mono text-slate-500 dark:text-slate-400">{emptyText}</p>
      ) : (
        <div className="space-y-4">
          {rows.map(([label, count], i) => (
            <div key={label} className="toplist-row group relative">
              <div className="flex items-baseline justify-between gap-4 mb-1.5">
                <span className="text-sm text-slate-700 dark:text-slate-400 truncate group-hover:text-slate-900 dark:group-hover:text-white transition-colors" title={label}>
                  {label}
                </span>
                <span className="text-sm tabular-nums font-mono shrink-0 font-light text-slate-900 dark:text-white">
                  {count.toLocaleString()}
                  {total > 0 && (
                    <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                      {((count / total) * 100).toFixed(1)}%
                    </span>
                  )}
                </span>
              </div>
              <div className="h-1 w-full bg-slate-100 dark:bg-slate-800/60 rounded-full overflow-hidden">
                <div
                  className="toplist-bar h-full rounded-full"
                  style={{ width: `${(count / max) * 100}%`, transitionDelay: `${Math.min(i, 8) * 40}ms` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
