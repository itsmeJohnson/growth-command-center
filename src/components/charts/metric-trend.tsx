"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface TrendPoint {
  label: string; // e.g. "Jul"
  value: number;
}

/**
 * Small trend chart for a single metric. For "down is good" metrics (average position)
 * pass invert so the axis is reversed and an upward line still reads as improvement.
 */
export function MetricTrend({
  data,
  color = "hsl(213 94% 40%)",
  invert = false,
  height = 180,
}: {
  data: TrendPoint[];
  color?: string;
  invert?: boolean;
  height?: number;
}) {
  const id = `grad-${Math.random().toString(36).slice(2, 8)}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 20% 89%)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(215 16% 47%)" }} tickLine={false} axisLine={false} />
        <YAxis
          tick={{ fontSize: 11, fill: "hsl(215 16% 47%)" }}
          tickLine={false}
          axisLine={false}
          reversed={invert}
          width={40}
          domain={["auto", "auto"]}
        />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(214 20% 89%)" }}
          labelStyle={{ fontWeight: 600 }}
        />
        <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#${id})`} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
