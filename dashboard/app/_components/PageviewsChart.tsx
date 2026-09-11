"use client";
import { useEffect, useId, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type Point = { date: string; pageviews: number; visitors: number; sessions: number };

function fmtDate(d: string) {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function useDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const el = document.documentElement;
    setDark(el.classList.contains("dark"));
    const obs = new MutationObserver(() => setDark(el.classList.contains("dark")));
    obs.observe(el, { attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function PageviewsChart({
  data,
  dataKey = "pageviews",
  label = "Views",
}: {
  data: Point[];
  dataKey?: "pageviews" | "visitors" | "sessions";
  label?: string;
}) {
  const dark = useDark();
  const gradientId = useId();
  const accent = dark ? "#a5b4fc" : "#4f46eb";

  if (!data.length) {
    return (
      <div className="h-[224px] flex items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
        <p className="text-sm font-mono text-slate-500 dark:text-slate-400">No data for this period</p>
      </div>
    );
  }

  const step = data.length > 60 ? 14 : data.length > 30 ? 7 : data.length > 14 ? 3 : 1;
  const total = data.reduce((s, p) => s + (p[dataKey] ?? 0), 0);

  return (
    <div role="img" aria-label={`Chart of ${label.toLowerCase()} over time, ${total.toLocaleString()} total`}>
    <ResponsiveContainer width="100%" height={224}>
      <AreaChart key={dataKey} data={data} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={accent} stopOpacity={0.28} />
            <stop offset="95%" stopColor={accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} horizontal={false} />
        <XAxis
          dataKey="date"
          tickFormatter={fmtDate}
          interval={step - 1}
          tick={{ fontSize: 11, fontFamily: "var(--font-geist-mono)", fill: dark ? "#94a3b8" : "#64748b" }}
          axisLine={false}
          tickLine={false}
          dy={10}
        />
        <YAxis
          tick={{ fontSize: 11, fontFamily: "var(--font-geist-mono)", fill: dark ? "#94a3b8" : "#64748b" }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
          dx={-10}
        />
        <Tooltip
          labelFormatter={(d: unknown) => fmtDate(String(d))}
          formatter={(v: unknown) => [Number(v).toLocaleString(), label]}
          contentStyle={{
            background: dark ? "rgba(10, 10, 10, 0.7)" : "rgba(255, 255, 255, 0.7)",
            backdropFilter: "blur(12px)",
            border: `1px solid ${dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"}`,
            borderRadius: 16,
            fontSize: 12,
            fontFamily: "var(--font-geist-sans)",
            color: dark ? "#f8fafc" : "#0f172a",
            boxShadow: "0 10px 25px -5px rgb(0 0 0 / 0.05)",
            padding: "12px 16px"
          }}
          itemStyle={{
            fontFamily: "var(--font-geist-mono)",
            fontWeight: 400
          }}
        />
        <Area
          type="monotone"
          dataKey={dataKey}
          stroke={accent}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          dot={false}
          activeDot={{ r: 4, fill: accent, strokeWidth: 0 }}
          animationDuration={600}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
    </div>
  );
}
