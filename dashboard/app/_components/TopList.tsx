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

  return (
    <div>
      <h3 className="text-base font-medium tracking-wide text-slate-900 dark:text-white mb-6">{title}</h3>
      {loading ? (
        <div className="space-y-4">
          {[80, 60, 45, 35, 20].map((w) => (
            <div key={w} className="flex items-center gap-3">
              <div className="h-2 rounded bg-slate-100 dark:bg-slate-800 animate-pulse flex-1" style={{ maxWidth: `${w}%` }} />
              <div className="h-2 w-8 rounded bg-slate-100 dark:bg-slate-800 animate-pulse ml-auto" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm font-mono text-slate-500 dark:text-slate-400">{emptyText}</p>
      ) : (
        <div className="space-y-4">
          {rows.map(([label, count]) => (
            <div key={label} className="group relative">
              <div className="flex items-center justify-between gap-4 mb-2">
                <span className="text-sm text-slate-700 dark:text-slate-400 truncate group-hover:text-slate-900 dark:group-hover:text-white transition-colors" title={label}>
                  {label}
                </span>
                <span className="text-sm text-slate-900 dark:text-white tabular-nums font-mono shrink-0 font-light">
                  {count.toLocaleString()}
                </span>
              </div>
              <div className="h-[2px] w-full bg-slate-50 dark:bg-slate-800/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-200 dark:bg-slate-700 rounded-full transition-all"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
