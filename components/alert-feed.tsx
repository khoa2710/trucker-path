"use client";

import { useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export interface AlertItem {
  id: string;
  kind: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  subjectType: string;
  subjectId: string;
  message: string;
  firedAt: string;
}

function toneFor(sev: AlertItem["severity"]): "ok" | "warn" | "danger" | "outline" {
  if (sev === "HIGH") return "danger";
  if (sev === "MEDIUM") return "warn";
  return "outline";
}

export function AlertFeed({ initial = [] }: { initial?: AlertItem[] }) {
  const [alerts, setAlerts] = useState<AlertItem[]>(initial);
  const [connected, setConnected] = useState(false);
  const [voiceOnHigh, setVoiceOnHigh] = useState(true);

  useEffect(() => {
    const es = new EventSource("/api/alerts/stream");
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.addEventListener("snapshot", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as AlertItem[];
      setAlerts((prev) => {
        const map = new Map(prev.map((a) => [a.id, a]));
        data.forEach((a) => map.set(a.id, a));
        return [...map.values()].sort((a, b) => b.firedAt.localeCompare(a.firedAt));
      });
    });
    es.addEventListener("alert", (e) => {
      const a = JSON.parse((e as MessageEvent).data) as AlertItem;
      setAlerts((prev) => [a, ...prev.filter((x) => x.id !== a.id)].slice(0, 200));
      if (voiceOnHigh && a.severity === "HIGH") speak(a.message);
    });
    return () => es.close();
  }, [voiceOnHigh]);

  async function speak(text: string) {
    try {
      const r = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, mode: "alert" }),
      });
      if (r.status === 204 || !r.ok || !r.body) return;
      const blob = await r.blob();
      const audio = new Audio(URL.createObjectURL(blob));
      await audio.play();
    } catch {
      // swallow — voice is a best-effort cherry on top
    }
  }

  const grouped = groupByBucket(alerts);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Live alerts <span className="ml-2 text-xs font-normal text-muted-foreground">showing {alerts.length}</span></span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              <input type="checkbox" checked={voiceOnHigh} onChange={(e) => setVoiceOnHigh(e.target.checked)} />
              voice on HIGH
            </label>
            <Badge tone={connected ? "ok" : "outline"}>{connected ? "SSE connected" : "offline"}</Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No alerts yet. Tick the simulator (POST /api/telemetry/simulate?minutes=30) to see live events.</p>
        ) : null}
        {grouped.map(({ label, items }) => (
          <div key={label} className="space-y-2">
            <div className="sticky top-0 z-10 flex items-center gap-2 bg-card/80 py-1 backdrop-blur">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
              <div className="h-px flex-1 bg-border" />
              <div className="text-xs text-muted-foreground tabular-nums">{items.length}</div>
            </div>
            {items.map((a) => (
              <div key={a.id} className={cn("flex items-start justify-between gap-3 rounded border p-3", a.severity === "HIGH" && "border-[hsl(var(--danger))]/40 bg-[hsl(var(--danger))]/5")}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={toneFor(a.severity)}>{a.severity}</Badge>
                    <span className="font-mono text-xs text-muted-foreground">{a.kind}</span>
                    <span className="text-[11px] text-muted-foreground/70">· {a.subjectType.toLowerCase()}</span>
                  </div>
                  <div className="mt-1 text-sm">{a.message}</div>
                </div>
                <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">
                  {formatWhen(a.firedAt)}
                </span>
              </div>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function groupByBucket(alerts: AlertItem[]): { label: string; items: AlertItem[] }[] {
  const now = Date.now();
  const buckets: Record<string, AlertItem[]> = {
    "Last hour": [],
    "Last 8 hours": [],
    "Last 24 hours": [],
    "Older": [],
  };
  for (const a of alerts) {
    const mins = (now - new Date(a.firedAt).getTime()) / 60_000;
    if (mins < 60) buckets["Last hour"].push(a);
    else if (mins < 8 * 60) buckets["Last 8 hours"].push(a);
    else if (mins < 24 * 60) buckets["Last 24 hours"].push(a);
    else buckets["Older"].push(a);
  }
  return Object.entries(buckets)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

function formatWhen(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h ago`;
  const d = new Date(iso);
  return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
