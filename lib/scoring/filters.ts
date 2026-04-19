// Hard filters — binary pass/fail gates before a driver is scored for a load.
// If any filter returns false, the driver is excluded (with a human-readable reason).
//
// The filter set mirrors what a dispatcher would actually check on the phone:
//   1. Size match       — equipment type + truck GVW + truck length + hazmat
//   2. Mobile-available — driver has tapped "Ready" on the mobile app
//   3. HOS ≥ ETA + 30m  — driver has enough clock to reach pickup, haul the
//                         load, AND keep a 30-minute buffer on top

import type { Equipment, LatLng, MobileStatus } from "../types";
import { canCompleteRun, type HosState } from "../hos/clock";
import { driveMinutes, truckMilesBetween } from "../geo";

export const HOS_BUFFER_MINUTES = 30;

export interface FilterInputs {
  loadEquipment: Equipment;
  loadWeightLbs: number;
  loadLengthFt: number;
  loadHazmat: boolean;
  pickupAt: Date;
  deliverBy: Date;
  loadedMiles: number;
  origin: LatLng;
  driver: {
    active: boolean;
    hazmatCert: boolean;
    mobileStatus: MobileStatus;
    mobileStatusUpdatedAt: Date;
    hos: HosState;
  };
  truck: {
    equipment: Equipment;
    maxWeightLbs: number;
    lengthFt: number;
    hazmatCapable: boolean;
    currentLocation: LatLng;
  };
  now: Date;
}

export interface FilterResult {
  pass: boolean;
  reasons: string[];
  deadheadMi: number;
  etaToPickupMin: number;
  neededDriveHours: number; // includes the 30-min buffer
}

function minutesAgo(then: Date, now: Date): number {
  return Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000));
}

export function applyHardFilters(i: FilterInputs): FilterResult {
  const reasons: string[] = [];

  if (!i.driver.active) reasons.push("Driver inactive");
  if (i.truck.equipment !== i.loadEquipment) reasons.push(`Equipment mismatch: truck=${i.truck.equipment} load=${i.loadEquipment}`);
  if (i.truck.maxWeightLbs < i.loadWeightLbs) reasons.push(`Truck GVW < ${i.loadWeightLbs.toLocaleString()} lbs`);
  if (i.truck.lengthFt < i.loadLengthFt) reasons.push(`Truck length < ${i.loadLengthFt} ft`);
  if (i.loadHazmat && !i.driver.hazmatCert) reasons.push("Hazmat endorsement required");
  if (i.loadHazmat && !i.truck.hazmatCapable) reasons.push("Truck not hazmat-capable");

  if (i.driver.mobileStatus !== "READY") {
    const mins = minutesAgo(i.driver.mobileStatusUpdatedAt, i.now);
    const label = i.driver.mobileStatus.toLowerCase().replace("_", " ");
    reasons.push(`Mobile status set to ${label} ${mins} min ago`);
  }

  const deadheadMi = truckMilesBetween(i.truck.currentLocation, i.origin);
  const etaToPickupMin = driveMinutes(deadheadMi);
  const totalMi = deadheadMi + i.loadedMiles;
  const rawNeededHours = totalMi / 55; // matches driveMinutes' 55 mph assumption
  const neededDriveHours = rawNeededHours + HOS_BUFFER_MINUTES / 60;

  const hos = canCompleteRun({
    state: i.driver.hos,
    neededDriveHours,
    byUtc: i.deliverBy,
    nowUtc: i.now,
  });
  if (!hos.feasible) reasons.push(`HOS < ETA + ${HOS_BUFFER_MINUTES}-min buffer — ${hos.bottleneck} bottleneck`);

  return { pass: reasons.length === 0, reasons, deadheadMi, etaToPickupMin, neededDriveHours };
}
