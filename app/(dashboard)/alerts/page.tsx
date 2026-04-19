import { prisma } from "@/lib/db";
import { AlertFeed, type AlertItem } from "@/components/alert-feed";
import { Badge, Button, Card, CardContent } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const recent = await prisma.alert.findMany({
    orderBy: { firedAt: "desc" },
    take: 200,
  });
  const initial: AlertItem[] = recent.map((a) => ({
    id: a.id,
    kind: a.kind,
    severity: a.severity as AlertItem["severity"],
    subjectType: a.subjectType,
    subjectId: a.subjectId,
    message: a.message,
    firedAt: a.firedAt.toISOString(),
  }));

  const counts = {
    high: initial.filter((a) => a.severity === "HIGH").length,
    medium: initial.filter((a) => a.severity === "MEDIUM").length,
    low: initial.filter((a) => a.severity === "LOW").length,
    last24h: initial.filter((a) => Date.now() - new Date(a.firedAt).getTime() < 24 * 3_600_000).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Alerts</h1>
          <p className="text-sm text-muted-foreground">
            Live SSE feed — HOS breaks, ELD malfunctions, detention, idle, speeding, hard-brake, fuel anomalies, ETA slips.
          </p>
        </div>
        <SimulatorButton />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="HIGH severity" value={counts.high} tone="danger" />
        <Stat label="MEDIUM severity" value={counts.medium} tone="warn" />
        <Stat label="LOW severity" value={counts.low} tone="outline" />
        <Stat label="Fired in last 24 h" value={counts.last24h} tone="ok" />
      </div>

      <AlertFeed initial={initial} />
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: "ok" | "warn" | "danger" | "outline" }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="text-3xl font-semibold tabular-nums">{value}</div>
        </div>
        <Badge tone={tone}>{tone === "danger" ? "act now" : tone === "warn" ? "watch" : tone === "ok" ? "total" : "info"}</Badge>
      </CardContent>
    </Card>
  );
}

function SimulatorButton() {
  async function tick() {
    "use server";
    await fetch(`${process.env.NEXT_PUBLIC_BASE_URL ?? ""}/api/telemetry/simulate?minutes=30`, { method: "POST" }).catch(() => {});
  }
  return (
    <form action={tick}>
      <Button type="submit" variant="outline">Advance simulator +30 min</Button>
    </form>
  );
}
