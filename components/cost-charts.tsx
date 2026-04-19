"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";

export interface CpmDecompositionPoint {
  date: string;
  fuel: number;
  driverPay: number;
  fixed: number;
  variable: number;
  overhead: number;
}

export function CpmDecompositionChart({ data }: { data: CpmDecompositionPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>CPM decomposition</CardTitle>
        <CardDescription>Fleet cost/mile broken down by category — last 30 days</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="date" fontSize={11} stroke="currentColor" opacity={0.6} />
              <YAxis fontSize={11} stroke="currentColor" opacity={0.6} tickFormatter={(v) => `$${v.toFixed(2)}`} />
              <Tooltip formatter={(v: number) => `$${v.toFixed(2)}`} contentStyle={{ background: "hsl(222 47% 9%)", border: "1px solid hsl(217 33% 17%)" }} />
              <Legend />
              <Area type="monotone" dataKey="fuel" stackId="1" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.4} />
              <Area type="monotone" dataKey="driverPay" stackId="1" stroke="#22c55e" fill="#22c55e" fillOpacity={0.4} />
              <Area type="monotone" dataKey="fixed" stackId="1" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.4} />
              <Area type="monotone" dataKey="variable" stackId="1" stroke="#ef4444" fill="#ef4444" fillOpacity={0.4} />
              <Area type="monotone" dataKey="overhead" stackId="1" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.4} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export interface MarginByDriverPoint { name: string; margin: number; driverId: string; cpm: number; rpm: number; }

export function MarginByDriverChart({ data, onClick }: { data: MarginByDriverPoint[]; onClick?: (d: MarginByDriverPoint) => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Margin per mile by driver</CardTitle>
        <CardDescription>Click a bar to drill into that driver&apos;s 30-day cost profile.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="name" fontSize={11} stroke="currentColor" opacity={0.6} />
              <YAxis fontSize={11} stroke="currentColor" opacity={0.6} tickFormatter={(v) => `$${v.toFixed(2)}`} />
              <Tooltip
                formatter={(v: number, name: string) => [`$${v.toFixed(2)}`, name === "margin" ? "Margin/mi" : name]}
                contentStyle={{ background: "hsl(222 47% 9%)", border: "1px solid hsl(217 33% 17%)" }}
              />
              <Bar
                dataKey="margin"
                onClick={(_, idx) => onClick && onClick(data[idx])}
                cursor="pointer"
              >
                {data.map((d, i) => (
                  <Cell key={i} fill={d.margin >= 0.2 ? "#22c55e" : d.margin >= 0.05 ? "#f59e0b" : "#ef4444"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export interface MarginByLanePoint { lane: string; margin: number; cpm: number; rpm: number; miles: number; }

export function MarginByLaneChart({ data }: { data: MarginByLanePoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Margin per mile by lane</CardTitle>
        <CardDescription>Top lanes, last 30 days.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="lane" fontSize={11} stroke="currentColor" opacity={0.6} />
              <YAxis fontSize={11} stroke="currentColor" opacity={0.6} tickFormatter={(v) => `$${v.toFixed(2)}`} />
              <Tooltip
                formatter={(v: number) => `$${v.toFixed(2)}/mi`}
                contentStyle={{ background: "hsl(222 47% 9%)", border: "1px solid hsl(217 33% 17%)" }}
              />
              <Bar dataKey="margin">
                {data.map((d, i) => (
                  <Cell key={i} fill={d.margin >= 0.1 ? "#22c55e" : d.margin >= 0 ? "#f59e0b" : "#ef4444"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export interface CorridorHeatPoint { corridor: string; week: string; index: number; }

export function CorridorHeatmap({ data, corridors, weeks }: { data: CorridorHeatPoint[]; corridors: string[]; weeks: string[] }) {
  const get = (c: string, w: string) => data.find((d) => d.corridor === c && d.week === w)?.index ?? 1.0;
  function cellColor(idx: number): string {
    if (idx >= 1.10) return "bg-[hsl(var(--danger))]/70";
    if (idx >= 1.05) return "bg-[hsl(var(--warn))]/70";
    if (idx >= 1.00) return "bg-[hsl(var(--ok))]/40";
    return "bg-muted";
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Corridor cost index</CardTitle>
        <CardDescription>Fuel/toll multiplier by corridor × week. Red = pay more to cross.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 text-xs">
            <thead>
              <tr>
                <th className="px-1 py-1 text-left font-medium text-muted-foreground">Corridor</th>
                {weeks.map((w) => (
                  <th key={w} className="px-1 py-1 font-medium text-muted-foreground">{w}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {corridors.map((c) => (
                <tr key={c}>
                  <td className="py-0.5 text-left font-mono text-[11px] text-foreground/80">{c}</td>
                  {weeks.map((w) => {
                    const idx = get(c, w);
                    return (
                      <td key={w} className={`rounded px-2 py-1.5 text-center tabular-nums ${cellColor(idx)}`} title={`${c} · ${w}: ${idx.toFixed(2)}×`}>
                        {idx.toFixed(2)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
