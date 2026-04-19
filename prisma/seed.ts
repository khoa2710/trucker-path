/**
 * Dispatch Copilot seed — Rivera Freight, Phoenix AZ.
 * Scripts the three demo moments:
 *   1. 7:00 AM Ready-Now Board — 4/7 ready, Maya near 30-min break at 7:55.
 *   2. 9:00 AM Dallas load — DAL-001 OPEN, John vs Maya vs Marcus trade-off.
 *   3. Friday cost drill-down — Fleet CPM $2.57 / RPM $2.68, I-40 NM corridor leak.
 */

import { PrismaClient } from "@prisma/client";
import { cityCoords } from "../lib/navpro/fixtures";
import { generateDriverTelemetry } from "../lib/eld/generate";
import { computeCPM } from "../lib/cost/cpm";
import { computeNetContribution } from "../lib/cost/net";

/**
 * Standard provenance blob attached to every CostSnapshot. These are the
 * integrations we'd wire up in a real deployment; populating them in the seed
 * lets the UI show "Fuel card · WEX #4421" / "Payroll · ADP" / "ELD odometer"
 * on every number instead of pretending the dispatcher typed them in.
 */
const PROVENANCE_ROLLING = {
  fuel: { system: "WEX fuel card", ref: "fleet-wex-#4421", ingestedAt: "nightly" },
  driverPay: { system: "ADP payroll", ref: "rate-per-mile × ELD miles", ingestedAt: "nightly" },
  tolls: { system: "PrePass + ELD tie-out", ref: "NavPro corridor index", ingestedAt: "nightly" },
  maintenance: { system: "FleetIQ invoicing", ref: "work-order allocation", ingestedAt: "weekly" },
  revenue: { system: "Rate Confirmation OCR", ref: "broker PDFs", ingestedAt: "on delivery" },
  miles: { system: "ELD odometer", ref: "49 CFR 395 events", ingestedAt: "real-time" },
};

const PROVENANCE_PER_LOAD = {
  ...PROVENANCE_ROLLING,
  revenue: { system: "Rate Con", ref: "broker PDF at booking", ingestedAt: "on booking" },
  miles: { system: "ELD odometer", ref: "trip delta", ingestedAt: "on delivery" },
};

const db = new PrismaClient();

const NOW = new Date("2026-04-19T14:00:00Z"); // 7:00 AM MST
const FLEET_ID_HINT = "fleet-rivera";
const FUEL_PRICE_PER_GAL = 5.61;

async function reset() {
  // Sqlite: blow away all rows in dependency-safe order.
  await db.invoice.deleteMany();
  await db.routeSegment.deleteMany();
  await db.assignment.deleteMany();
  await db.alert.deleteMany();
  await db.fuelPurchase.deleteMany();
  await db.telemetryEvent.deleteMany();
  await db.hosSnapshot.deleteMany();
  await db.costSnapshot.deleteMany();
  await db.load.deleteMany();
  await db.driver.deleteMany();
  await db.truck.deleteMany();
  await db.fleet.deleteMany();
}

