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
      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">{title}</h3>
      {loading ? (
        <div className="space-y-2.5">
          {[80, 60, 45, 35, 20].map((w) => (
            <div key={w} className="flex items-center gap-3">
              <div className="h-3.5 rounded bg-slate-100 dark:bg-slate-800 animate-pulse flex-1" style={{ maxWidth: `${w}%` }} />
              <div className="h-3.5 w-8 rounded bg-slate-100 dark:bg-slate-800 animate-pulse ml-auto" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-400 dark:text-slate-600">{emptyText}</p>
      ) : (
        <div className="space-y-2">
          {rows.map(([label, count]) => (
            <div key={label} className="group">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-sm text-slate-700 dark:text-slate-300 truncate font-medium" title={label}>
                  {label}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums font-mono shrink-0">
                  {count.toLocaleString()}
                </span>
              </div>
              <div className="h-0.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-400 dark:bg-slate-500 rounded-full transition-all"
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
