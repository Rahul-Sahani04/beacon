"use client";
import { useMemo, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/lib/convex";
import { aggregate, buildChartData, fmtDelta, fmtDuration, fmtPct, pctChange } from "@/lib/aggregate";
import { PageviewsChart } from "./PageviewsChart";
import { TopList } from "./TopList";
import { logout } from "@/app/login/actions";

const PRESETS = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "6M", days: 180 },
] as const;

const CHART_METRICS = [
  { key: "pageviews", label: "Pageviews" },
  { key: "visitors", label: "Visitors" },
  { key: "sessions", label: "Sessions" },
] as const;

type ChartMetric = (typeof CHART_METRICS)[number]["key"];

function toISODate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function dateRange(days: number) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - days + 1);
  return { startDate: toISODate(start), endDate: toISODate(end) };
}

function prevRange(startDate: string, endDate: string) {
  const start = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  const prevEnd = new Date(start);
  prevEnd.setUTCDate(prevEnd.getUTCDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setUTCDate(prevStart.getUTCDate() - days + 1);
  return { startDate: toISODate(prevStart), endDate: toISODate(prevEnd) };
}

function fmtDateLabel(d: string) {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  });
}

const EyeIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
  </svg>
);
const UsersIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const ActivityIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
  </svg>
);
const ClockIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
);
const SunIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="5"/>
    <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
    <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
  </svg>
);
const MoonIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
  </svg>
);
const BeaconIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
    <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
    <circle cx="12" cy="20" r="1" fill="currentColor"/>
  </svg>
);

function useAnimatedNumber(target: number, enabled: boolean) {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    if (!enabled) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }
    const from = prevRef.current;
    if (from === target) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const dur = 700;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(from + (target - from) * eased));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      prevRef.current = target;
    };
  }, [target, enabled]);

  return display;
}

