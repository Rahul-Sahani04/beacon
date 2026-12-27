"use client";
import { useMemo, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/lib/convex";
import {
  aggregate,
  buildChartData,
  dailyCsv,
  fmtDelta,
  fmtDuration,
  fmtPct,
  pctChange,
} from "@/lib/aggregate";
import { PageviewsChart } from "./PageviewsChart";
import { CustomEvents } from "./CustomEvents";
import { TopList } from "./TopList";
import { logout } from "@/app/login/actions";

import { isoDate, selectedRange, previousRange, dateLabel, type DateRange } from "@/lib/ranges";
import { SiteSetup, type SiteStep } from "./SiteSetup";
import { RangePicker } from "./RangePicker";

const CHART_METRICS = [
  { key: "pageviews", label: "Pageviews" },
  { key: "visitors", label: "Visitors" },
  { key: "sessions", label: "Sessions" },
] as const;

type ChartMetric = (typeof CHART_METRICS)[number]["key"];

const EyeIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
const UsersIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
const ActivityIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);
const ClockIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);
const SunIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
);
const MoonIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);
const BeaconIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.55a11 11 0 0 1 14.08 0" />
    <path d="M1.42 9a16 16 0 0 1 21.16 0" />
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
    <circle cx="12" cy="20" r="1" fill="currentColor" />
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

