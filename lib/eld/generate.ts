// Mock FMCSA ELD event stream generator. For demo/seed use only.
//
// Emits a realistic 48-hour trail per driver:
//   Login (5/1) → PowerUp (6/1) → On-Duty Not Driving (1/4) → Driving (1/3)
//   → Intermediate Logs every hour in motion (2/1) → Break (1/1)
//   → Driving (1/3) → On-Duty (1/4) → PowerDown (6/3) → Logout (5/2)

import {
  DutyStatusCode,
  EnginePowerCode,
  EventRecordOrigin,
  EventRecordStatus,
  EventType,
  IntermediateLogCode,
  LoginLogoutCode,
  type ELDEventRecord,
  type LatLonSentinel,
} from "./types";
import { eventDataCheck, lineDataCheck } from "./checksum";
import type { LatLng } from "../types";
import { haversineMi } from "../geo";

export interface GenerateDriverTelemetryInput {
  driverId: string;
  truckId: string;
  cmvOrderNumber: number; // 1..N per fleet
  userOrderNumber: number;
  startUtc: Date;
  durationHours: number;
  homeBase: LatLng;
  route: LatLng[]; // ordered waypoints for the period
  injectMalfunction?: "P" | "E" | "T" | "L" | "R" | "S" | "O" | null;
  reducedPrecisionWindow?: { startUtc: Date; endUtc: Date } | null; // Personal Conveyance etc.
  homeTerminalUtcOffsetHours?: number; // default -7 (MST, no DST observed in AZ)
  startSequenceId?: number;
}

export interface GenerateDriverTelemetryOutput {
  records: (ELDEventRecord & { capturedAt: Date; lat: number | null; lon: number | null })[];
  nextSequenceId: number;
}

function pad2(n: number): string { return n.toString().padStart(2, "0"); }
function formatLocalDate(d: Date, offsetH: number): string {
  const shifted = new Date(d.getTime() + offsetH * 3_600_000);
  return `${pad2(shifted.getUTCMonth() + 1)}${pad2(shifted.getUTCDate())}${(shifted.getUTCFullYear() % 100).toString().padStart(2, "0")}`;
}
function formatLocalTime(d: Date, offsetH: number): string {
  const shifted = new Date(d.getTime() + offsetH * 3_600_000);
  return `${pad2(shifted.getUTCHours())}${pad2(shifted.getUTCMinutes())}${pad2(shifted.getUTCSeconds())}`;
}

function hexSeq(n: number): string {
  return (n & 0xffff).toString(16).toUpperCase();
}

/**
 * Interpolate a point along `route` by fraction t ∈ [0,1].
 * Great-circle linear interpolation good enough for demo lat/lon.
 */
function interpolate(route: LatLng[], t: number): LatLng {
  if (route.length === 0) return { lat: 0, lon: 0 };
  if (route.length === 1) return route[0];
  const clamped = Math.max(0, Math.min(1, t));
  const totals: number[] = [0];
  for (let i = 1; i < route.length; i++) totals.push(totals[i - 1] + haversineMi(route[i - 1], route[i]));
  const total = totals[totals.length - 1];
  if (total === 0) return route[0];
  const target = clamped * total;
  for (let i = 1; i < route.length; i++) {
    if (totals[i] >= target) {
      const local = (target - totals[i - 1]) / (totals[i] - totals[i - 1] || 1);
      const a = route[i - 1], b = route[i];
      return { lat: a.lat + (b.lat - a.lat) * local, lon: a.lon + (b.lon - a.lon) * local };
    }
  }
  return route[route.length - 1];
}

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

interface RecordBuilderCtx {
  seq: number;
  cumulativeMiles: number;
  elapsedEngineHours: number;
  lastValidCoords: LatLng | null;
  malfSet: boolean;
}

