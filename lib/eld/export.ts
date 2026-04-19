// FMCSA ELD file export (CSV, 7-bit ASCII, <CR> line terminators).
// Assembles File Header + User List + CMV List + ELD Event List block with
// 3-level data-check values per 49 CFR 395 Appendix A.

import { eventDataCheck, fileDataCheck, lineDataCheck } from "./checksum";
import type { ELDEventRecord, ELDFileHeader, ELDCmv, ELDUser } from "./types";

const CR = "\r";

/** Escape commas and CRs inside a field per Appendix A §4.8.2.1.2. */
function escapeField(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return s.replace(/,/g, ";").replace(/\r/g, ";").replace(/[\u0080-\uFFFF]/g, "?");
}

function joinLine(fields: unknown[]): string {
  return fields.map(escapeField).join(",");
}

export function renderHeaderBlock(h: ELDFileHeader): string {
  return [
    "CSVHEADER",
    joinLine([
      h.eldRegistrationId,
      h.eldIdentifier,
      h.eldMakeId,
      h.carrierName,
      h.carrierUsdotNumber,
      h.multidayBasisUsed,
      h.timeZoneOffsetFromUtc,
      h.dstInUse,
      h.fileGenerationDate,
      h.fileGenerationTime,
    ]),
  ].join(CR);
}

export function renderUserList(users: ELDUser[]): string {
  const rows = users.map((u) =>
    joinLine([u.userId, u.firstName, u.lastName, u.username, u.licenseNumber, u.licenseState, u.cycleHome, u.isDriver ? 1 : 0]),
  );
  return ["USERS", ...rows].join(CR);
}

export function renderCmvList(cmvs: ELDCmv[]): string {
  const rows = cmvs.map((c) => joinLine([c.cmvOrderNumber, c.powerUnitNo, c.vin]));
  return ["CMV", ...rows].join(CR);
}

export function renderEventList(events: ELDEventRecord[]): string {
  const rows = events.map((e) =>
    joinLine([
      e.eventSequenceId,
      e.eventRecordStatus,
      e.eventRecordOrigin,
      e.eventType,
      e.eventCode,
      e.eventDate,
      e.eventTime,
      e.accumulatedVehicleMiles ?? "",
      e.elapsedEngineHours ?? "",
      e.eventLatitude,
      e.eventLongitude,
      e.distanceSinceLastValidCoords,
      e.correspondingCmvOrderNumber,
      e.userOrderNumber,
      e.malfunctionIndicatorStatus,
      e.dataDiagnosticEventIndicatorStatus,
      e.eventDataCheckValue,
      e.lineDataCheckValue,
    ]),
  );
  return ["EVENTS", ...rows].join(CR);
}

export interface AssembleOpts {
  header: ELDFileHeader;
  users: ELDUser[];
  cmvs: ELDCmv[];
  events: ELDEventRecord[];
}

export function assembleEldFile(opts: AssembleOpts): string {
  const parts = [
    renderHeaderBlock(opts.header),
    renderUserList(opts.users),
    renderCmvList(opts.cmvs),
    renderEventList(opts.events),
  ];
  const body = parts.join(CR) + CR;
  const fileCheck = fileDataCheck(body);
  return body + "FILECHECK," + fileCheck + CR;
}

/**
 * Recompute a single event's data-check + line-check values. Useful when the
 * caller builds a record manually and wants the framework to seal it.
 */
export function sealEvent(e: Omit<ELDEventRecord, "eventDataCheckValue" | "lineDataCheckValue">): ELDEventRecord {
  const concat = [
    e.eventSequenceId,
    e.eventRecordStatus,
    e.eventRecordOrigin,
    e.eventType,
    e.eventCode,
    e.eventDate,
    e.eventTime,
    e.accumulatedVehicleMiles ?? "",
    e.elapsedEngineHours ?? "",
    e.eventLatitude,
    e.eventLongitude,
    e.distanceSinceLastValidCoords,
    e.correspondingCmvOrderNumber,
    e.userOrderNumber,
    e.malfunctionIndicatorStatus,
    e.dataDiagnosticEventIndicatorStatus,
  ].map(String).join("");
  const edc = eventDataCheck(concat);
  const ldc = lineDataCheck(concat + edc);
  return { ...e, eventDataCheckValue: edc, lineDataCheckValue: ldc };
}
