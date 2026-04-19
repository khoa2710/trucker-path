import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { assembleEldFile } from "@/lib/eld/export";
import type { ELDEventRecord } from "@/lib/eld/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { driverId: string } }) {
  const driver = await prisma.driver.findUnique({
    where: { id: params.driverId },
    include: { fleet: true },
  });
  if (!driver) return new Response("driver not found", { status: 404 });

  const telemetry = await prisma.telemetryEvent.findMany({
    where: { driverId: driver.id },
    orderBy: { capturedAt: "asc" },
  });

  const trucks = await prisma.truck.findMany({ where: { fleetId: driver.fleetId } });
  const events: ELDEventRecord[] = telemetry.map((t) => ({
    eventSequenceId: t.eventSequenceId,
    eventRecordStatus: t.eventRecordStatus,
    eventRecordOrigin: t.eventRecordOrigin,
    eventType: t.eventType,
    eventCode: t.eventCode,
    eventDate: t.eventDate,
    eventTime: t.eventTime,
    accumulatedVehicleMiles: t.accumulatedMiles,
    elapsedEngineHours: t.elapsedEngineHours,
    eventLatitude: t.lat ?? (t.latSentinel as any) ?? "X",
    eventLongitude: t.lon ?? "X",
    distanceSinceLastValidCoords: (t.distanceSinceLastFix || 0) as 0 | 1 | 2 | 3 | 4 | 5 | 6,
    correspondingCmvOrderNumber: 1,
    userOrderNumber: 1,
    malfunctionIndicatorStatus: t.malfunctionFlag ? 1 : 0,
    dataDiagnosticEventIndicatorStatus: t.diagnosticFlag ? 1 : 0,
    eventDataCheckValue: t.eventDataCheck,
    lineDataCheckValue: t.lineDataCheck,
    malfDiagCode: (t.malfDiagCode as any) ?? null,
  }));

  const csv = assembleEldFile({
    header: {
      eldRegistrationId: "DCPLT",
      eldIdentifier: "DC100",
      eldMakeId: "DCFT",
      carrierName: driver.fleet.name,
      carrierUsdotNumber: driver.fleet.usdot,
      multidayBasisUsed: (driver.cycleType as 7 | 8) ?? 8,
      timeZoneOffsetFromUtc: 7,
      dstInUse: 0,
      fileGenerationDate: formatMMDDYY(new Date()),
      fileGenerationTime: formatHHMMSS(new Date()),
    },
    users: [{
      userId: 1,
      firstName: driver.firstName,
      lastName: driver.lastName,
      username: driver.eldUsername,
      licenseNumber: driver.licenseNumber,
      licenseState: driver.licenseState,
      cycleHome: driver.cycleType,
      isDriver: true,
    }],
    cmvs: trucks.map((t, i) => ({ cmvOrderNumber: i + 1, powerUnitNo: t.powerUnitNo, vin: t.vin })),
    events,
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=us-ascii",
      "Content-Disposition": `attachment; filename="${driver.eldUsername}_${formatMMDDYY(new Date())}.csv"`,
    },
  });
}

function pad2(n: number) { return n.toString().padStart(2, "0"); }
function formatMMDDYY(d: Date) { return `${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${(d.getFullYear() % 100).toString().padStart(2, "0")}`; }
function formatHHMMSS(d: Date) { return `${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`; }
