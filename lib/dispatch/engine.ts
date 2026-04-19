// End-to-end candidate engine — filter → score → explain.
// Called from POST /api/candidates and server-rendered into the load detail page.

import { prisma } from "../db";
import { applyHardFilters } from "../scoring/filters";
import { computeFactors, computeScore, DEFAULT_WEIGHTS, rankCandidates } from "../scoring/ranker";
import { buildExplanation } from "../scoring/explain";
import { cpmFromProfile, type DriverTruckCostProfile } from "../cost/cpm";
import { computeMarginPerMile } from "../cost/margin";
import { computeNetContribution } from "../cost/net";
import type { DriverPreferences, Equipment, MobileStatus, RankedCandidate } from "../types";

const FUEL_PRICE_PER_GAL = 5.61;

// Mirrors the per-driver cost profile in prisma/seed.ts so candidate ranking
// and the dashboard agree on CPM numbers.
const COST_PROFILES: Record<string, {
  mpg: number; driverPay: number; benefits: number; truckPmt: number; maint: number; ins: number; permits: number; overhead: number; deadheadRatio: number;
}> = {
  jramos:  { mpg: 6.7, driverPay: 0.65, benefits: 0.18, truckPmt: 0.30, maint: 0.19, ins: 0.10, permits: 0.07, overhead: 0.17, deadheadRatio: 0.14 },
  mpatel:  { mpg: 6.9, driverPay: 0.60, benefits: 0.18, truckPmt: 0.32, maint: 0.17, ins: 0.10, permits: 0.07, overhead: 0.17, deadheadRatio: 0.15 },
  cdiaz:   { mpg: 7.0, driverPay: 0.60, benefits: 0.17, truckPmt: 0.33, maint: 0.18, ins: 0.09, permits: 0.06, overhead: 0.16, deadheadRatio: 0.08 },
  dokafor: { mpg: 5.9, driverPay: 0.70, benefits: 0.20, truckPmt: 0.38, maint: 0.22, ins: 0.13, permits: 0.08, overhead: 0.18, deadheadRatio: 0.17 },
  whale:   { mpg: 6.5, driverPay: 0.72, benefits: 0.20, truckPmt: 0.36, maint: 0.21, ins: 0.14, permits: 0.08, overhead: 0.18, deadheadRatio: 0.18 },
  pshah:   { mpg: 6.0, driverPay: 0.68, benefits: 0.19, truckPmt: 0.38, maint: 0.22, ins: 0.13, permits: 0.08, overhead: 0.18, deadheadRatio: 0.16 },
  mbooker: { mpg: 6.3, driverPay: 0.82, benefits: 0.14, truckPmt: 0.45, maint: 0.24, ins: 0.15, permits: 0.08, overhead: 0.18, deadheadRatio: 0.22 },
};

function profileFor(username: string): DriverTruckCostProfile {
  const p = COST_PROFILES[username] ?? COST_PROFILES.mpatel;
  return {
    mpg: p.mpg,
    driverPayPerMi: p.driverPay,
    driverBenefitsPerMi: p.benefits,
    truckPaymentPerMi: p.truckPmt,
    maintenancePerMi: p.maint,
    insurancePerMi: p.ins,
    permitsTiresPerMi: p.permits,
    overheadPerMi: p.overhead,
    deadheadRatio: p.deadheadRatio,
  };
}

function corridorIdxFor(originState: string, destState: string): number {
  // Very coarse: any east-west run through NM picks up the I-40 NM premium.
  if ((originState === "AZ" && destState === "TX") || (originState === "AZ" && destState === "OK")) return 1.06;
  if (destState === "CA") return 1.03;
  return 1.0;
}

function daysBetween(a: Date, b: Date): number {
  return Math.max(0, (b.getTime() - a.getTime()) / 86_400_000);
}

export interface RankResult {
  candidates: RankedCandidate[];
  excluded: Array<{ driverId: string; driverName: string; reasons: string[] }>;
  load: {
    id: string;
    refNumber: string;
    originCity: string;
    originState: string;
    destCity: string;
    destState: string;
    pickupAt: Date;
    deliverBy: Date;
    rateTotal: number;
    loadedMiles: number;
    equipment: Equipment;
    rpmAllIn: number;
  };
}

