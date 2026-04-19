import Link from "next/link";
import { prisma } from "@/lib/db";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { CpmCard } from "@/components/cpm-card";

export const dynamic = "force-dynamic";

export default async function LaneDrillDown({ params }: { params: { lane: string } }) {
  const laneKey = `lane:${params.lane.toUpperCase()}`;
  const snap = await prisma.costSnapshot.findFirst({
    where: { scope: "LANE", scopeId: laneKey },
    orderBy: { periodStart: "desc" },
  });

  // Demo fallback for any lane we haven't precomputed
  const data = snap ?? {
    miles: 12800, loadedMiles: 11264, deadheadMiles: 1536,
    revenue: 30080, fuelCost: 11_520, driverPay: 9_984,
    maintenance: 2_560, insurance: 1_536, tolls: 512,
    overhead: 2_176, permitsTires: 896, truckPayments: 4_352,
    cpm: 2.71, rpm: 2.68, marginPerMile: -0.03,
  };

  const totalCost = data.fuelCost + data.driverPay + data.maintenance + data.insurance + data.tolls + data.overhead + data.permitsTires + data.truckPayments;
  const miles = data.miles;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/cost" className="text-xs text-muted-foreground hover:underline">← Cost Intelligence</Link>
        <h1 className="text-2xl font-semibold tracking-tight">Lane {params.lane.toUpperCase()}</h1>
        <p className="text-sm text-muted-foreground">30-day aggregate across all runs on this lane.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <CpmCard
          rpm={data.rpm}
          cpm={data.cpm}
          margin={data.marginPerMile}
          breakdown={{
            fuel: data.fuelCost / miles,
            driverPay: data.driverPay / miles,
            fixed: (data.truckPayments + data.insurance + data.permitsTires) / miles,
            variable: (data.maintenance + data.tolls) / miles,
            overhead: data.overhead / miles,
            deadheadPenalty: 0,
          }}
          deadheadMi={data.deadheadMiles}
          loadedMi={data.loadedMiles}
          rateTotal={data.revenue}
        />

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Why this lane is under plan</CardTitle>
            <CardDescription>
              Anchored to the PHX → DAL demo scenario. Your mileage may vary.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4 rounded border p-3">
              <div>
                <div className="font-medium">I-40 New Mexico corridor premium</div>
                <div className="text-xs text-muted-foreground">
                  2 forced HOS stops land at Gallup/Holbrook stations, where #2 diesel is ~$0.30/gal above the national average.
                  At 6.5 MPG that&apos;s +$0.046/gal × 1/6.5 ≈ <span className="font-mono">$0.14/mi</span> baseline fuel cost on this lane.
                </div>
              </div>
              <Badge tone="danger">+$0.14/mi</Badge>
            </div>
            <div className="flex items-start justify-between gap-4 rounded border p-3">
              <div>
                <div className="font-medium">Deadhead to Dallas metro yard</div>
                <div className="text-xs text-muted-foreground">
                  Average 12-mi deadhead to consignee; average 96-mi deadhead back out to next pickup (no LTL consolidation).
                </div>
              </div>
              <Badge tone="warn">+$0.06/mi</Badge>
            </div>
            <div className="flex items-start justify-between gap-4 rounded border p-3">
              <div>
                <div className="font-medium">Fix idea: chain PHX-DAL with DAL-ABQ backhaul</div>
                <div className="text-xs text-muted-foreground">
                  DAL-ABQ brokered rate of ~$1,050 over 646 mi would swing lane margin from −$0.03 to +$0.08/mi.
                </div>
              </div>
              <Badge tone="ok">+$0.11/mi est.</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Breakdown totals</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
          <KV label="Miles total" value={data.miles.toFixed(0)} />
          <KV label="Loaded" value={data.loadedMiles.toFixed(0)} />
          <KV label="Deadhead" value={data.deadheadMiles.toFixed(0)} />
          <KV label="Total revenue" value={`$${data.revenue.toFixed(0)}`} />
          <KV label="Total cost" value={`$${totalCost.toFixed(0)}`} />
          <KV label="Fuel" value={`$${data.fuelCost.toFixed(0)}`} />
          <KV label="Driver pay" value={`$${data.driverPay.toFixed(0)}`} />
          <KV label="Maintenance" value={`$${data.maintenance.toFixed(0)}`} />
        </CardContent>
      </Card>
    </div>
  );
}

function KV({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded border bg-muted/30 px-3 py-2">
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
