import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Scope = "fleet" | "driver" | "lane" | "route";

export async function GET(req: NextRequest, { params }: { params: { scope: string } }) {
  const scope = params.scope.toLowerCase() as Scope;
  const url = new URL(req.url);
  const scopeId = url.searchParams.get("id") ?? null;

  const where: any = { scope: scope.toUpperCase() };
  if (scopeId) where.scopeId = scopeId;

  const rows = await prisma.costSnapshot.findMany({
    where,
    orderBy: { periodStart: "asc" },
  });

  // Compute top-line rollup
  const miles = rows.reduce((a, r) => a + r.miles, 0);
  const loadedMiles = rows.reduce((a, r) => a + r.loadedMiles, 0);
  const deadhead = rows.reduce((a, r) => a + r.deadheadMiles, 0);
  const revenue = rows.reduce((a, r) => a + r.revenue, 0);
  const fuel = rows.reduce((a, r) => a + r.fuelCost, 0);
  const pay = rows.reduce((a, r) => a + r.driverPay, 0);
  const maint = rows.reduce((a, r) => a + r.maintenance, 0);
  const insur = rows.reduce((a, r) => a + r.insurance, 0);
  const tolls = rows.reduce((a, r) => a + r.tolls, 0);
  const overhead = rows.reduce((a, r) => a + r.overhead, 0);
  const permits = rows.reduce((a, r) => a + r.permitsTires, 0);
  const truckPayments = rows.reduce((a, r) => a + r.truckPayments, 0);
  const totalCost = fuel + pay + maint + insur + tolls + overhead + permits + truckPayments;

  return NextResponse.json({
    scope,
    scopeId,
    rows,
    rollup: {
      miles,
      loadedMiles,
      deadheadMiles: deadhead,
      deadheadPct: miles > 0 ? deadhead / miles : 0,
      revenue,
      totalCost,
      cpm: miles > 0 ? totalCost / miles : 0,
      rpm: loadedMiles > 0 ? revenue / loadedMiles : 0,
      marginPerMile: miles > 0 ? (revenue - totalCost) / miles : 0,
      components: { fuel, driverPay: pay, maintenance: maint, insurance: insur, tolls, overhead, permitsTires: permits, truckPayments },
    },
  });
}
