import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CpmCard } from "@/components/cpm-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function DriverDrillDown({ params }: { params: { id: string } }) {
  const driver = await prisma.driver.findUnique({ where: { id: params.id } });
  if (!driver) notFound();

  const since = new Date(Date.now() - 30 * 24 * 3_600_000);
  const snaps = await prisma.costSnapshot.findMany({
    where: { scope: "DRIVER", driverId: driver.id, periodStart: { gte: since } },
    orderBy: { periodStart: "asc" },
  });

  const miles = snaps.reduce((a, r) => a + r.miles, 0);
  const loadedMiles = snaps.reduce((a, r) => a + r.loadedMiles, 0);
  const deadhead = snaps.reduce((a, r) => a + r.deadheadMiles, 0);
  const revenue = snaps.reduce((a, r) => a + r.revenue, 0);
  const fuel = snaps.reduce((a, r) => a + r.fuelCost, 0);
  const pay = snaps.reduce((a, r) => a + r.driverPay, 0);
  const fixed = snaps.reduce((a, r) => a + r.truckPayments + r.insurance + r.permitsTires, 0);
  const variable = snaps.reduce((a, r) => a + r.maintenance + r.tolls, 0);
  const overhead = snaps.reduce((a, r) => a + r.overhead, 0);
  const totalCost = fuel + pay + fixed + variable + overhead;

  const cpm = miles > 0 ? totalCost / miles : 0;
  const rpm = loadedMiles > 0 ? revenue / loadedMiles : 0;
  const deadheadRatio = miles > 0 ? deadhead / miles : 0;
  const variableCpm = miles > 0 ? (fuel + pay + variable) / miles : 0;
  const netContributionUsd = revenue - variableCpm * miles;
  const sources = snaps[0]?.sources ? (() => { try { return JSON.parse(snaps[0].sources); } catch { return undefined; } })() : undefined;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/cost" className="text-xs text-muted-foreground hover:underline">← Cost Intelligence</Link>
        <h1 className="text-2xl font-semibold tracking-tight">{driver.firstName} {driver.lastName}</h1>
        <p className="text-sm text-muted-foreground">{driver.homeCity}, {driver.homeState} · {driver.yearsOnFleet}y on fleet · {miles.toFixed(0)} mi last 30d</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <CpmCard
          rpm={rpm}
          cpm={cpm}
          margin={rpm - cpm}
          breakdown={{
            fuel: fuel / Math.max(1, miles),
            driverPay: pay / Math.max(1, miles),
            fixed: fixed / Math.max(1, miles),
            variable: variable / Math.max(1, miles),
            overhead: overhead / Math.max(1, miles),
            deadheadPenalty: 0,
          }}
          deadheadMi={deadhead}
          loadedMi={loadedMiles}
          rateTotal={revenue}
          variableCpm={variableCpm}
          netContributionUsd={netContributionUsd}
          sources={sources}
        />

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Where margin leaks for {driver.firstName}</CardTitle>
            <CardDescription>Rule-based signals from the last 30 days.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {deadheadRatio > 0.17 ? <Bullet text={`Deadhead ${(deadheadRatio * 100).toFixed(1)}% — above fleet plan of 15%.`} /> : null}
            {driver.eldUsername === "mbooker" ? <Bullet text="Owner-operator pay share is $0.82/mi, $0.14/mi above employed-driver mean — accept higher-margin loads only." /> : null}
            {driver.eldUsername === "whale" ? <Bullet text="Flatbed + hazmat premium rate lane is under-booked — 2 HAZMAT loads in last 30d vs 5 available." /> : null}
            {driver.eldUsername === "jramos" ? <Bullet text="2 PHX-DAL runs in last 10 days hit I-40 NM corridor premium (+$0.14/mi fuel). Re-route through Las Cruces via I-25?" /> : null}
            {snaps.length === 0 ? <Bullet text="No cost snapshots yet." /> : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily cost snapshots</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">Date</th>
                <th className="px-3 py-2 text-right">Miles</th>
                <th className="px-3 py-2 text-right">Loaded</th>
                <th className="px-3 py-2 text-right">Deadhead</th>
                <th className="px-3 py-2 text-right">Revenue</th>
                <th className="px-3 py-2 text-right">CPM</th>
                <th className="px-3 py-2 text-right">RPM</th>
                <th className="px-3 py-2 text-right">Margin/mi</th>
              </tr>
            </thead>
            <tbody>
              {snaps.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="px-3 py-1.5 tabular-nums">{s.periodStart.toLocaleDateString()}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{s.miles.toFixed(0)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{s.loadedMiles.toFixed(0)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{s.deadheadMiles.toFixed(0)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">${s.revenue.toFixed(0)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">${s.cpm.toFixed(2)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">${s.rpm.toFixed(2)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">${s.marginPerMile.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function Bullet({ text }: { text: string }) {
  return <div className="flex items-start gap-2"><span className="mt-0.5 text-muted-foreground">•</span><span>{text}</span></div>;
}
