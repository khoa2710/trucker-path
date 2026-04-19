// Forward-ticks the in-transit world: advances HOS clocks, emits intermediate
// ELD events, and fires alerts on threshold crossings. Used by
// POST /api/telemetry/simulate?minutes=30.

import { prisma } from "../db";
import { generateDriverTelemetry } from "../eld/generate";
import { haversineMi } from "../geo";
import type { AlertKind, AlertSeverity } from "../types";

export interface TickResult {
  minutesAdvanced: number;
  eventsEmitted: number;
  alertsFired: Array<{ id: string; kind: AlertKind; severity: AlertSeverity; message: string }>;
}

export async function tickSimulator(minutes = 30): Promise<TickResult> {
  const now = new Date();
  const alerts: TickResult["alertsFired"] = [];
  let events = 0;

  const inTransit = await prisma.assignment.findMany({
    where: { status: { in: ["ASSIGNED", "ACCEPTED", "IN_TRANSIT"] } },
    include: { load: true, driver: true, truck: true },
  });

  for (const a of inTransit) {
    // Advance HOS clock
    const last = await prisma.hosSnapshot.findFirst({
      where: { driverId: a.driverId },
      orderBy: { capturedAt: "desc" },
    });
    if (last) {
      const advance = minutes / 60;
      const drivingAdvance = last.currentStatus === "DRIVING" ? advance : 0;
      const onDutyAdvance = ["DRIVING", "ON_DUTY"].includes(last.currentStatus) ? advance : 0;
      await prisma.hosSnapshot.create({
        data: {
          driverId: a.driverId,
          capturedAt: now,
          drivingSinceReset: Math.min(11, last.drivingSinceReset + drivingAdvance),
          onDutyWindowElapsed: Math.min(14, last.onDutyWindowElapsed + onDutyAdvance),
          drivingSinceLastBreak: Math.min(8, last.drivingSinceLastBreak + drivingAdvance),
          cycleHours: Math.min(70, last.cycleHours + onDutyAdvance),
          currentStatus: last.currentStatus,
          nextResetAvailableAt: last.nextResetAvailableAt,
        },
      });

      // HOS warning alerts
      if (last.drivingSinceLastBreak + drivingAdvance > 7.5 && last.drivingSinceLastBreak + drivingAdvance <= 8) {
        const alert = await prisma.alert.create({
          data: {
            kind: "HOS_WARNING",
            severity: "MEDIUM",
            subjectType: "DRIVER",
            subjectId: a.driverId,
            message: `${a.driver.firstName} ${a.driver.lastName} will need a 30-min break within the hour.`,
            payload: JSON.stringify({ driverId: a.driverId }),
          },
        });
        alerts.push({ id: alert.id, kind: "HOS_WARNING", severity: "MEDIUM", message: alert.message });
      }
    }

    // Emit a lightweight intermediate ELD event at the truck's current position
    if (a.truck.currentLat && a.truck.currentLon) {
      const gen = generateDriverTelemetry({
        driverId: a.driverId,
        truckId: a.truckId,
        cmvOrderNumber: 1,
        userOrderNumber: 1,
        startUtc: now,
        durationHours: Math.max(minutes / 60, 0.25),
        homeBase: { lat: a.truck.currentLat, lon: a.truck.currentLon },
        route: [
          { lat: a.truck.currentLat, lon: a.truck.currentLon },
          { lat: a.load.destLat, lon: a.load.destLon },
        ],
      });
      for (const r of gen.records.slice(0, 3)) {
        await prisma.telemetryEvent.create({
          data: {
            driverId: a.driverId,
            truckId: a.truckId,
            eventSequenceId: r.eventSequenceId,
            eventRecordStatus: r.eventRecordStatus,
            eventRecordOrigin: r.eventRecordOrigin,
            eventType: r.eventType,
            eventCode: r.eventCode,
            eventDate: r.eventDate,
            eventTime: r.eventTime,
            capturedAt: r.capturedAt,
            accumulatedMiles: r.accumulatedVehicleMiles,
            elapsedEngineHours: r.elapsedEngineHours,
            lat: typeof r.eventLatitude === "number" ? r.eventLatitude : null,
            lon: typeof r.eventLongitude === "number" ? r.eventLongitude : null,
            latSentinel: typeof r.eventLatitude === "string" ? r.eventLatitude : null,
            distanceSinceLastFix: r.distanceSinceLastValidCoords,
            malfDiagCode: r.malfDiagCode ?? null,
            malfunctionFlag: r.malfunctionIndicatorStatus === 1,
            diagnosticFlag: r.dataDiagnosticEventIndicatorStatus === 1,
            eventDataCheck: r.eventDataCheckValue,
            lineDataCheck: r.lineDataCheckValue,
          },
        });
        events += 1;
      }
    }

    // Detention heuristic: truck still within 3 miles of origin > 90 min after pickup
    if (!a.pickedUpAt) {
      const minsSincePickup = (now.getTime() - a.load.pickupAt.getTime()) / 60000;
      const dist = a.truck.currentLat && a.truck.currentLon
        ? haversineMi({ lat: a.truck.currentLat, lon: a.truck.currentLon }, { lat: a.load.originLat, lon: a.load.originLon })
        : null;
      if (minsSincePickup > 90 && dist !== null && dist < 3) {
        const alert = await prisma.alert.create({
          data: {
            kind: "DETENTION",
            severity: "HIGH",
            subjectType: "LOAD",
            subjectId: a.loadId,
            message: `Detention suspected: ${a.truck.powerUnitNo} idle at ${a.load.shipper} for ${Math.round(minsSincePickup)} min.`,
            payload: JSON.stringify({ loadId: a.loadId, minutes: Math.round(minsSincePickup) }),
          },
        });
        alerts.push({ id: alert.id, kind: "DETENTION", severity: "HIGH", message: alert.message });
      }
    }
  }

  return { minutesAdvanced: minutes, eventsEmitted: events, alertsFired: alerts };
}