function MetricCard({
  label,
  value,
  sub,
  delta,
  icon,
  loading,
  index = 0,
}: {
  label: string;
  value: number | string;
  sub?: string;
  delta?: string;
  icon: React.ReactNode;
  loading?: boolean;
  index?: number;
}) {
  const positive = delta?.startsWith("+");
  const animated = useAnimatedNumber(
    typeof value === "number" ? value : 0,
    !loading && typeof value === "number",
  );
  const shown = typeof value === "number" ? animated.toLocaleString() : value;
  return (
    <div
      className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 min-w-0 p-3.5 sm:p-6"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="grid place-items-center size-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]">
          {icon}
        </span>
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-medium">{label}</p>
      </div>
      {loading ? (
        <div className="skeleton h-9 w-full max-w-28 rounded-lg" />
      ) : (
        <p className="text-2xl sm:text-3xl font-mono tabular-nums font-medium text-slate-900 dark:text-white leading-none tracking-tighter">
          {shown}
        </p>
      )}
      {!loading && (sub || delta) && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          {delta && (
            <span
              className={`tabular-nums font-mono ${positive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}
            >
              {delta}
            </span>
          )}
          {sub && <span>{sub}</span>}
        </p>
      )}
    </div>
  );
}

export function Dashboard({ development }: { development: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sites = useQuery(api.stats.listSites);

  const [siteStep, setSiteStep] = useState<SiteStep>();
  const [today, setToday] = useState(() => isoDate());
  const [compare, setCompare] = useState(false);
  useEffect(() => {
    const update = () => setToday(isoDate());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const [dark, setDark] = useState(false);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("pageviews");
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* Storage disabled */
    }
    setDark(next);
  }

  const activeSite = sites?.find((s) => s.siteId === searchParams.get("site")) ?? sites?.[0];
  const siteId = activeSite?.siteId ?? "";
  const range = selectedRange(searchParams, today);
  const { startDate, endDate } = range;
  const prev = previousRange(range);

  function changeSelection(selection: DateRange | string, selectedSite = siteId) {
    const params = new URLSearchParams({ site: selectedSite });
    if (typeof selection === "string") params.set("range", selection);
    else {
      params.set("from", selection.startDate);
      params.set("to", selection.endDate);
    }
    router.replace(`${pathname}?${params}`, { scroll: false });
  }

  function selectSite(id: string) {
    changeSelection(range.label === "Custom" ? range : range.label, id);
  }

  const rows = useQuery(api.stats.getDailyStats, siteId ? { siteId, startDate, endDate } : "skip");
  const prevRows = useQuery(
    api.stats.getDailyStats,
    siteId ? { siteId, startDate: prev.startDate, endDate: prev.endDate } : "skip",
  );

  const stats = useMemo(() => aggregate(rows ?? []), [rows]);
  const prevStats = useMemo(() => aggregate(prevRows ?? []), [prevRows]);
  const chartData = useMemo(
    () => buildChartData(rows ?? [], startDate, endDate),
    [rows, startDate, endDate],
  );
  const chartLabel =
    chartMetric === "visitors" ? "Visitors" : chartMetric === "sessions" ? "Sessions" : "Views";

  const previousData = useMemo(
    () => (compare && prevRows ? buildChartData(prevRows, prev.startDate, prev.endDate) : undefined),
    [compare, prevRows, prev.startDate, prev.endDate],
  );
  const loading = rows === undefined;
  const hasData = !loading && stats !== null;
  return (
    <div className="relative min-h-screen bg-transparent">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>
      <header className="sticky top-0 z-10 border-b border-slate-200/70 dark:border-slate-800/70 bg-[var(--background)]/80 backdrop-blur-xl">
        <div className="px-4 sm:px-8 py-4 flex flex-wrap items-center gap-x-3 sm:gap-x-6 gap-y-3 max-w-7xl mx-auto">
          <div className="flex items-center gap-2 mr-2">
            <span className="grid place-items-center size-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <BeaconIcon />
            </span>
            <span className="text-sm font-medium tracking-wide text-slate-900 dark:text-white">
              Beacon
            </span>
          </div>

          {activeSite && (
            <>
              <label className="sr-only" htmlFor="site-select">
                Site
              </label>
              <select
                id="site-select"
                value={siteId}
                disabled={!siteId}
                onChange={(e) => selectSite(e.target.value)}
                className="text-sm text-slate-600 dark:text-slate-400 bg-transparent hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-slate-400 cursor-pointer max-w-[min(35vw,16rem)] truncate"
              >
                {(sites ?? []).map((s: { siteId: string; displayName: string }) => (
                  <option key={s.siteId} value={s.siteId}>
                    {s.displayName}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap items-center gap-3 text-sm max-lg:order-last max-lg:w-full">
                {development && (
                  <span className="text-xs text-slate-600 dark:text-slate-400">Development</span>
                )}
                <button
                  className="text-[var(--accent-ink)] font-medium hover:underline"
                  onClick={() => setSiteStep({ kind: "install", site: activeSite })}
                >
                  Tracking code
                </button>
                <button
                  className="pill font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-500/10"
                  onClick={() => setSiteStep({ kind: "add" })}
                >
                  Add website
                </button>
              </div>
            </>
          )}

          <div className="ml-auto flex items-center gap-2 sm:gap-5">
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
              <button
                type="submit"
                className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors rounded focus-visible:outline-2 focus-visible:outline-slate-400"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      {siteStep && (
        <SiteSetup
          development={development}
          initial={siteStep}
          onClose={() => setSiteStep(undefined)}
          onSelect={selectSite}
        />
      )}

      <main className="relative max-w-7xl mx-auto px-4 sm:px-8 py-7 sm:py-9 space-y-5 sm:space-y-6">
        {sites !== undefined && sites.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
            <h1 className="text-xl font-semibold mb-2">Track your first website</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Enter your domain to get a tracking snippet.
            </p>
            <button
              className="mt-5 pill pill-active font-medium text-sm"
              onClick={() => setSiteStep({ kind: "add" })}
            >
              Add website
            </button>
          </div>
        )}

        {sites?.length !== 0 && (
          <>
            <div className="flex flex-wrap justify-between items-center gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl tracking-tight font-semibold">Traffic overview</h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {dateLabel(startDate)} – {dateLabel(endDate)} · UTC
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <RangePicker range={range} today={today} onChange={changeSelection} />
                {rows && rows.length > 0 && (
                  <a
                    className="text-sm font-medium text-[var(--accent-ink)] hover:underline"
                    href={`data:text/csv;charset=utf-8,${encodeURIComponent(dailyCsv(rows, startDate, endDate))}`}
                    download={`beacon-${siteId}-${startDate}-${endDate}.csv`}
                  >
                    Export CSV
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <MetricCard
                index={0}
                loading={loading}
                label="Pageviews"
                value={stats?.pageviews ?? 0}
                delta={
                  stats && prevStats
                    ? fmtDelta(pctChange(stats.pageviews, prevStats.pageviews))
                    : undefined
                }
                icon={<EyeIcon />}
              />
              <MetricCard
                index={1}
                loading={loading}
                label="Visitors"
                sub="Sum of daily visitors"
                value={stats?.uniqueVisitors ?? 0}
                delta={
                  stats && prevStats
                    ? fmtDelta(pctChange(stats.uniqueVisitors, prevStats.uniqueVisitors))
                    : undefined
                }
                icon={<UsersIcon />}
              />
              <MetricCard
                index={2}
                loading={loading}
                label="Sessions"
                value={stats?.sessions ?? 0}
                sub={stats ? `${fmtPct(stats.bounceRate)} bounce` : undefined}
                delta={
                  stats && prevStats
                    ? fmtDelta(pctChange(stats.sessions, prevStats.sessions))
                    : undefined
                }
                icon={<ActivityIcon />}
              />
              <MetricCard
                index={3}
                loading={loading}
                label="Avg duration"
                sub="Multi-page visits"
                value={fmtDuration(stats?.avgDurationSec)}
                icon={<ClockIcon />}
              />
            </div>

            <section
              aria-label="Traffic over time"
              className="animate-enter card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8"
              style={{ animationDelay: "120ms" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div
                  className="flex flex-wrap gap-0.5 sm:gap-1.5"
                  role="group"
                  aria-label="Chart metric"
                >
                  {CHART_METRICS.map((m) => (
                    <button
                      key={m.key}
                      aria-pressed={chartMetric === m.key}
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
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compare}
                    onChange={(e) => setCompare(e.target.checked)}
                    className="size-4 accent-[var(--accent)]"
                  />
                  Compare previous period
                </label>
              </div>
              {compare && (
                <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
                  <span className="inline-block w-5 border-t-2 border-dashed align-middle mr-2" />
                  {dateLabel(prev.startDate)} – {dateLabel(prev.endDate)}
                  {prevRows?.length === 0 && " · No traffic"}
                </p>
              )}
              {loading ? (
                <div className="skeleton h-[224px] rounded-xl" />
              ) : !hasData && !(compare && prevStats) ? (
                <div className="h-[224px] flex items-center justify-center px-5 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                  <p className="text-sm font-mono text-slate-500 dark:text-slate-400">
                    No traffic{activeSite ? ` for ${activeSite.displayName}` : ""} in this period
                  </p>
                </div>
              ) : (
                <PageviewsChart
                  data={chartData}
                  previous={previousData}
                  dataKey={chartMetric}
                  label={chartLabel}
                />
              )}
            </section>

            {hasData && (
              <div className="grid md:grid-cols-2 gap-4">
                {(
                  [
                    ["Top pages", stats.topPaths],
                    ["Referrers", stats.topReferrers],
                    ["Countries", stats.countries],
                    ["Campaigns", stats.campaigns],
                    ["Devices", stats.devices],
                    ["Browsers", stats.browsers],
                    ["Operating systems", stats.operatingSystems],
                  ] as const
                ).map(([title, items]) => (
                  <section
                    key={title}
                    className="min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
                  >
                    <TopList title={title} rows={items} total={stats.pageviews} />
                  </section>
                ))}
                <CustomEvents
                  key={JSON.stringify([siteId, startDate, endDate])}
                  siteId={siteId}
                  range={range}
                  rows={stats.customEvents}
                />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
