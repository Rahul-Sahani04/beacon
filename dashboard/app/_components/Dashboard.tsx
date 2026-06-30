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

const EyeIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
);
const UsersIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const ActivityIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
  </svg>
);
const ClockIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <polyline points="12 6 12 12 16 14"/>
  </svg>
);
const SunIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="5"/>
    <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
    <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
  </svg>
);
const MoonIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
  </svg>
);
const BeaconIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
    <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
    <circle cx="12" cy="20" r="1" fill="currentColor"/>
  </svg>
);

function MetricCard({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="p-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
          {icon}
        </div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</p>
      </div>
      <p className="text-3xl font-semibold text-slate-900 dark:text-white">{value}</p>
      {sub && <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>}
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

  // URL is the single source of truth for site + range
  const urlSite = searchParams.get("site") ?? "";
  const urlRange = searchParams.get("range") ?? "";
  const preset = PRESETS.find((p) => p.label === urlRange) ?? PRESETS[1];
  const siteId = urlSite || (sites?.[0]?.siteId ?? "");

  const { startDate, endDate } = dateRange(preset.days);

  // Write defaults to URL on first load (so refresh restores them)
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
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3 flex items-center gap-4">
        <div className="flex items-center gap-2 mr-2">
          <span className="text-indigo-500"><BeaconIcon /></span>
          <span className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">Beacon</span>
        </div>

        <select
          value={siteId}
          onChange={(e) => updateParam("site", e.target.value)}
          className="text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {(sites ?? []).map((s: { siteId: string; displayName: string }) => (
            <option key={s.siteId} value={s.siteId}>{s.displayName}</option>
          ))}
        </select>

        <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 gap-0.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => updateParam("range", p.label)}
              className={`text-xs font-medium px-3 py-1.5 rounded-md transition-colors ${
                preset.label === p.label
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle theme"
          >
            {dark ? <SunIcon /> : <MoonIcon />}
          </button>
          <form action={logout}>
            <button type="submit" className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard label="Pageviews" value={loading ? "—" : (stats?.pageviews ?? 0).toLocaleString()} icon={<EyeIcon />} />
          <MetricCard label="Visitors" value={loading ? "—" : (stats?.uniqueVisitors ?? 0).toLocaleString()} icon={<UsersIcon />} />
          <MetricCard
            label="Sessions"
            value={loading ? "—" : (stats?.sessions ?? 0).toLocaleString()}
            sub={stats ? `${fmtPct(stats.bounceRate)} bounce` : undefined}
            icon={<ActivityIcon />}
          />
          <MetricCard label="Avg duration" value={loading ? "—" : fmtDuration(stats?.avgDurationSec)} icon={<ClockIcon />} />
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">Pageviews</p>
          {loading ? (
            <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">Loading…</div>
          ) : (
            <PageviewsChart data={chartData} />
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Top Pages" rows={stats?.topPaths ?? []} />
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Top Referrers" rows={stats?.topReferrers ?? []} />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Countries" rows={stats?.countries ?? []} />
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Devices" rows={stats?.devices ?? []} />
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Browsers" rows={stats?.browsers ?? []} />
          </div>
        </div>

        {stats && stats.customEvents.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <TopList title="Custom Events" rows={stats.customEvents} />
          </div>
        )}
      </main>
    </div>
  );
}
