export function TopList({
  title,
  rows,
  emptyText = "No data",
}: {
  title: string;
  rows: [string, number][];
  emptyText?: string;
}) {
  const max = rows[0]?.[1] ?? 1;
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-700 mb-3">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">{emptyText}</p>
      ) : (
        <div className="space-y-2">
          {rows.map(([label, count]) => (
            <div key={label} className="flex items-center gap-2 text-sm">
              <span
                className="truncate text-slate-600 min-w-0 flex-1"
                title={label}
              >
                {label}
              </span>
              <div className="w-24 shrink-0 bg-slate-100 rounded-full h-1.5">
                <div
                  className="bg-indigo-500 h-1.5 rounded-full"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
              <span className="text-slate-500 tabular-nums w-10 text-right shrink-0">
                {count.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
