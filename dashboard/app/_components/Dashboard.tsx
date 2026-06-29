"use client";
import { useState, useMemo } from "react";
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

function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="text-3xl font-semibold text-slate-900 mt-1">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export function Dashboard() {
  const [siteIdx, setSiteIdx] = useState(0);
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>(PRESETS[1]);

  const sites = useQuery(api.stats.listSites);
  const siteId = sites?.[siteIdx]?.siteId ?? "";
  const { startDate, endDate } = dateRange(preset.days);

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
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-4">
        <span className="text-sm font-semibold text-slate-900 mr-2">Beacon</span>

        {/* Site selector */}
        <select
          value={siteIdx}
          onChange={(e) => setSiteIdx(Number(e.target.value))}
          className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {(sites ?? []).map((s: { siteId: string; displayName: string }, i: number) => (
            <option key={s.siteId} value={i}>
              {s.displayName}
            </option>
          ))}
        </select>

        {/* Date presets */}
        <div className="flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => setPreset(p)}
              className={`text-xs font-medium px-3 py-1.5 rounded-md transition-colors ${
                preset.label === p.label
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="ml-auto">
          <form action={logout}>
            <button
              type="submit"
              className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Metric cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard
            label="Pageviews"
            value={loading ? "—" : (stats?.pageviews ?? 0).toLocaleString()}
          />
          <MetricCard
            label="Visitors"
            value={loading ? "—" : (stats?.uniqueVisitors ?? 0).toLocaleString()}
          />
          <MetricCard
            label="Sessions"
            value={loading ? "—" : (stats?.sessions ?? 0).toLocaleString()}
            sub={stats ? `${fmtPct(stats.bounceRate)} bounce` : undefined}
          />
          <MetricCard
            label="Avg duration"
            value={loading ? "—" : fmtDuration(stats?.avgDurationSec)}
          />
        </div>

        {/* Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-700 mb-4">Pageviews</p>
          {loading ? (
            <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">
              Loading…
            </div>
          ) : (
            <PageviewsChart data={chartData} />
          )}
        </div>

        {/* Top pages + referrers */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <TopList title="Top Pages" rows={stats?.topPaths ?? []} />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <TopList title="Top Referrers" rows={stats?.topReferrers ?? []} />
          </div>
        </div>

        {/* Countries + devices + browsers */}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <TopList title="Countries" rows={stats?.countries ?? []} />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <TopList title="Devices" rows={stats?.devices ?? []} />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <TopList title="Browsers" rows={stats?.browsers ?? []} />
          </div>
        </div>

        {/* Custom events — only shown when data exists */}
        {stats && stats.customEvents.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <TopList title="Custom Events" rows={stats.customEvents} />
          </div>
        )}
      </main>
    </div>
  );
}
