import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { rankCandidatesForLoad } from "@/lib/dispatch/engine";
import { cpmFromProfile } from "@/lib/cost/cpm";
import { CpmCard } from "@/components/cpm-card";
import { CandidateList } from "@/components/candidate-list";
import { FleetMap } from "@/components/fleet-map";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

// Shared with engine.ts; kept private to avoid circular imports.
const PROFILE = {
  mpg: 6.5, driverPay: 0.65, benefits: 0.18, truckPmt: 0.32, maint: 0.19,
  ins: 0.11, permits: 0.07, overhead: 0.17, deadheadRatio: 0.15,
};
const FUEL_PRICE = 5.61;

function corridorIdxFor(originState: string, destState: string): number {
  if ((originState === "AZ" && destState === "TX") || (originState === "AZ" && destState === "OK")) return 1.06;
  if (destState === "CA") return 1.03;
  return 1.0;
}

export default async function LoadDetailPage({ params }: { params: { id: string } }) {
  const load = await prisma.load.findUnique({
    where: { id: params.id },
    include: { routeSegments: true, assignment: { include: { driver: true, truck: true } } },
  });
  if (!load) notFound();

  const t0 = performance.now();
  const ranked = await rankCandidatesForLoad(load.id);
  const tookMs = Math.round((performance.now() - t0) * 10) / 10;

  // Build an illustrative CPM card using the top candidate's deadhead
  const top = ranked.candidates[0];
  const deadhead = top?.deadheadMi ?? 0;
  const corridorIdx = corridorIdxFor(load.originState, load.destState);
  const exemplar = cpmFromProfile(
    {
      mpg: PROFILE.mpg,
      driverPayPerMi: PROFILE.driverPay,
      driverBenefitsPerMi: PROFILE.benefits,
      truckPaymentPerMi: PROFILE.truckPmt,
      maintenancePerMi: PROFILE.maint,
      insurancePerMi: PROFILE.ins,
      permitsTiresPerMi: PROFILE.permits,
      overheadPerMi: PROFILE.overhead,
      deadheadRatio: load.loadedMiles > 0 ? deadhead / (load.loadedMiles + deadhead) : PROFILE.deadheadRatio,
    },
    { fuelPricePerGal: FUEL_PRICE, tollsPerMi: 0.04, corridorCostIdx: corridorIdx },
  );
  const rpm = load.loadedMiles + deadhead > 0 ? load.rateTotal / (load.loadedMiles + deadhead) : 0;
  const margin = rpm - exemplar.cpm;
  const totalMi = load.loadedMiles + deadhead;
  const netContribution = load.rateTotal - exemplar.variableCpm * totalMi;
  const demoSources = {
    fuel: { system: "WEX fuel card", ref: "fleet-wex-#4421", ingestedAt: "real-time" },
    driverPay: { system: "ADP payroll", ref: "$0.78/mi × ELD miles", ingestedAt: "nightly" },
    tolls: { system: "PrePass", ref: "ELD tie-out", ingestedAt: "nightly" },
    maintenance: { system: "FleetIQ", ref: "work-order allocation", ingestedAt: "weekly" },
    revenue: { system: "Rate Con", ref: "broker PDF OCR", ingestedAt: "on booking" },
    miles: { system: "ELD odometer", ref: "trip delta", ingestedAt: "real-time" },
  };

  const trucks = await prisma.truck.findMany();
  const drivers = await prisma.driver.findMany({ include: { hosSnapshots: { orderBy: { capturedAt: "desc" }, take: 1 } } });
  const mapDrivers = drivers.map((d, idx) => {
    const t = trucks[idx % trucks.length];
    const hos = d.hosSnapshots[0];
    const tone: "ok" | "warn" | "danger" | "neutral" =
      !hos ? "neutral" :
        hos.currentStatus === "DRIVING" ? "neutral" :
        hos.cycleHours >= d.cycleLimit - 2 ? "danger" :
        hos.drivingSinceLastBreak >= 7.5 ? "warn" :
        "ok";
    return {
      id: d.id,
      name: `${d.firstName} ${d.lastName}`,
      lat: t?.currentLat ?? d.homeLat,
      lon: t?.currentLon ?? d.homeLon,
      tone,
      powerUnitNo: t?.powerUnitNo ?? "",
    };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/loads" className="text-xs text-muted-foreground hover:underline">
            ← Loads
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            {load.refNumber} · {load.originCity}, {load.originState} → {load.destCity}, {load.destState}
          </h1>
          <div className="mt-1 flex flex-wrap gap-2 text-sm text-muted-foreground">
            <Badge tone="outline">{load.equipment}</Badge>
            {load.hazmat ? <Badge tone="warn">HAZMAT</Badge> : null}
            <Badge tone={load.status === "OPEN" ? "warn" : load.status === "DELIVERED" ? "ok" : "default"}>{load.status}</Badge>
            <span>Pickup {load.pickupAt.toLocaleString()}</span>
            <span>· Deliver by {load.deliverBy.toLocaleString()}</span>
          </div>
        </div>
        <div className="text-right text-sm text-muted-foreground">
          <div>Shipper: <span className="text-foreground">{load.shipper}</span></div>
          <div>Consignee: <span className="text-foreground">{load.consignee}</span></div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Route</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <FleetMap
                className="h-[380px] w-full rounded-b-md"
                center={{ lat: (load.originLat + load.destLat) / 2, lon: (load.originLon + load.destLon) / 2 }}
                zoom={4.5}
                drivers={mapDrivers}
                loadPins={[
                  { kind: "origin", lat: load.originLat, lon: load.originLon, label: `${load.originCity}, ${load.originState}` },
                  { kind: "dest", lat: load.destLat, lon: load.destLon, label: `${load.destCity}, ${load.destState}` },
                ]}
                polyline={[
                  { lat: load.originLat, lon: load.originLon },
                  { lat: load.destLat, lon: load.destLon },
                ]}
              />
            </CardContent>
          </Card>

          <CandidateList loadId={load.id} candidates={ranked.candidates} excluded={ranked.excluded} durationMs={tookMs} />
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Load summary</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 text-sm">
              <KV label="Rate" value={`$${load.rateTotal.toFixed(0)}`} />
              <KV label="Miles (loaded)" value={load.loadedMiles.toFixed(0)} />
              <KV label="RPM (customer)" value={`$${load.rpmAllIn.toFixed(2)}`} />
              <KV label="Weight" value={`${load.weightLbs.toLocaleString()} lbs`} />
              <KV label="Length" value={`${load.lengthFt} ft`} />
              <KV label="Stops" value={String(load.stops)} />
              <KV label="Best deadhead" value={`${deadhead.toFixed(0)} mi`} />
              <KV label="Corridor idx" value={corridorIdx.toFixed(2)} />
            </CardContent>
          </Card>

          <CpmCard
            rpm={rpm}
            cpm={exemplar.cpm}
            margin={margin}
            breakdown={exemplar.breakdown}
            deadheadMi={deadhead}
            loadedMi={load.loadedMiles}
            rateTotal={load.rateTotal}
            variableCpm={exemplar.variableCpm}
            netContributionUsd={netContribution}
            sources={demoSources}
          />
        </div>
      </div>
    </div>
  );
}

function KV({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded border bg-muted/30 px-2 py-1.5">
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