async function main() {
  await reset();

  const fleet = await db.fleet.create({
    data: {
      id: FLEET_ID_HINT,
      name: "Rivera Freight",
      hqCity: "Phoenix",
      hqState: "AZ",
      usdot: "1984512",
    },
  });

  // ── Drivers ───────────────────────────────────────────
  const driversSeed = [
    {
      firstName: "John", lastName: "Ramos", username: "jramos",
      homeCity: "Phoenix", homeState: "AZ", yearsOnFleet: 12,
      cycleType: 8, cycleLimit: 70,
      hazmatCert: false,
      preferences: { homeByFriday: true, maxDaysOut: 5 },
      hos: { drivingSinceReset: 7.5, onDutyWindowElapsed: 9, drivingSinceLastBreak: 2, cycleHours: 45, currentStatus: "OFF_DUTY" as const },
      licenseNumber: "D1245678", licenseState: "AZ", phone: "602-555-0112",
      mobileStatus: "READY" as const, mobileStatusMinsAgo: 18,
    },
    {
      firstName: "Maya", lastName: "Patel", username: "mpatel",
      homeCity: "Tempe", homeState: "AZ", yearsOnFleet: 5,
      cycleType: 8, cycleLimit: 70,
      hazmatCert: false,
      preferences: { homeByFriday: false, maxDaysOut: 7 },
      hos: { drivingSinceReset: 2, onDutyWindowElapsed: 2.15, drivingSinceLastBreak: 7.6, cycleHours: 12, currentStatus: "DRIVING" as const },
      licenseNumber: "D1238811", licenseState: "AZ", phone: "480-555-0118",
      mobileStatus: "READY" as const, mobileStatusMinsAgo: 6,
    },
    {
      firstName: "Carlos", lastName: "Diaz", username: "cdiaz",
      homeCity: "Tucson", homeState: "AZ", yearsOnFleet: 3,
      cycleType: 7, cycleLimit: 60,
      hazmatCert: false,
      preferences: { homeByFriday: false, maxDaysOut: 2, shortHaulRadiusMi: 150 },
      hos: { drivingSinceReset: 0, onDutyWindowElapsed: 0, drivingSinceLastBreak: 0, cycleHours: 30, currentStatus: "OFF_DUTY" as const },
      licenseNumber: "D1257002", licenseState: "AZ", phone: "520-555-0133",
      mobileStatus: "READY" as const, mobileStatusMinsAgo: 3,
    },
    {
      firstName: "Denise", lastName: "Okafor", username: "dokafor",
      homeCity: "Fresno", homeState: "CA", yearsOnFleet: 8,
      cycleType: 8, cycleLimit: 70,
      hazmatCert: false,
      preferences: { homeByFriday: false, maxDaysOut: 10, teamCapable: true },
      hos: { drivingSinceReset: 0, onDutyWindowElapsed: 0, drivingSinceLastBreak: 0, cycleHours: 35, currentStatus: "OFF_DUTY" as const },
      licenseNumber: "CA9982211", licenseState: "CA", phone: "559-555-0144",
      mobileStatus: "IN_TRANSIT" as const, mobileStatusMinsAgo: 220,
    },
    {
      firstName: "Wyatt", lastName: "Hale", username: "whale",
      homeCity: "Albuquerque", homeState: "NM", yearsOnFleet: 10,
      cycleType: 8, cycleLimit: 70,
      hazmatCert: true,
      preferences: { homeByFriday: false, maxDaysOut: 7 },
      hos: { drivingSinceReset: 0, onDutyWindowElapsed: 0, drivingSinceLastBreak: 0, cycleHours: 68, currentStatus: "OFF_DUTY" as const },
      licenseNumber: "NM445572", licenseState: "NM", phone: "505-555-0171",
      mobileStatus: "OFF_DUTY" as const, mobileStatusMinsAgo: 640,
    },
    {
      firstName: "Priya", lastName: "Shah", username: "pshah",
      homeCity: "Flagstaff", homeState: "AZ", yearsOnFleet: 6,
      cycleType: 8, cycleLimit: 70,
      hazmatCert: false,
      preferences: { homeByFriday: false, maxDaysOut: 10, teamCapable: true, sleeperSplit: "8/2" as const },
      hos: { drivingSinceReset: 4, onDutyWindowElapsed: 5, drivingSinceLastBreak: 4, cycleHours: 28, currentStatus: "DRIVING" as const },
      licenseNumber: "D1247891", licenseState: "AZ", phone: "928-555-0199",
      mobileStatus: "IN_TRANSIT" as const, mobileStatusMinsAgo: 240,
    },
    {
      firstName: "Marcus", lastName: "Booker", username: "mbooker",
      homeCity: "Gilbert", homeState: "AZ", yearsOnFleet: 15,
      cycleType: 8, cycleLimit: 70,
      hazmatCert: false,
      preferences: { homeByFriday: false, maxDaysOut: 10 },
      hos: { drivingSinceReset: 0, onDutyWindowElapsed: 0, drivingSinceLastBreak: 0, cycleHours: 25, currentStatus: "OFF_DUTY" as const },
      licenseNumber: "D1277001", licenseState: "AZ", phone: "480-555-0214",
      mobileStatus: "READY" as const, mobileStatusMinsAgo: 12,
    },
  ];

  const drivers = [] as Awaited<ReturnType<typeof db.driver.create>>[];
  for (const d of driversSeed) {
    const home = cityCoords(d.homeCity, d.homeState) ?? { lat: 33.45, lon: -112.07 };
    const rec = await db.driver.create({
      data: {
        fleetId: fleet.id,
        firstName: d.firstName,
        lastName: d.lastName,
        eldUsername: d.username,
        licenseNumber: d.licenseNumber,
        licenseState: d.licenseState,
        phone: d.phone,
        homeCity: d.homeCity,
        homeState: d.homeState,
        homeLat: home.lat,
        homeLon: home.lon,
        cycleType: d.cycleType,
        cycleLimit: d.cycleLimit,
        yearsOnFleet: d.yearsOnFleet,
        hazmatCert: d.hazmatCert,
        preferences: JSON.stringify(d.preferences),
        mobileStatus: d.mobileStatus,
        mobileStatusUpdatedAt: new Date(NOW.getTime() - d.mobileStatusMinsAgo * 60_000),
      },
    });
    drivers.push(rec);

    // HOS snapshot at NOW
    const resetOffsetHr = d.firstName === "Wyatt" ? 16 : 10; // Wyatt on 34h restart
    await db.hosSnapshot.create({
      data: {
        driverId: rec.id,
        capturedAt: NOW,
        drivingSinceReset: d.hos.drivingSinceReset,
        onDutyWindowElapsed: d.hos.onDutyWindowElapsed,
        drivingSinceLastBreak: d.hos.drivingSinceLastBreak,
        cycleHours: d.hos.cycleHours,
        currentStatus: d.hos.currentStatus,
        nextResetAvailableAt: new Date(NOW.getTime() + resetOffsetHr * 3_600_000),
      },
    });
  }

  // ── Trucks (RF-01..RF-07) ─────────────────────────────
  const trucksSeed = [
    { powerUnitNo: "RF-01", vin: "1FUJGEDV4CLBX0001", equipment: "VAN" as const, lengthFt: 53, heightIn: 162, maxWeightLbs: 80000, hazmatCapable: false, mpg: 6.7, driverIdx: 0 }, // John
    { powerUnitNo: "RF-02", vin: "1FUJGEDV4CLBX0002", equipment: "VAN" as const, lengthFt: 53, heightIn: 162, maxWeightLbs: 80000, hazmatCapable: false, mpg: 6.9, driverIdx: 1 }, // Maya
    { powerUnitNo: "RF-03", vin: "1FUJGEDV4CLBX0003", equipment: "VAN" as const, lengthFt: 48, heightIn: 162, maxWeightLbs: 80000, hazmatCapable: false, mpg: 7.0, driverIdx: 2 }, // Carlos (short haul)
    { powerUnitNo: "RF-04", vin: "1FUJGEDV4CLBX0004", equipment: "REEFER" as const, lengthFt: 53, heightIn: 162, maxWeightLbs: 80000, hazmatCapable: false, mpg: 5.9, driverIdx: 3 }, // Denise
    { powerUnitNo: "RF-05", vin: "1FUJGEDV4CLBX0005", equipment: "FLATBED" as const, lengthFt: 48, heightIn: 162, maxWeightLbs: 80000, hazmatCapable: true, mpg: 6.5, driverIdx: 4 }, // Wyatt (hazmat)
    { powerUnitNo: "RF-06", vin: "1FUJGEDV4CLBX0006", equipment: "REEFER" as const, lengthFt: 53, heightIn: 162, maxWeightLbs: 80000, hazmatCapable: false, mpg: 6.0, driverIdx: 5 }, // Priya (team w/Denise)
    { powerUnitNo: "RF-07", vin: "1FUJGEDV4CLBX0007", equipment: "VAN" as const, lengthFt: 53, heightIn: 162, maxWeightLbs: 80000, hazmatCapable: false, mpg: 6.3, driverIdx: 6 }, // Marcus (owner-op)
  ];

  const trucks = [] as Awaited<ReturnType<typeof db.truck.create>>[];
  for (const t of trucksSeed) {
    const home = { lat: drivers[t.driverIdx].homeLat, lon: drivers[t.driverIdx].homeLon };
    const rec = await db.truck.create({
      data: {
        fleetId: fleet.id,
        powerUnitNo: t.powerUnitNo,
        vin: t.vin,
        equipment: t.equipment,
        lengthFt: t.lengthFt,
        heightIn: t.heightIn,
        maxWeightLbs: t.maxWeightLbs,
        hazmatCapable: t.hazmatCapable,
        mpg: t.mpg,
        currentLat: home.lat,
        currentLon: home.lon,
        currentCity: `${drivers[t.driverIdx].homeCity}, ${drivers[t.driverIdx].homeState}`,
      },
    });
    trucks.push(rec);
  }

  // ── Loads ─────────────────────────────────────────────
  const phx = cityCoords("Phoenix", "AZ")!;
  const dal = cityCoords("Dallas", "TX")!;
  const lax = cityCoords("Los Angeles", "CA")!;
  const okc = cityCoords("Oklahoma City", "OK")!;
  const abq = cityCoords("Albuquerque", "NM")!;
  const ep = cityCoords("El Paso", "TX")!;
  const den = cityCoords("Denver", "CO")!;
  const slc = cityCoords("Salt Lake City", "UT")!;
  const fresno = cityCoords("Fresno", "CA")!;
  const sd = cityCoords("San Diego", "CA")!;

  const loadsSeed = [
    {
      refNumber: "DAL-001", shipper: "Arizona Paper Co.", consignee: "Dallas Distribution Center",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Dallas", state: "TX", ...dal },
      pickupAt: new Date("2026-04-20T13:00:00Z"), deliverBy: new Date("2026-04-22T01:00:00Z"),
      equipment: "VAN", weightLbs: 44000, lengthFt: 53,
      rateTotal: 2850, loadedMiles: 1066, stops: 2, hazmat: false,
    },
    {
      refNumber: "LAX-002", shipper: "Desert Produce Ltd.", consignee: "LA Cold Storage",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Los Angeles", state: "CA", ...lax },
      pickupAt: new Date("2026-04-20T14:00:00Z"), deliverBy: new Date("2026-04-21T03:00:00Z"),
      equipment: "REEFER", weightLbs: 38000, lengthFt: 53,
      rateTotal: 1180, loadedMiles: 372, stops: 2, hazmat: false,
    },
    {
      refNumber: "OKC-003", shipper: "ArizChem Industrial", consignee: "OKC Chemicals Inc.",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Oklahoma City", state: "OK", ...okc },
      pickupAt: new Date("2026-04-20T16:00:00Z"), deliverBy: new Date("2026-04-22T16:00:00Z"),
      equipment: "FLATBED", weightLbs: 42000, lengthFt: 48,
      rateTotal: 2640, loadedMiles: 955, stops: 2, hazmat: true,
    },
    {
      refNumber: "ABQ-004", shipper: "Sunline Foods", consignee: "Sandia Grocer",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Albuquerque", state: "NM", ...abq },
      pickupAt: new Date("2026-04-20T15:00:00Z"), deliverBy: new Date("2026-04-21T15:00:00Z"),
      equipment: "VAN", weightLbs: 28000, lengthFt: 53,
      rateTotal: 1120, loadedMiles: 415, stops: 2, hazmat: false,
    },
    {
      refNumber: "EP-005", shipper: "Grand Canyon Beverage", consignee: "Rio Grande Distributors",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "El Paso", state: "TX", ...ep },
      pickupAt: new Date("2026-04-20T16:00:00Z"), deliverBy: new Date("2026-04-21T16:00:00Z"),
      equipment: "VAN", weightLbs: 36000, lengthFt: 53,
      rateTotal: 980, loadedMiles: 430, stops: 2, hazmat: false, // deliberately thin margin
    },
    {
      refNumber: "DEN-006", shipper: "Phoenix Components", consignee: "Front Range Assembly",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Denver", state: "CO", ...den },
      pickupAt: new Date("2026-04-20T17:00:00Z"), deliverBy: new Date("2026-04-22T13:00:00Z"),
      equipment: "VAN", weightLbs: 40000, lengthFt: 53,
      rateTotal: 1890, loadedMiles: 865, stops: 2, hazmat: false,
    },
    {
      refNumber: "SLC-007", shipper: "Desert Steel", consignee: "Wasatch Builders",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Salt Lake City", state: "UT", ...slc },
      pickupAt: new Date("2026-04-20T19:00:00Z"), deliverBy: new Date("2026-04-22T19:00:00Z"),
      equipment: "FLATBED", weightLbs: 45000, lengthFt: 48,
      rateTotal: 2280, loadedMiles: 800, stops: 2, hazmat: false,
    },
    {
      refNumber: "FRES-008", shipper: "Valley Greens Cooperative", consignee: "Central Valley Cold",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Fresno", state: "CA", ...fresno },
      pickupAt: new Date("2026-04-20T13:00:00Z"), deliverBy: new Date("2026-04-21T07:00:00Z"),
      equipment: "REEFER", weightLbs: 40000, lengthFt: 53,
      rateTotal: 2240, loadedMiles: 655, stops: 2, hazmat: false, // high-margin reefer
    },
    {
      refNumber: "SD-009", shipper: "Phoenix Auto Parts", consignee: "Del Mar Motors",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "San Diego", state: "CA", ...sd },
      pickupAt: new Date("2026-04-20T18:00:00Z"), deliverBy: new Date("2026-04-21T12:00:00Z"),
      equipment: "VAN", weightLbs: 32000, lengthFt: 53,
      rateTotal: 890, loadedMiles: 355, stops: 2, hazmat: false, // deliberately loss-making on deadhead
    },
    {
      refNumber: "PHX-010", shipper: "Local Maricopa Foods", consignee: "Phoenix Regional Grocer",
      origin: { city: "Phoenix", state: "AZ", ...phx }, dest: { city: "Tucson", state: "AZ", lat: 32.22, lon: -110.97 },
      pickupAt: new Date("2026-04-19T20:00:00Z"), deliverBy: new Date("2026-04-20T02:00:00Z"),
      equipment: "VAN", weightLbs: 26000, lengthFt: 53,
      rateTotal: 485, loadedMiles: 118, stops: 2, hazmat: false, // short haul for Carlos
    },
  ];

  const loads = [] as Awaited<ReturnType<typeof db.load.create>>[];
  for (const l of loadsSeed) {
    const rpm = +(l.rateTotal / l.loadedMiles).toFixed(3);
    const rec = await db.load.create({
      data: {
        fleetId: fleet.id,
        refNumber: l.refNumber,
        shipper: l.shipper,
        consignee: l.consignee,
        originCity: l.origin.city, originState: l.origin.state,
        originLat: l.origin.lat, originLon: l.origin.lon,
        destCity: l.dest.city, destState: l.dest.state,
        destLat: l.dest.lat, destLon: l.dest.lon,
        pickupAt: l.pickupAt, deliverBy: l.deliverBy,
        equipment: l.equipment,
        weightLbs: l.weightLbs, lengthFt: l.lengthFt,
        rateTotal: l.rateTotal, rpmAllIn: rpm,
        loadedMiles: l.loadedMiles,
        stops: l.stops, hazmat: l.hazmat,
        status: "OPEN",
      },
    });
    loads.push(rec);

    // Route segments — 2-3 waypoints, tagging corridors where relevant
    const isEastbound = l.dest.lon > l.origin.lon;
    const midLon = (l.origin.lon + l.dest.lon) / 2;
    const corridor = isEastbound && midLon > -110 && midLon < -104 ? "I-40-NM" : l.dest.state === "CA" ? "I-10-AZ" : "I-10-AZ";
    const idx = corridor === "I-40-NM" ? 1.12 : 1.0;
    await db.routeSegment.createMany({
      data: [
        {
          loadId: rec.id, index: 0,
          fromLat: l.origin.lat, fromLon: l.origin.lon, toLat: l.dest.lat, toLon: l.dest.lon,
          distanceMi: l.loadedMiles, corridor, tolls: 0, corridorCostIdx: idx,
        },
      ],
    });
  }

  // ── CostSnapshots (last 180 days @ weekly granularity per driver, plus fleet) ──
  // For the demo we generate realistic daily aggregates for the last 30 days per driver
  // and weekly for the last 26 weeks at the fleet scope.
  const PER_DRIVER_PROFILES: Record<number, {
    driverPay: number; benefits: number; truckPmt: number; maint: number; ins: number; permits: number; overhead: number;
    deadheadRatio: number; mpg: number;
  }> = {
    0: { driverPay: 0.65, benefits: 0.18, truckPmt: 0.30, maint: 0.19, ins: 0.10, permits: 0.07, overhead: 0.17, deadheadRatio: 0.14, mpg: 6.7 }, // John
    1: { driverPay: 0.60, benefits: 0.18, truckPmt: 0.32, maint: 0.17, ins: 0.10, permits: 0.07, overhead: 0.17, deadheadRatio: 0.15, mpg: 6.9 }, // Maya
    2: { driverPay: 0.60, benefits: 0.17, truckPmt: 0.33, maint: 0.18, ins: 0.09, permits: 0.06, overhead: 0.16, deadheadRatio: 0.08, mpg: 7.0 }, // Carlos (short haul)
    3: { driverPay: 0.70, benefits: 0.20, truckPmt: 0.38, maint: 0.22, ins: 0.13, permits: 0.08, overhead: 0.18, deadheadRatio: 0.17, mpg: 5.9 }, // Denise (reefer)
    4: { driverPay: 0.72, benefits: 0.20, truckPmt: 0.36, maint: 0.21, ins: 0.14, permits: 0.08, overhead: 0.18, deadheadRatio: 0.18, mpg: 6.5 }, // Wyatt (flatbed+hazmat)
    5: { driverPay: 0.68, benefits: 0.19, truckPmt: 0.38, maint: 0.22, ins: 0.13, permits: 0.08, overhead: 0.18, deadheadRatio: 0.16, mpg: 6.0 }, // Priya (reefer team)
    6: { driverPay: 0.82, benefits: 0.14, truckPmt: 0.45, maint: 0.24, ins: 0.15, permits: 0.08, overhead: 0.18, deadheadRatio: 0.22, mpg: 6.3 }, // Marcus (O/O)
  };
  const REVENUE_RPM: Record<number, number> = {
    0: 2.58, 1: 2.52, 2: 2.72, 3: 2.98, 4: 3.12, 5: 2.95, 6: 2.46,
  };

  const DAY = 24 * 3_600_000;

  for (let dayOffset = 30; dayOffset >= 1; dayOffset--) {
    const periodStart = new Date(NOW.getTime() - dayOffset * DAY);
    const periodEnd = new Date(periodStart.getTime() + DAY);

    for (let i = 0; i < drivers.length; i++) {
      const p = PER_DRIVER_PROFILES[i];
      const miles = 450 + (i * 37) + ((dayOffset * 13) % 120); // some per-day variation, deterministic
      const loadedMiles = miles * (1 - p.deadheadRatio);
      const deadheadMiles = miles - loadedMiles;
      // Seed one "corridor anomaly" week: between day 6 and day 12, drivers
      // 0 and 1 (John + Maya) hit I-40 NM and pay extra.
      const corridorIdx = (dayOffset >= 6 && dayOffset <= 12 && (i === 0 || i === 1)) ? 1.12 : 1.00;
      const cpmRes = computeCPM({
        fuelPricePerGal: FUEL_PRICE_PER_GAL,
        mpg: p.mpg,
        driverPayPerMi: p.driverPay,
        driverBenefitsPerMi: p.benefits,
        truckPaymentPerMi: p.truckPmt,
        maintenancePerMi: p.maint,
        insurancePerMi: p.ins,
        tollsPerMi: 0.04,
        permitsTiresPerMi: p.permits,
        overheadPerMi: p.overhead,
        deadheadRatio: p.deadheadRatio,
        corridorCostIdx: corridorIdx,
      });
      const rpm = REVENUE_RPM[i] + ((dayOffset * 7) % 13) * 0.005 - 0.03;
      const revenue = loadedMiles * rpm;
      const fuelCost = cpmRes.breakdown.fuel * miles;
      const net = computeNetContribution({
        rateTotal: revenue,
        loadedMiles,
        deadheadMi: deadheadMiles,
        variableCpm: cpmRes.variableCpm,
      });
      await db.costSnapshot.create({
        data: {
          scope: "DRIVER",
          scopeId: `driver:${drivers[i].id}`,
          cadence: "DAILY",
          periodStart,
          periodEnd,
          miles,
          loadedMiles,
          deadheadMiles,
          revenue,
          fuelCost,
          driverPay: (p.driverPay + p.benefits) * miles,
          maintenance: p.maint * miles,
          insurance: p.ins * miles,
          tolls: 0.04 * miles,
          overhead: p.overhead * miles,
          permitsTires: p.permits * miles,
          truckPayments: p.truckPmt * miles,
          cpm: cpmRes.cpm,
          variableCpm: cpmRes.variableCpm,
          rpm,
          marginPerMile: rpm - cpmRes.cpm,
          netContributionUsd: net.netContributionUsd,
          sources: JSON.stringify(PROVENANCE_ROLLING),
          driverId: drivers[i].id,
          truckId: trucks[i].id,
        },
      });
    }
  }

  // Fleet-scope weekly snapshots for 26 weeks
  for (let weekOffset = 26; weekOffset >= 1; weekOffset--) {
    const periodStart = new Date(NOW.getTime() - weekOffset * 7 * DAY);
    const periodEnd = new Date(periodStart.getTime() + 7 * DAY);
    const miles = 32000 + ((weekOffset * 311) % 2800);
    const deadheadMiles = miles * 0.17;
    const loadedMiles = miles - deadheadMiles;
    const corridorBump = weekOffset <= 4 ? 1.03 : 1.00;
    const cpm = 2.51 * corridorBump + ((weekOffset * 7) % 9) * 0.002;
    const rpm = 2.68 + ((weekOffset * 11) % 13) * 0.003 - 0.02;
    const variableCpm = (miles * (FUEL_PRICE_PER_GAL / 6.4) * corridorBump + miles * 0.78 + miles * 0.20 + miles * 0.04) / miles;
    await db.costSnapshot.create({
      data: {
        scope: "FLEET",
        scopeId: "fleet:rivera",
        cadence: "WEEKLY",
        periodStart, periodEnd,
        miles, loadedMiles, deadheadMiles,
        revenue: rpm * loadedMiles,
        fuelCost: miles * (FUEL_PRICE_PER_GAL / 6.4) * corridorBump,
        driverPay: miles * 0.78,
        maintenance: miles * 0.20,
        insurance: miles * 0.12,
        tolls: miles * 0.04,
        overhead: miles * 0.17,
        permitsTires: miles * 0.07,
        truckPayments: miles * 0.34,
        cpm,
        variableCpm,
        rpm,
        marginPerMile: rpm - cpm,
        netContributionUsd: (rpm - variableCpm) * miles,
        sources: JSON.stringify(PROVENANCE_ROLLING),
      },
    });
  }

  // Rolling 30/60/90-day fleet rollups — the owner's trend view. These are the
  // "updated nightly" snapshots referenced on the Cost Intelligence dashboard.
  for (const windowDays of [30, 60, 90] as const) {
    const miles = 32000 * (windowDays / 7);
    const loadedMiles = miles * 0.83;
    const deadheadMiles = miles * 0.17;
    const fuelCost = miles * (FUEL_PRICE_PER_GAL / 6.4);
    const driverPay = miles * 0.78;
    const maintenance = miles * 0.20;
    const tolls = miles * 0.04;
    const variableCpm = (fuelCost + driverPay + maintenance + tolls) / miles;
    const cpm = 2.55 + (windowDays === 30 ? 0.02 : windowDays === 60 ? 0.00 : -0.01);
    const rpm = 2.68;
    await db.costSnapshot.create({
      data: {
        scope: "FLEET",
        scopeId: "fleet:rivera",
        cadence: `ROLLING_${windowDays}`,
        periodStart: new Date(NOW.getTime() - windowDays * DAY),
        periodEnd: NOW,
        miles, loadedMiles, deadheadMiles,
        revenue: rpm * loadedMiles,
        fuelCost,
        driverPay,
        maintenance,
        insurance: miles * 0.12,
        tolls,
        overhead: miles * 0.17,
        permitsTires: miles * 0.07,
        truckPayments: miles * 0.34,
        cpm,
        variableCpm,
        rpm,
        marginPerMile: rpm - cpm,
        netContributionUsd: (rpm - variableCpm) * miles,
        sources: JSON.stringify(PROVENANCE_ROLLING),
      },
    });
  }

  // Lane-scope snapshot for PHX-DAL (30-day aggregate)
  {
    const laneMiles = 12800;
    const laneFuel = laneMiles * (FUEL_PRICE_PER_GAL / 6.5) * 1.08;
    const laneDriverPay = laneMiles * 0.78;
    const laneMaint = laneMiles * 0.20;
    const laneTolls = laneMiles * 0.04;
    const laneVariableCpm = (laneFuel + laneDriverPay + laneMaint + laneTolls) / laneMiles;
    await db.costSnapshot.create({
      data: {
        scope: "LANE", scopeId: "lane:PHX-DAL",
        cadence: "ROLLING_30",
        periodStart: new Date(NOW.getTime() - 30 * DAY),
        periodEnd: NOW,
        miles: laneMiles, loadedMiles: 11264, deadheadMiles: 1536,
        revenue: 30080,
        fuelCost: laneFuel,
        driverPay: laneDriverPay, maintenance: laneMaint, insurance: laneMiles * 0.12,
        tolls: laneTolls, overhead: laneMiles * 0.17, permitsTires: laneMiles * 0.07,
        truckPayments: laneMiles * 0.34,
        cpm: 2.71, variableCpm: laneVariableCpm, rpm: 2.68, marginPerMile: -0.03,
        netContributionUsd: (2.68 - laneVariableCpm) * laneMiles,
        sources: JSON.stringify(PROVENANCE_ROLLING),
      },
    });
  }

  // ── Per-load snapshots: the "just delivered" dispatcher lens ──
  // Promote two loads to DELIVERED status so the per-load snapshot tab has
  // real data. Each snapshot carries the same provenance pointers but is
  // explicitly marked `cadence = "PER_LOAD"` so the UI can tab between the
  // two lenses.
  const justDelivered: Array<{
    refNumber: string;
    assignedDriverIdx: number;
    deliveredMinsAgo: number;
    loadedMiles: number;
    deadheadMi: number;
    rateTotal: number;
    variableCpm: number;
    cpm: number;
    fuelCard: string;
  }> = [
    {
      refNumber: "LAX-002", assignedDriverIdx: 3, deliveredMinsAgo: 95,
      loadedMiles: 372, deadheadMi: 42, rateTotal: 1180,
      variableCpm: 1.52, cpm: 2.59, fuelCard: "WEX #4421",
    },
    {
      refNumber: "FRES-008", assignedDriverIdx: 5, deliveredMinsAgo: 340,
      loadedMiles: 655, deadheadMi: 88, rateTotal: 2240,
      variableCpm: 1.61, cpm: 2.68, fuelCard: "WEX #4428",
    },
  ];
  for (const j of justDelivered) {
    const load = loads.find((l) => l.refNumber === j.refNumber);
    if (!load) continue;
    const driver = drivers[j.assignedDriverIdx];
    const truck = trucks[j.assignedDriverIdx];
    await db.load.update({ where: { id: load.id }, data: { status: "DELIVERED" } });
    const deliveredAt = new Date(NOW.getTime() - j.deliveredMinsAgo * 60_000);
    await db.assignment.create({
      data: {
        loadId: load.id,
        driverId: driver.id,
        truckId: truck.id,
        deadheadMi: j.deadheadMi,
        status: "DELIVERED",
        assignedAt: new Date(deliveredAt.getTime() - 14 * 3_600_000),
        acceptedAt: new Date(deliveredAt.getTime() - 13.9 * 3_600_000),
        pickedUpAt: new Date(deliveredAt.getTime() - 12 * 3_600_000),
        deliveredAt,
        snapshot: JSON.stringify({ refNumber: load.refNumber, rateTotal: load.rateTotal }),
      },
    });
    const totalMiles = j.loadedMiles + j.deadheadMi;
    const net = j.rateTotal - j.variableCpm * totalMiles;
    const sources = {
      ...PROVENANCE_PER_LOAD,
      fuel: { system: "WEX fuel card", ref: j.fuelCard, ingestedAt: "real-time" },
    };
    await db.costSnapshot.create({
      data: {
        scope: "LOAD",
        scopeId: `load:${load.id}`,
        cadence: "PER_LOAD",
        periodStart: new Date(deliveredAt.getTime() - 14 * 3_600_000),
        periodEnd: deliveredAt,
        miles: totalMiles,
        loadedMiles: j.loadedMiles,
        deadheadMiles: j.deadheadMi,
        revenue: j.rateTotal,
        fuelCost: 0.88 * totalMiles,
        driverPay: 0.78 * totalMiles,
        maintenance: 0.20 * totalMiles,
        insurance: 0.12 * totalMiles,
        tolls: 0.04 * totalMiles,
        overhead: 0.17 * totalMiles,
        permitsTires: 0.07 * totalMiles,
        truckPayments: 0.34 * totalMiles,
        cpm: j.cpm,
        variableCpm: j.variableCpm,
        rpm: j.rateTotal / j.loadedMiles,
        marginPerMile: (j.rateTotal / j.loadedMiles) - j.cpm,
        netContributionUsd: net,
        sources: JSON.stringify(sources),
        driverId: driver.id,
        truckId: truck.id,
        loadId: load.id,
      },
    });
  }

  // ── 48h of telemetry per driver (100+ events each) ────
  const phxCoord = { lat: 33.45, lon: -112.07 };
  const tucson = { lat: 32.22, lon: -110.97 };
  const flagstaff = { lat: 35.20, lon: -111.65 };
  const fortyEightHoursAgo = new Date(NOW.getTime() - 48 * 3_600_000);
  for (let i = 0; i < drivers.length; i++) {
    const home = { lat: drivers[i].homeLat, lon: drivers[i].homeLon };
    const route: { lat: number; lon: number }[] = i === 4
      ? [home, phxCoord, flagstaff, home] // Wyatt: NM → AZ → home
      : i === 2
        ? [home, phxCoord, tucson, home] // Carlos short-haul
        : [home, phxCoord, flagstaff, home];
    const gen = generateDriverTelemetry({
      driverId: drivers[i].id,
      truckId: trucks[i].id,
      cmvOrderNumber: i + 1,
      userOrderNumber: i + 1,
      startUtc: fortyEightHoursAgo,
      durationHours: 12,
      homeBase: home,
      route,
      injectMalfunction: i === 4 ? "L" : null, // Wyatt: positioning malfunction
      reducedPrecisionWindow: i === 2 ? { startUtc: new Date(fortyEightHoursAgo.getTime() + 6 * 3_600_000), endUtc: new Date(fortyEightHoursAgo.getTime() + 7 * 3_600_000) } : null,
    });
    for (const r of gen.records) {
      await db.telemetryEvent.create({
        data: {
          driverId: drivers[i].id,
          truckId: trucks[i].id,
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
    }
  }

  // ── Pre-seeded alerts for the demo ────────────────────
  // A realistic 48-hour blotter so /alerts looks like a real dispatch day.
  // Minutes ago → event.  Severity mix roughly mirrors what small fleets
  // actually see (LOW > MEDIUM > HIGH).
  const alertSeed = [
    // ── last 2 hours — what's on Maria's screen right now ─────────────────
    { mins: 3, kind: "HOS_WARNING", severity: "MEDIUM", who: "DRIVER", id: drivers[1].id,
      msg: `Maya Patel hits her 8-hr break requirement at ~7:55 AM — 57 min to next rest stop.` },
    { mins: 12, kind: "DETENTION", severity: "MEDIUM", who: "LOAD", id: loads[0].id,
      msg: `${trucks[0].powerUnitNo} at ${loads[0].destCity} dock 2h 14m — demurrage clock started.` },
    { mins: 28, kind: "IDLE_LONG", severity: "LOW", who: "TRUCK", id: trucks[6].id,
      msg: `${trucks[6].powerUnitNo} idle 32 min at Petro Amarillo — APU off, burning main tank.` },
    { mins: 47, kind: "ETA_SLIP", severity: "MEDIUM", who: "LOAD", id: loads[1]?.id ?? loads[0].id,
      msg: `Load ${loads[1]?.refNumber ?? loads[0].refNumber}: NavPro re-routed around I-10 closure, ETA +47 min.` },
    { mins: 75, kind: "MALFUNCTION", severity: "HIGH", who: "DRIVER", id: drivers[4].id,
      msg: `${trucks[4].powerUnitNo} ELD positioning malfunction code L on I-40 near Gallup, NM.` },
    { mins: 94, kind: "SPEEDING", severity: "LOW", who: "DRIVER", id: drivers[2].id,
      msg: `${drivers[2].firstName} ${drivers[2].lastName} 73 mph for 2 min in 65 zone on I-17.` },

    // ── 2-8 hours ago — this shift ────────────────────────────────────────
    { mins: 135, kind: "HARD_BRAKE", severity: "MEDIUM", who: "DRIVER", id: drivers[3].id,
      msg: `${trucks[3].powerUnitNo} hard-brake event 0.41g on US-99 near Bakersfield.` },
    { mins: 168, kind: "IDLE_LONG", severity: "LOW", who: "TRUCK", id: trucks[2].id,
      msg: `${trucks[2].powerUnitNo} idle 41 min at TA Ontario — shipper running late.` },
    { mins: 210, kind: "HOS_WARNING", severity: "HIGH", who: "DRIVER", id: drivers[5].id,
      msg: `Wyatt Hale within 20 min of 14-hr window — must stop by 4:40 AM or violation.` },
    { mins: 245, kind: "FUEL_ANOMALY", severity: "LOW", who: "TRUCK", id: trucks[0].id,
      msg: `${trucks[0].powerUnitNo} MPG dropped to 5.8 (fleet baseline 6.7) over last 280 mi — check tire pressure.` },
    { mins: 310, kind: "DETENTION", severity: "LOW", who: "LOAD", id: loads[2]?.id ?? loads[0].id,
      msg: `${trucks[3].powerUnitNo} at origin 1h 52m — approaching detention threshold.` },
    { mins: 395, kind: "SPEEDING", severity: "LOW", who: "DRIVER", id: drivers[0].id,
      msg: `${drivers[0].firstName} ${drivers[0].lastName} 71 mph for 3 min in 65 zone on I-10.` },

    // ── 8-24 hours ago — yesterday evening / overnight ────────────────────
    { mins: 540, kind: "HARD_BRAKE", severity: "LOW", who: "DRIVER", id: drivers[1].id,
      msg: `Maya Patel hard-brake event 0.36g near Phoenix yard gate.` },
    { mins: 620, kind: "HOS_WARNING", severity: "MEDIUM", who: "DRIVER", id: drivers[4].id,
      msg: `Marcus Booker 30-min break required within 45 min — suggest Flying J exit 112.` },
    { mins: 705, kind: "IDLE_LONG", severity: "LOW", who: "TRUCK", id: trucks[5].id,
      msg: `${trucks[5].powerUnitNo} idle 28 min at Love's Kingman — no APU.` },
    { mins: 840, kind: "MALFUNCTION", severity: "MEDIUM", who: "DRIVER", id: drivers[6].id,
      msg: `${trucks[6].powerUnitNo} ELD data diagnostic code 2 (engine sync) — cleared after restart.` },
    { mins: 990, kind: "DETENTION", severity: "HIGH", who: "LOAD", id: loads[3]?.id ?? loads[0].id,
      msg: `${trucks[2].powerUnitNo} stuck at ${loads[3]?.destCity ?? "consignee"} 4h 10m — bill detention @ $75/hr after 3h grace.` },
    { mins: 1120, kind: "SPEEDING", severity: "MEDIUM", who: "DRIVER", id: drivers[5].id,
      msg: `Wyatt Hale 78 mph for 4 min in 70 zone on I-40 — safety-scorecard hit.` },
    { mins: 1260, kind: "FUEL_ANOMALY", severity: "LOW", who: "TRUCK", id: trucks[4].id,
      msg: `${trucks[4].powerUnitNo} paid $6.12/gal at non-network station — $0.42 over contract.` },

    // ── 24-48 hours ago — historical record so /alerts shows depth ────────
    { mins: 1470, kind: "HOS_WARNING", severity: "MEDIUM", who: "DRIVER", id: drivers[2].id,
      msg: `John Ramos approaching 60-hr cycle (58.2 / 60) — restart recommended Sunday.` },
    { mins: 1650, kind: "HARD_BRAKE", severity: "MEDIUM", who: "DRIVER", id: drivers[6].id,
      msg: `${drivers[6].firstName} ${drivers[6].lastName} 0.39g deceleration on I-5 near Sacramento.` },
    { mins: 1820, kind: "IDLE_LONG", severity: "LOW", who: "TRUCK", id: trucks[1].id,
      msg: `${trucks[1].powerUnitNo} idle 55 min at TA Albuquerque — driver in shower.` },
    { mins: 2040, kind: "DETENTION", severity: "MEDIUM", who: "LOAD", id: loads[4]?.id ?? loads[0].id,
      msg: `${trucks[1].powerUnitNo} at origin 2h 30m — billed detention to broker.` },
    { mins: 2280, kind: "MALFUNCTION", severity: "LOW", who: "DRIVER", id: drivers[0].id,
      msg: `${trucks[0].powerUnitNo} ELD diagnostic code 1 (power) — auto-cleared, within tolerance.` },
    { mins: 2510, kind: "SPEEDING", severity: "LOW", who: "DRIVER", id: drivers[1].id,
      msg: `Maya Patel 69 mph for 1 min in 65 zone on US-60.` },
  ];

  for (const a of alertSeed) {
    await db.alert.create({
      data: {
        kind: a.kind,
        severity: a.severity,
        subjectType: a.who,
        subjectId: a.id,
        message: a.msg,
        payload: JSON.stringify({ subjectType: a.who, subjectId: a.id }),
        firedAt: new Date(NOW.getTime() - a.mins * 60_000),
      },
    });
  }

  // ── Some fuel purchases to light up the cost page ─────
  await db.fuelPurchase.createMany({
    data: [
      { truckId: trucks[0].id, purchasedAt: new Date(NOW.getTime() - 26 * 3_600_000), station: "TA Phoenix", city: "Phoenix", state: "AZ", gallons: 95, pricePerGal: 5.49, total: 521.55 },
      { truckId: trucks[4].id, purchasedAt: new Date(NOW.getTime() - 18 * 3_600_000), station: "Pilot Gallup", city: "Gallup", state: "NM", gallons: 110, pricePerGal: 5.89, total: 647.90 },
      { truckId: trucks[3].id, purchasedAt: new Date(NOW.getTime() - 9 * 3_600_000), station: "TA Fresno", city: "Fresno", state: "CA", gallons: 108, pricePerGal: 5.97, total: 644.76 },
      { truckId: trucks[6].id, purchasedAt: new Date(NOW.getTime() - 14 * 3_600_000), station: "TA Amarillo", city: "Amarillo", state: "TX", gallons: 102, pricePerGal: 5.31, total: 541.62 },
    ],
  });

  console.log(`✅ Seed done. Fleet=${fleet.name}, drivers=${drivers.length}, trucks=${trucks.length}, loads=${loads.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
