"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BreakdownRow } from "@/lib/metrics";

const PILLAR_COLOR: Record<string, string> = {
  Body: "#16a34a",
  Business: "#2563eb",
  Room: "#ea580c",
  Personal: "#64748b",
  Untagged: "#94a3b8",
};

export function TrendChart({ data }: { data: { label: string; impressions: number; reactions: number; posts: number }[] }) {
  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#eef0f3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#6b7080" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: "#6b7080" }} axisLine={false} tickLine={false} width={48} />
          <Tooltip />
          <Line type="monotone" dataKey="impressions" name="Impressions" stroke="#2f6bff" strokeWidth={2.4} dot={false} />
          <Line type="monotone" dataKey="reactions" name="Reactions" stroke="#ea580c" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakdownChart({ rows, colorByPillar = false }: { rows: BreakdownRow[]; colorByPillar?: boolean }) {
  const data = rows.filter((row) => row.posts > 0);
  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#eef0f3" vertical={false} />
          <XAxis dataKey="key" tick={{ fontSize: 11, fill: "#6b7080" }} interval={0} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: "#6b7080" }} axisLine={false} tickLine={false} width={40} />
          <Tooltip />
          <Bar dataKey="impressions" name="Impressions" radius={[4, 4, 0, 0]}>
            {data.map((row) => (
              <Cell key={row.key} fill={colorByPillar ? PILLAR_COLOR[row.key] ?? "#2f6bff" : "#2f6bff"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
