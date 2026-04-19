import { prisma } from "@/lib/db";
import { DriverCard } from "@/components/driver-card";
import { FleetMap } from "@/components/fleet-map";
import { TRUCK_STOPS } from "@/lib/navpro/fixtures";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function FleetPage() {
  const drivers = await prisma.driver.findMany({
    include: { hosSnapshots: { orderBy: { capturedAt: "desc" }, take: 1 } },
  });
  const trucks = await prisma.truck.findMany();

  const mapDrivers = drivers.map((d, idx) => {
    const t = trucks[idx % trucks.length];
    const hos = d.hosSnapshots[0];
    const tone: "ok" | "warn" | "danger" | "neutral" =
      !hos ? "neutral" :
        hos.currentStatus === "DRIVING" ? "neutral" :
        hos.cycleHours >= d.cycleLimit - 2 ? "danger" :
        hos.drivingSinceLastBreak >= 7.5 ? "warn" :
        "ok";
    return { id: d.id, name: `${d.firstName} ${d.lastName}`, lat: t?.currentLat ?? d.homeLat, lon: t?.currentLon ?? d.homeLon, tone, powerUnitNo: t?.powerUnitNo ?? "" };
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Fleet</h1>
        <p className="text-sm text-muted-foreground">All {drivers.length} drivers & {trucks.length} trucks · live positions (stubbed from home base).</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Live map</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <FleetMap
            className="h-[440px] w-full rounded-b-md"
            drivers={mapDrivers}
            truckStops={TRUCK_STOPS}
            center={{ lat: 34.5, lon: -110 }}
            zoom={4.2}
          />
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {drivers.map((d, idx) => {
          const hos = d.hosSnapshots[0];
          const t = trucks[idx % trucks.length];
          const bucket =
            hos?.currentStatus === "DRIVING" ? "IN_TRANSIT" as const :
            hos && hos.cycleHours >= d.cycleLimit - 2 ? "RESTART" as const :
            hos && hos.drivingSinceLastBreak >= 7.5 ? "WARNING" as const :
            "READY" as const;
          return (
            <div key={d.id} className="space-y-2">
              <DriverCard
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
                readyBucket={bucket}
                hazmatCert={d.hazmatCert}
              />
              <Link href={`/api/eld/export/${d.id}`} className="block text-right text-xs text-primary hover:underline">
                Download 48h ELD log (CSV) →
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
