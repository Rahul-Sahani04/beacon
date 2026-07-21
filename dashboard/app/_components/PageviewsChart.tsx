"use client";
import { useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type Point = { date: string; pageviews: number };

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

export function PageviewsChart({ data }: { data: Point[] }) {
  const dark = useDark();
  if (!data.length) return null;

  const step = data.length > 60 ? 14 : data.length > 30 ? 7 : data.length > 14 ? 3 : 1;

  return (
    <ResponsiveContainer width="100%" height={224}>
      <AreaChart data={data} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="pv" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={dark ? "#f8fafc" : "#0f172a"} stopOpacity={dark ? 0.12 : 0.08} />
            <stop offset="95%" stopColor={dark ? "#f8fafc" : "#0f172a"} stopOpacity={0} />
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
          formatter={(v: unknown) => [Number(v).toLocaleString(), "Views"]}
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
          dataKey="pageviews"
          stroke={dark ? "#64748b" : "#475569"}
          strokeWidth={1.5}
          fill="url(#pv)"
          dot={false}
          activeDot={{ r: 4, fill: dark ? "#f8fafc" : "#0f172a", strokeWidth: 0 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
