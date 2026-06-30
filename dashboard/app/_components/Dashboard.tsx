"use client";
import { useMemo, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/lib/convex";
import { aggregate, buildChartData, fmtDuration, fmtPct } from "@/lib/aggregate";
import { PageviewsChart } from "./PageviewsChart";
import { TopList } from "./TopList";
import { logout } from "@/app/login/actions";

const PRESETS = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "6M", days: 180 },
] as const;

function dateRange(days: number) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - days + 1);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

function fmtDateLabel(d: string) {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  });
}

const EyeIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
  </svg>
);
const UsersIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const ActivityIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
  </svg>
);
const ClockIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
);
const SunIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="5"/>
    <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
    <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
  </svg>
);
const MoonIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
  </svg>
);
const BeaconIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
    <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
    <circle cx="12" cy="20" r="1" fill="currentColor"/>
  </svg>
);

function MetricCard({ label, value, sub, icon, loading }: {
  label: string; value: string; sub?: string; icon: React.ReactNode; loading?: boolean;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-slate-400 dark:text-slate-500">{icon}</span>
        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</p>
      </div>
      {loading ? (
        <div className="h-8 w-28 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
      ) : (
        <p className="text-[2rem] font-mono tabular-nums font-semibold text-slate-900 dark:text-white leading-none tracking-tight">{value}</p>
      )}
      {sub && !loading && <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">{sub}</p>}
    </div>
  );
}

export function Dashboard() {
  const searchParams = useSearchParams();
  const sites = useQuery(api.stats.listSites);

  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  }

  const urlSite = searchParams.get("site") ?? "";
  const urlRange = searchParams.get("range") ?? "";
  const preset = PRESETS.find((p) => p.label === urlRange) ?? PRESETS[1];
  const siteId = urlSite || (sites?.[0]?.siteId ?? "");

  const { startDate, endDate } = dateRange(preset.days);

  useEffect(() => {
    if (sites?.length && !urlSite) {
      const params = new URLSearchParams(window.location.search);
      params.set("site", sites[0].siteId);
      if (!params.get("range")) params.set("range", "30D");
      window.history.replaceState(null, "", `?${params}`);
    }
  // ponytail: dep on sites.length only — fires once when list arrives
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sites?.length]);

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    window.history.replaceState(null, "", `?${params}`);
  }

  const rows = useQuery(
    api.stats.getDailyStats,
    siteId ? { siteId, startDate, endDate } : "skip"
  );

  const stats = useMemo(() => aggregate(rows ?? []), [rows]);
  const chartData = useMemo(
    () => buildChartData(rows ?? [], startDate, endDate),
    [rows, startDate, endDate]
  );

  const loading = rows === undefined;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3 flex items-center gap-3">
        <div className="flex items-center gap-2 mr-2">
          <span className="text-slate-700 dark:text-slate-200"><BeaconIcon /></span>
          <span className="text-sm font-semibold text-slate-900 dark:text-white">Beacon</span>
        </div>

        <select
          value={siteId}
          onChange={(e) => updateParam("site", e.target.value)}
          className="text-sm border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          {(sites ?? []).map((s: { siteId: string; displayName: string }) => (
            <option key={s.siteId} value={s.siteId}>{s.displayName}</option>
          ))}
        </select>

        <div className="flex border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => updateParam("range", p.label)}
              className={`text-xs font-medium px-3 py-1.5 transition-colors border-r border-slate-200 dark:border-slate-700 last:border-r-0 ${
                preset.label === p.label
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                  : "bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle theme"
          >
            {dark ? <SunIcon /> : <MoonIcon />}
          </button>
          <form action={logout}>
            <button type="submit" className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors px-2 py-1">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard loading={loading} label="Pageviews" value={(stats?.pageviews ?? 0).toLocaleString()} icon={<EyeIcon />} />
          <MetricCard loading={loading} label="Visitors" value={(stats?.uniqueVisitors ?? 0).toLocaleString()} icon={<UsersIcon />} />
          <MetricCard
            loading={loading}
            label="Sessions"
            value={(stats?.sessions ?? 0).toLocaleString()}
            sub={stats ? `${fmtPct(stats.bounceRate)} bounce` : undefined}
            icon={<ActivityIcon />}
          />
          <MetricCard loading={loading} label="Avg duration" value={fmtDuration(stats?.avgDurationSec)} icon={<ClockIcon />} />
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Pageviews</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {fmtDateLabel(startDate)} – {fmtDateLabel(endDate)}
            </p>
          </div>
          {loading ? (
            <div className="h-[200px] rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : (
            <PageviewsChart data={chartData} />
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Top Pages" rows={stats?.topPaths ?? []} loading={loading} />
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Top Referrers" rows={stats?.topReferrers ?? []} loading={loading} />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Countries" rows={stats?.countries ?? []} loading={loading} />
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Devices" rows={stats?.devices ?? []} loading={loading} />
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Browsers" rows={stats?.browsers ?? []} loading={loading} />
          </div>
        </div>

        {stats && stats.customEvents.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Custom Events" rows={stats.customEvents} />
          </div>
        )}
      </main>
    </div>
  );
}