function MetricCard({ label, value, sub, delta, icon, loading, index = 0 }: {
  label: string; value: number | string; sub?: string; delta?: string; icon: React.ReactNode; loading?: boolean; index?: number;
}) {
  const positive = delta?.startsWith("+");
  const animated = useAnimatedNumber(typeof value === "number" ? value : 0, !loading && typeof value === "number");
  const shown = typeof value === "number" ? animated.toLocaleString() : value;
  return (
    <div
      className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="grid place-items-center size-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]">{icon}</span>
        <p className="text-sm text-slate-700 dark:text-slate-200 font-medium tracking-wide">{label}</p>
      </div>
      {loading ? (
        <div className="skeleton h-9 w-28 rounded-lg" />
      ) : (
        <p className="text-3xl font-mono tabular-nums font-medium text-slate-900 dark:text-white leading-none tracking-tighter">{shown}</p>
      )}
      {!loading && (sub || delta) && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 flex items-center gap-2">
          {delta && (
            <span className={`tabular-nums font-mono ${positive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}>
              {delta}
            </span>
          )}
          {sub && <span>{sub}</span>}
        </p>
      )}
    </div>
  );
}

export function Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sites = useQuery(api.stats.listSites);

  const [dark, setDark] = useState(false);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("pageviews");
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
  const activeSite = sites?.find((s: { siteId: string; displayName: string }) => s.siteId === siteId);

  // Memoized so the query args are stable across renders (no refetch loop,
  // no midnight-boundary flicker mid-session).
  const { startDate, endDate } = useMemo(() => dateRange(preset.days), [preset.days]);
  const prev = useMemo(() => prevRange(startDate, endDate), [startDate, endDate]);

  // Default the URL to the first site + 30D once the site list arrives.
  useEffect(() => {
    if (sites?.length && !urlSite) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("site", sites[0].siteId);
      if (!params.get("range")) params.set("range", "30D");
      router.replace(`${pathname}?${params}`, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sites?.length, urlSite, pathname]);

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.replace(`${pathname}?${params}`, { scroll: false });
  }

  const rows = useQuery(
    api.stats.getDailyStats,
    siteId ? { siteId, startDate, endDate } : "skip"
  );
  const prevRows = useQuery(
    api.stats.getDailyStats,
    siteId ? { siteId, startDate: prev.startDate, endDate: prev.endDate } : "skip"
  );

  const stats = useMemo(() => aggregate(rows ?? []), [rows]);
  const prevStats = useMemo(() => aggregate(prevRows ?? []), [prevRows]);
  const chartData = useMemo(
    () => buildChartData(rows ?? [], startDate, endDate),
    [rows, startDate, endDate]
  );
  const chartLabel =
    chartMetric === "visitors" ? "Visitors" : chartMetric === "sessions" ? "Sessions" : "Views";

  const loading = rows === undefined;
  const hasData = !loading && stats !== null;
  const lastDate = rows?.length ? [...rows].sort((a, b) => (a.date < b.date ? -1 : 1)).at(-1)?.date : undefined;

  return (
    <div className="relative min-h-screen bg-transparent">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>
      <header className="sticky top-0 z-10 border-b border-slate-200/70 dark:border-slate-800/70 bg-[var(--background)]/80 backdrop-blur-xl">
        <div className="px-4 sm:px-8 py-4 flex flex-wrap items-center gap-x-6 gap-y-3 max-w-7xl mx-auto">
          <div className="flex items-center gap-2 mr-2">
            <span className="grid place-items-center size-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]"><BeaconIcon /></span>
            <span className="text-sm font-medium tracking-wide text-slate-900 dark:text-white">Beacon</span>
          </div>

          <label className="sr-only" htmlFor="site-select">Site</label>
          <select
            id="site-select"
            value={siteId}
            onChange={(e) => updateParam("site", e.target.value)}
            className="text-sm text-slate-600 dark:text-slate-400 bg-transparent hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-slate-400 cursor-pointer max-w-[12rem] truncate"
          >
            {(sites ?? []).map((s: { siteId: string; displayName: string }) => (
              <option key={s.siteId} value={s.siteId}>{s.displayName}</option>
            ))}
          </select>

          <nav aria-label="Date range" className="flex gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => updateParam("range", p.label)}
                aria-pressed={preset.label === p.label}
                className={`pill text-sm tracking-wide ${
                  preset.label === p.label
                    ? "pill-active font-medium"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10"
                }`}
              >
                {p.label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-5">
            <button
              type="button"
              onClick={toggleTheme}
              className="grid place-items-center size-8 rounded-full text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              <span key={dark ? "sun" : "moon"} className="theme-icon">
                {dark ? <SunIcon /> : <MoonIcon />}
              </span>
            </button>
            <form action={logout}>
              <button type="submit" className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors rounded focus-visible:outline-2 focus-visible:outline-slate-400">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="relative max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-6 sm:space-y-8">
        {sites !== undefined && sites.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white mb-1">No sites yet</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-mono">Seed one with the admin seedSite mutation, then reload.</p>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <MetricCard
            index={0}
            loading={loading}
            label="Pageviews"
            value={stats?.pageviews ?? 0}
            delta={stats && prevStats ? fmtDelta(pctChange(stats.pageviews, prevStats.pageviews)) : undefined}
            icon={<EyeIcon />}
          />
          <MetricCard
            index={1}
            loading={loading}
            label="Visitors"
            value={stats?.uniqueVisitors ?? 0}
            delta={stats && prevStats ? fmtDelta(pctChange(stats.uniqueVisitors, prevStats.uniqueVisitors)) : undefined}
            icon={<UsersIcon />}
          />
          <MetricCard
            index={2}
            loading={loading}
            label="Sessions"
            value={stats?.sessions ?? 0}
            sub={stats ? `${fmtPct(stats.bounceRate)} bounce` : undefined}
            delta={stats && prevStats ? fmtDelta(pctChange(stats.sessions, prevStats.sessions)) : undefined}
            icon={<ActivityIcon />}
          />
          <MetricCard index={3} loading={loading} label="Avg duration" value={fmtDuration(stats?.avgDurationSec)} icon={<ClockIcon />} />
        </div>

        <section aria-label="Traffic over time" className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8" style={{ animationDelay: "120ms" }}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex gap-1.5" role="tablist" aria-label="Chart metric">
              {CHART_METRICS.map((m) => (
                <button
                  key={m.key}
                  role="tab"
                  aria-selected={chartMetric === m.key}
                  onClick={() => setChartMetric(m.key)}
                  className={`pill text-sm tracking-wide ${
                    chartMetric === m.key
                      ? "pill-active font-medium"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-xs sm:text-sm font-mono text-slate-500 dark:text-slate-400">
              {fmtDateLabel(startDate)} — {fmtDateLabel(endDate)}
            </p>
          </div>
          {loading ? (
            <div className="skeleton h-[224px] rounded-xl" />
          ) : !hasData ? (
            <div className="h-[224px] flex items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              <p className="text-sm font-mono text-slate-500 dark:text-slate-400">
                No traffic{activeSite ? ` for ${activeSite.displayName}` : ""} in this period
              </p>
            </div>
          ) : (
            <PageviewsChart data={chartData} dataKey={chartMetric} label={chartLabel} />
          )}
          {lastDate && !loading && (
            <p className="text-xs font-mono text-slate-400 dark:text-slate-500 mt-4">
              Data through {fmtDateLabel(lastDate)} · nightly rollup
            </p>
          )}
        </section>

        <div className="grid md:grid-cols-2 gap-6 sm:gap-8">
          <div className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8" style={{ animationDelay: "180ms" }}>
            <TopList title="Top Pages" rows={stats?.topPaths ?? []} loading={loading} />
          </div>
          <div className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8" style={{ animationDelay: "240ms" }}>
            <TopList title="Top Referrers" rows={stats?.topReferrers ?? []} loading={loading} />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 sm:gap-8">
          <div className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8" style={{ animationDelay: "300ms" }}>
            <TopList title="Countries" rows={stats?.countries ?? []} loading={loading} />
          </div>
          <div className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8" style={{ animationDelay: "360ms" }}>
            <TopList title="Devices" rows={stats?.devices ?? []} loading={loading} />
          </div>
          <div className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8" style={{ animationDelay: "420ms" }}>
            <TopList title="Browsers" rows={stats?.browsers ?? []} loading={loading} />
          </div>
        </div>

        {stats && stats.customEvents.length > 0 && (
          <div className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8">
            <TopList title="Custom Events" rows={stats.customEvents} />
          </div>
        )}
      </main>
    </div>
  );
}