export async function rankCandidatesForLoad(loadId: string, nowUtc = new Date()): Promise<RankResult> {
  const load = await prisma.load.findUnique({ where: { id: loadId } });
  if (!load) throw new Error(`Load ${loadId} not found`);

  const drivers = await prisma.driver.findMany({
    where: { fleetId: load.fleetId, active: true },
    include: {
      hosSnapshots: { orderBy: { capturedAt: "desc" }, take: 1 },
    },
  });

  const trucks = await prisma.truck.findMany({ where: { fleetId: load.fleetId } });
  const truckByDriver = new Map<string, (typeof trucks)[number]>();
  drivers.forEach((d, idx) => {
    // Rivera-specific 1:1 assignment mirrors the seed ordering.
    const t = trucks[idx % trucks.length];
    truckByDriver.set(d.id, t);
  });

  const candidates: RankedCandidate[] = [];
  const excluded: RankResult["excluded"] = [];

  for (const d of drivers) {
    const truck = truckByDriver.get(d.id);
    if (!truck) continue;
    const hos = d.hosSnapshots[0];
    if (!hos) continue;

    const filterResult = applyHardFilters({
      loadEquipment: load.equipment as Equipment,
      loadWeightLbs: load.weightLbs,
      loadLengthFt: load.lengthFt,
      loadHazmat: load.hazmat,
      pickupAt: load.pickupAt,
      deliverBy: load.deliverBy,
      loadedMiles: load.loadedMiles,
      origin: { lat: load.originLat, lon: load.originLon },
      driver: {
        active: d.active,
        hazmatCert: d.hazmatCert,
        mobileStatus: d.mobileStatus as MobileStatus,
        mobileStatusUpdatedAt: d.mobileStatusUpdatedAt,
        hos: {
          drivingSinceReset: hos.drivingSinceReset,
          onDutyWindowElapsed: hos.onDutyWindowElapsed,
          drivingSinceLastBreak: hos.drivingSinceLastBreak,
          cycleHours: hos.cycleHours,
          cycleLimit: d.cycleLimit as 60 | 70,
          adverseConditions: hos.adverseConditionsActive,
        },
      },
      truck: {
        equipment: truck.equipment as Equipment,
        maxWeightLbs: truck.maxWeightLbs,
        lengthFt: truck.lengthFt,
        hazmatCapable: truck.hazmatCapable,
        currentLocation: {
          lat: truck.currentLat ?? d.homeLat,
          lon: truck.currentLon ?? d.homeLon,
        },
      },
      now: nowUtc,
    });

    if (!filterResult.pass) {
      excluded.push({
        driverId: d.id,
        driverName: `${d.firstName} ${d.lastName}`,
        reasons: filterResult.reasons,
      });
      continue;
    }

    const profile = profileFor(d.eldUsername);
    const cpmRes = cpmFromProfile(profile, {
      fuelPricePerGal: FUEL_PRICE_PER_GAL,
      tollsPerMi: 0.04,
      corridorCostIdx: corridorIdxFor(load.originState, load.destState),
    });
    const margin = computeMarginPerMile(load.rateTotal, load.loadedMiles, filterResult.deadheadMi, cpmRes.cpm);
    const net = computeNetContribution({
      rateTotal: load.rateTotal,
      loadedMiles: load.loadedMiles,
      deadheadMi: filterResult.deadheadMi,
      variableCpm: cpmRes.variableCpm,
    });

    const prefs = JSON.parse(d.preferences || "{}") as DriverPreferences;
    // If driver wants home by Friday, count how many days past Friday delivery lands.
    let daysOverPreference = 0;
    if (prefs.homeByFriday) {
      const deliverLocal = load.deliverBy;
      // Friday = 5 (Mon=1). If deliver is Sat (6) or later, count days over.
      const day = deliverLocal.getUTCDay();
      if (day === 6) daysOverPreference = 1;
      else if (day === 0) daysOverPreference = 2;
      else if (day >= 1 && day <= 4) daysOverPreference = 0;
    }
    if (prefs.maxDaysOut && prefs.maxDaysOut > 0) {
      const projectedDaysOut = daysBetween(load.pickupAt, load.deliverBy) + 0.5;
      if (projectedDaysOut > prefs.maxDaysOut) {
        daysOverPreference = Math.max(daysOverPreference, projectedDaysOut - prefs.maxDaysOut);
      }
    }

    const factors = computeFactors({
      marginPerMile: margin.margin,
      deadheadMi: filterResult.deadheadMi,
      availableDriveHours: 11 - hos.drivingSinceReset,
      neededDriveHours: filterResult.neededDriveHours,
      daysOverPreference,
      milesToOrigin: filterResult.deadheadMi,
      yearsOnFleet: d.yearsOnFleet,
    });

    const totalScore = computeScore(factors, DEFAULT_WEIGHTS);

    const explanation = buildExplanation({
      driverFirstName: d.firstName,
      factors,
      deadheadMi: filterResult.deadheadMi,
      marginPerMile: margin.margin,
      hoursOfCushion: (11 - hos.drivingSinceReset) - filterResult.neededDriveHours,
      preferenceBreach: daysOverPreference > 0,
      netContributionUsd: net.netContributionUsd,
      contributionPerMile: net.contributionPerMile,
    });

    const mobileStatusMinutesAgo = Math.round((nowUtc.getTime() - d.mobileStatusUpdatedAt.getTime()) / 60_000);
    candidates.push({
      driverId: d.id,
      truckId: truck.id,
      driverName: `${d.firstName} ${d.lastName}`,
      equipment: truck.equipment as Equipment,
      deadheadMi: Math.round(filterResult.deadheadMi * 10) / 10,
      etaToPickupMin: Math.round(filterResult.etaToPickupMin),
      hosFeasible: true,
      marginPerMile: Math.round(margin.margin * 100) / 100,
      rpm: Math.round(margin.rpm * 100) / 100,
      cpm: Math.round(margin.cpm * 100) / 100,
      variableCpm: Math.round(cpmRes.variableCpm * 100) / 100,
      netContributionUsd: Math.round(net.netContributionUsd),
      totalMiles: Math.round(net.totalMiles),
      contributionPerMile: Math.round(net.contributionPerMile * 100) / 100,
      totalScore,
      factors,
      why: explanation.why,
      warnings: explanation.warnings,
      mobileStatus: d.mobileStatus as MobileStatus,
      mobileStatusMinutesAgo,
    });
  }

  return {
    candidates: rankCandidates(candidates),
    excluded,
    load: {
      id: load.id,
      refNumber: load.refNumber,
      originCity: load.originCity,
      originState: load.originState,
      destCity: load.destCity,
      destState: load.destState,
      pickupAt: load.pickupAt,
      deliverBy: load.deliverBy,
      rateTotal: load.rateTotal,
      loadedMiles: load.loadedMiles,
      equipment: load.equipment as Equipment,
      rpmAllIn: load.rpmAllIn,
    },
  };
}