function buildEvent(
  ctx: RecordBuilderCtx,
  args: {
    eventType: EventType;
    eventCode: number;
    at: Date;
    lat: number | LatLonSentinel;
    lon: number | LatLonSentinel;
    cmvOrderNumber: number;
    userOrderNumber: number;
    offset: number;
    origin?: EventRecordOrigin;
    status?: EventRecordStatus;
    malfunctionIndicatorStatus?: 0 | 1;
    dataDiagnosticEventIndicatorStatus?: 0 | 1;
    malfDiagCode?: "P" | "E" | "T" | "L" | "R" | "S" | "O" | "1" | "2" | "3" | "4" | "5" | "6" | null;
  },
): ELDEventRecord & { capturedAt: Date; lat: number | null; lon: number | null } {
  const seqHex = hexSeq(ctx.seq);
  ctx.seq = (ctx.seq + 1) & 0xffff;
  const status = args.status ?? EventRecordStatus.Active;
  const origin = args.origin ?? EventRecordOrigin.AutoByELD;
  const malfInd = args.malfunctionIndicatorStatus ?? (ctx.malfSet ? 1 : 0);
  const diagInd = args.dataDiagnosticEventIndicatorStatus ?? 0;

  const date = formatLocalDate(args.at, args.offset);
  const time = formatLocalTime(args.at, args.offset);

  // Only log accumulated miles + engine hours for event types that require them
  // (duty-status change, intermediate, engine power). For login/logout we null.
  const wantsAccumulators = [EventType.DutyStatusChange, EventType.IntermediateLog, EventType.EnginePower].includes(args.eventType);
  const accumulated = wantsAccumulators ? round(ctx.cumulativeMiles, 0) : null;
  const elapsed = wantsAccumulators ? round(ctx.elapsedEngineHours, 1) : null;

  const latStr = typeof args.lat === "number" ? round(args.lat, 2).toString() : args.lat;
  const lonStr = typeof args.lon === "number" ? round(args.lon, 2).toString() : args.lon;

  const concat = [
    seqHex,
    status,
    origin,
    args.eventType,
    args.eventCode,
    date,
    time,
    accumulated ?? "",
    elapsed ?? "",
    latStr,
    lonStr,
    0,
    args.cmvOrderNumber,
    args.userOrderNumber,
    malfInd,
    diagInd,
  ].map(String).join("");

  const edc = eventDataCheck(concat);
  const lineConcat = concat + edc;
  const ldc = lineDataCheck(lineConcat);

  return {
    eventSequenceId: seqHex,
    eventRecordStatus: status,
    eventRecordOrigin: origin,
    eventType: args.eventType,
    eventCode: args.eventCode,
    eventDate: date,
    eventTime: time,
    accumulatedVehicleMiles: accumulated,
    elapsedEngineHours: elapsed,
    eventLatitude: typeof args.lat === "number" ? round(args.lat, 2) : args.lat,
    eventLongitude: typeof args.lon === "number" ? round(args.lon, 2) : args.lon,
    distanceSinceLastValidCoords: 0,
    correspondingCmvOrderNumber: args.cmvOrderNumber,
    userOrderNumber: args.userOrderNumber,
    malfunctionIndicatorStatus: malfInd,
    dataDiagnosticEventIndicatorStatus: diagInd,
    eventDataCheckValue: edc,
    lineDataCheckValue: ldc,
    malfDiagCode: args.malfDiagCode ?? null,
    capturedAt: args.at,
    lat: typeof args.lat === "number" ? round(args.lat, 2) : null,
    lon: typeof args.lon === "number" ? round(args.lon, 2) : null,
  };
}

