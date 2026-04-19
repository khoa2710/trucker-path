import { prisma } from "@/lib/db";
import { DriverCard } from "@/components/driver-card";
import { SpeakButton } from "@/components/speak-button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import Link from "next/link";

export const dynamic = "force-dynamic";

function bucketFor(
  hos: {
    currentStatus: string;
    drivingSinceReset: number;
    onDutyWindowElapsed: number;
    drivingSinceLastBreak: number;
    cycleHours: number;
  },
  cycleLimit: number,
  mobileStatus: string,
): "READY" | "WARNING" | "RESTART" | "IN_TRANSIT" {
  // Mobile status (driver-set on the phone app) is the source of truth for
  // "can I assign this person right now?" It overrides HOS-derived buckets
  // — a driver on sleeper berth who tapped "In transit" is still in transit.
  if (mobileStatus === "IN_TRANSIT") return "IN_TRANSIT";
  if (mobileStatus === "OFF_DUTY") return "RESTART";
  if (mobileStatus === "ON_BREAK") return "WARNING";
  if (hos.currentStatus === "DRIVING") return "IN_TRANSIT";
  if (hos.cycleHours >= cycleLimit - 2) return "RESTART";
  if (hos.drivingSinceLastBreak >= 7.5 && hos.drivingSinceLastBreak < 8.1) return "WARNING";
  if (hos.drivingSinceReset >= 9) return "WARNING";
  if (hos.onDutyWindowElapsed >= 11) return "WARNING";
  return "READY";
}

export default async function ReadyNowBoard() {
  const drivers = await prisma.driver.findMany({
    include: {
      hosSnapshots: { orderBy: { capturedAt: "desc" }, take: 1 },
    },
  });
  const trucks = await prisma.truck.findMany();
  const truckByIdx = trucks;

  const decorated = drivers.map((d, idx) => {
    const hos = d.hosSnapshots[0];
    const t = truckByIdx[idx % truckByIdx.length];
    const bucket = hos
      ? bucketFor(hos, d.cycleLimit, d.mobileStatus)
      : "READY" as const;
    const availableInHours =
      bucket === "READY" ? null : Math.max(0, (hos?.nextResetAvailableAt.getTime() ?? Date.now()) - Date.now()) / 3_600_000;
    return { d, hos, t, bucket, availableInHours };
  });

  const counts = {
    ready: decorated.filter((x) => x.bucket === "READY").length,
    warning: decorated.filter((x) => x.bucket === "WARNING").length,
    restart: decorated.filter((x) => x.bucket === "RESTART").length,
    transit: decorated.filter((x) => x.bucket === "IN_TRANSIT").length,
  };

  const sorted = [...decorated].sort((a, b) => {
    const order: Record<string, number> = { READY: 0, WARNING: 1, RESTART: 2, IN_TRANSIT: 3 };
    return order[a.bucket] - order[b.bucket] || (a.availableInHours ?? 0) - (b.availableInHours ?? 0);
  });

  const openLoads = await prisma.load.count({ where: { status: "OPEN" } });

  const topLoad = await prisma.load.findFirst({
    where: { status: "OPEN" },
    orderBy: { pickupAt: "asc" },
  });

  const briefText = await buildBriefText(counts.ready, openLoads, topLoad);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Ready-Now Board</h1>
          <p className="text-sm text-muted-foreground">
            Who&apos;s legally available to roll, right now.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SpeakButton text={briefText} mode="briefing" label="🔊 Brief me" />
          <Link href="/loads" className="text-sm text-primary hover:underline">See {openLoads} open loads →</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Ready" value={counts.ready} tone="ok" />
        <Stat label="Needs break / near limit" value={counts.warning} tone="warn" />
        <Stat label="On 34-hr restart" value={counts.restart} tone="outline" />
        <Stat label="In transit" value={counts.transit} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {sorted.map(({ d, hos, t, bucket, availableInHours }) => (
          <DriverCard
            key={d.id}
            firstName={d.firstName}
            lastName={d.lastName}
            homeCity={d.homeCity}
            homeState={d.homeState}
            equipment={t?.equipment ?? "VAN"}
            powerUnitNo={t?.powerUnitNo ?? "?"}
            currentStatus={hos?.currentStatus ?? "OFF_DUTY"}
            drivingSinceReset={hos?.drivingSinceReset ?? 0}
            onDutyWindowElapsed={hos?.onDutyWindowElapsed ?? 0}
            drivingSinceLastBreak={hos?.drivingSinceLastBreak ?? 0}
            cycleHours={hos?.cycleHours ?? 0}
            cycleLimit={d.cycleLimit}
            availableInHours={availableInHours}
            readyBucket={bucket}
            hazmatCert={d.hazmatCert}
            mobileStatus={d.mobileStatus as "READY" | "ON_BREAK" | "OFF_DUTY" | "IN_TRANSIT"}
            mobileStatusMinutesAgo={Math.max(0, Math.round((Date.now() - d.mobileStatusUpdatedAt.getTime()) / 60_000))}
          />
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Brief script</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p className="italic">“{briefText}”</p>
          <p className="mt-2 text-xs">
            The Brief-me button streams this through ElevenLabs Flash v2.5 in Adam&apos;s voice.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone = "default" }: { label: string; value: number; tone?: "ok" | "warn" | "outline" | "default" }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="text-3xl font-semibold tabular-nums">{value}</div>
        </div>
        <Badge tone={tone === "default" ? "outline" : tone}>now</Badge>
      </CardContent>
    </Card>
  );
}

async function buildBriefText(ready: number, openLoads: number, topLoad: Awaited<ReturnType<typeof prisma.load.findFirst>>) {
  const drivers = await prisma.driver.findMany({ include: { hosSnapshots: { orderBy: { capturedAt: "desc" }, take: 1 } } });
  const needsBreak = drivers.find((d) => {
    const h = d.hosSnapshots[0];
    return h && h.drivingSinceLastBreak >= 7.5 && h.drivingSinceLastBreak < 8.1;
  });
  const warn = needsBreak ? `${needsBreak.firstName} ${needsBreak.lastName} needs a 30-minute break within the hour.` : "";
  const topText = topLoad
    ? `The top priority load is ${topLoad.refNumber}: ${topLoad.originCity} to ${topLoad.destCity}, ${topLoad.loadedMiles.toFixed(0)} miles, at $${topLoad.rateTotal.toFixed(0)}.`
    : "No open loads right now.";
  return [
    `Good morning. You have ${ready} driver${ready === 1 ? "" : "s"} ready now and ${openLoads} open load${openLoads === 1 ? "" : "s"}.`,
    warn,
    topText,
  ].filter(Boolean).join(" ");
}
