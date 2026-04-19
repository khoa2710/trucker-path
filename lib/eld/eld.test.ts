import { describe, it, expect } from "vitest";
import { eventDataCheck, fileDataCheck, lineDataCheck } from "./checksum";
import { generateDriverTelemetry } from "./generate";
import { assembleEldFile, sealEvent } from "./export";
import { EventRecordOrigin, EventRecordStatus, EventType } from "./types";

describe("ELD checksums", () => {
  it("eventDataCheck is 2 uppercase hex", () => {
    const v = eventDataCheck("1A4F11131041926061522142633.45-112.070120100");
    expect(v).toMatch(/^[0-9A-F]{2}$/);
  });

  it("eventDataCheck is deterministic", () => {
    expect(eventDataCheck("abc")).toBe(eventDataCheck("abc"));
  });

  it("lineDataCheck differs from eventDataCheck for same input", () => {
    const s = "hello";
    expect(lineDataCheck(s)).not.toBe(eventDataCheck(s));
  });

  it("fileDataCheck is 4 uppercase hex", () => {
    expect(fileDataCheck("some file body")).toMatch(/^[0-9A-F]{4}$/);
  });
});

describe("sealEvent", () => {
  it("produces 2-hex check values", () => {
    const e = sealEvent({
      eventSequenceId: "1A4F",
      eventRecordStatus: EventRecordStatus.Active,
      eventRecordOrigin: EventRecordOrigin.AutoByELD,
      eventType: EventType.DutyStatusChange,
      eventCode: 3,
      eventDate: "041926",
      eventTime: "061522",
      accumulatedVehicleMiles: 142,
      elapsedEngineHours: 6.4,
      eventLatitude: 33.45,
      eventLongitude: -112.07,
      distanceSinceLastValidCoords: 0,
      correspondingCmvOrderNumber: 1,
      userOrderNumber: 2,
      malfunctionIndicatorStatus: 0,
      dataDiagnosticEventIndicatorStatus: 0,
      malfDiagCode: null,
    });
    expect(e.eventDataCheckValue).toMatch(/^[0-9A-F]{2}$/);
    expect(e.lineDataCheckValue).toMatch(/^[0-9A-F]{2}$/);
  });
});

describe("generateDriverTelemetry", () => {
  const out = generateDriverTelemetry({
    driverId: "d1",
    truckId: "t1",
    cmvOrderNumber: 1,
    userOrderNumber: 1,
    startUtc: new Date("2026-04-19T12:00:00Z"),
    durationHours: 12,
    homeBase: { lat: 33.45, lon: -112.07 },
    route: [
      { lat: 33.45, lon: -112.07 },
      { lat: 32.22, lon: -110.97 },
      { lat: 33.45, lon: -112.07 },
    ],
  });

  it("emits at least 10 events for a 12-hour run", () => {
    expect(out.records.length).toBeGreaterThan(10);
  });

  it("first record is a Login (5/1)", () => {
    expect(out.records[0].eventType).toBe(5);
    expect(out.records[0].eventCode).toBe(1);
  });

  it("last record is a Logout (5/2)", () => {
    const last = out.records[out.records.length - 1];
    expect(last.eventType).toBe(5);
    expect(last.eventCode).toBe(2);
  });

  it("sequence ids are uppercase hex", () => {
    for (const r of out.records) expect(r.eventSequenceId).toMatch(/^[0-9A-F]{1,4}$/);
  });

  it("contains at least one intermediate log", () => {
    expect(out.records.some((r) => r.eventType === 2)).toBe(true);
  });
});

describe("sequence id wraps at FFFF", () => {
  const out = generateDriverTelemetry({
    driverId: "d1",
    truckId: "t1",
    cmvOrderNumber: 1,
    userOrderNumber: 1,
    startUtc: new Date("2026-04-19T12:00:00Z"),
    durationHours: 3,
    homeBase: { lat: 33.45, lon: -112.07 },
    route: [{ lat: 33.45, lon: -112.07 }, { lat: 33.5, lon: -112.1 }],
    startSequenceId: 0xfffe,
  });
  it("wraps around", () => {
    const ids = out.records.map((r) => parseInt(r.eventSequenceId, 16));
    expect(ids.some((v) => v <= 0x0010)).toBe(true);
  });
});

describe("assembleEldFile", () => {
  it("emits a FILECHECK line with 4-hex token", () => {
    const file = assembleEldFile({
      header: {
        eldRegistrationId: "XXXX",
        eldIdentifier: "DC100",
        eldMakeId: "DCFT",
        carrierName: "Rivera Freight",
        carrierUsdotNumber: "1984512",
        multidayBasisUsed: 8,
        timeZoneOffsetFromUtc: 7,
        dstInUse: 0,
        fileGenerationDate: "041926",
        fileGenerationTime: "070000",
      },
      users: [{
        userId: 1, firstName: "John", lastName: "Ramos", username: "jramos",
        licenseNumber: "D1234567", licenseState: "AZ", cycleHome: 7, isDriver: true,
      }],
      cmvs: [{ cmvOrderNumber: 1, powerUnitNo: "RF-01", vin: "1FUJGEDV4CLBX1234" }],
      events: [],
    });
    expect(file).toMatch(/FILECHECK,[0-9A-F]{4}\r$/);
  });

  it("escapes commas in names", () => {
    const file = assembleEldFile({
      header: {
        eldRegistrationId: "XXXX",
        eldIdentifier: "DC100",
        eldMakeId: "DCFT",
        carrierName: "Rivera, Freight",
        carrierUsdotNumber: "1984512",
        multidayBasisUsed: 7,
        timeZoneOffsetFromUtc: 7,
        dstInUse: 0,
        fileGenerationDate: "041926",
        fileGenerationTime: "070000",
      },
      users: [],
      cmvs: [],
      events: [],
    });
    expect(file.includes("Rivera; Freight")).toBe(true);
  });
});