export function generateDriverTelemetry(input: GenerateDriverTelemetryInput): GenerateDriverTelemetryOutput {
  const offset = input.homeTerminalUtcOffsetHours ?? -7;
  const ctx: RecordBuilderCtx = {
    seq: input.startSequenceId ?? 1,
    cumulativeMiles: 0,
    elapsedEngineHours: 0,
    lastValidCoords: input.homeBase,
    malfSet: false,
  };
  const records: GenerateDriverTelemetryOutput["records"] = [];
  const { cmvOrderNumber, userOrderNumber } = input;
  const start = input.startUtc;
  const durMs = input.durationHours * 3_600_000;

  const push = (
    eventType: EventType,
    eventCode: number,
    at: Date,
    loc: LatLng | { latSentinel: LatLonSentinel; lonSentinel: LatLonSentinel },
    extras?: Partial<Parameters<typeof buildEvent>[1]>,
  ) => {
    const isSentinel = "latSentinel" in loc;
    records.push(
      buildEvent(ctx, {
        eventType,
        eventCode,
        at,
        lat: isSentinel ? loc.latSentinel : loc.lat,
        lon: isSentinel ? loc.lonSentinel : loc.lon,
        cmvOrderNumber,
        userOrderNumber,
        offset,
        ...extras,
      }),
    );
  };

  const addMinutes = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);

  // ── Login + PowerUp ────────────────────────────────────
  push(EventType.LoginLogout, LoginLogoutCode.Login, start, input.homeBase);
  push(EventType.EnginePower, EnginePowerCode.PowerUp, addMinutes(start, 1), input.homeBase);
  push(EventType.DutyStatusChange, DutyStatusCode.OnDutyNotDriving, addMinutes(start, 2), input.homeBase);

  // ── Driving → breaks → driving ────────────────────────
  const driveStart = addMinutes(start, 15);
  const driveEnd = addMinutes(start, Math.min(input.durationHours * 60 - 60, 11 * 60 + 15));
  push(EventType.DutyStatusChange, DutyStatusCode.Driving, driveStart, input.homeBase);

  const totalDriveMs = driveEnd.getTime() - driveStart.getTime();
  const totalRouteMiles = (() => {
    let m = 0;
    for (let i = 1; i < input.route.length; i++) m += haversineMi(input.route[i - 1], input.route[i]);
    return m;
  })();
  const avgMph = totalRouteMiles > 0 ? totalRouteMiles / (totalDriveMs / 3_600_000) : 55;

  let breakInjected = false;
  for (let hr = 1; hr * 3_600_000 <= totalDriveMs; hr++) {
    const at = new Date(driveStart.getTime() + hr * 3_600_000);
    const t = (at.getTime() - driveStart.getTime()) / totalDriveMs;
    const pt = interpolate(input.route, t);
    ctx.cumulativeMiles += avgMph;
    ctx.elapsedEngineHours += 1;

    // Reduced-precision window check (Personal Conveyance) — round to 1 decimal
    const reduce = input.reducedPrecisionWindow &&
      at >= input.reducedPrecisionWindow.startUtc &&
      at <= input.reducedPrecisionWindow.endUtc;
    const coarse: LatLng = reduce
      ? { lat: Math.round(pt.lat * 10) / 10, lon: Math.round(pt.lon * 10) / 10 }
      : pt;

    push(
      EventType.IntermediateLog,
      reduce ? IntermediateLogCode.ReducedPrecision : IntermediateLogCode.Conventional,
      at,
      coarse,
    );

    // Force a 30-min break after 7h of driving
    if (!breakInjected && hr === 7) {
      const breakStart = new Date(at.getTime() + 5 * 60_000);
      push(EventType.DutyStatusChange, DutyStatusCode.OffDuty, breakStart, coarse);
      const breakEnd = new Date(breakStart.getTime() + 35 * 60_000);
      push(EventType.DutyStatusChange, DutyStatusCode.Driving, breakEnd, coarse);
      breakInjected = true;
    }

    // Inject malfunction once (at hr 3)
    if (hr === 3 && input.injectMalfunction && !ctx.malfSet) {
      ctx.malfSet = true;
      push(EventType.MalfDiag, 1 /* Malf set */, at, coarse, {
        malfDiagCode: input.injectMalfunction,
        malfunctionIndicatorStatus: 1,
      });
    }
  }

  // ── End of day: drop + shutdown + logout ───────────────
  const endAt = addMinutes(start, input.durationHours * 60);
  const lastPt = input.route[input.route.length - 1] ?? input.homeBase;
  push(EventType.DutyStatusChange, DutyStatusCode.OnDutyNotDriving, addMinutes(endAt, -30), lastPt);
  push(EventType.EnginePower, EnginePowerCode.ShutDown, addMinutes(endAt, -2), lastPt);
  push(EventType.DutyStatusChange, DutyStatusCode.OffDuty, addMinutes(endAt, -1), lastPt);
  push(EventType.LoginLogout, LoginLogoutCode.Logout, endAt, lastPt);

  return { records, nextSequenceId: ctx.seq };
}
