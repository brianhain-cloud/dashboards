"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BreakdownRow } from "@/lib/metrics";

const tick = { fontSize: 12, fill: "#8b909a" };
const grid = "#f3f3f5";

export function TrendChart({ data }: { data: { label: string; impressions: number; reactions: number; posts: number }[] }) {
  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
          <YAxis tick={tick} axisLine={false} tickLine={false} width={40} />
          <Tooltip cursor={{ stroke: "#ececef" }} />
          <Line type="monotone" dataKey="impressions" name="Impressions" stroke="#2c4bff" strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakdownChart({ rows }: { rows: BreakdownRow[]; colorByPillar?: boolean }) {
  const data = rows.filter((row) => row.posts > 0);
  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="key" tick={tick} interval={0} axisLine={false} tickLine={false} />
          <YAxis tick={tick} axisLine={false} tickLine={false} width={36} />
          <Tooltip cursor={{ fill: "#fafafa" }} />
          <Bar dataKey="impressions" name="Impressions" fill="#d9dce6" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
