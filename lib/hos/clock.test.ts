import { describe, it, expect } from "vitest";
import {
  availableDriveHours,
  canCompleteRun,
  identifyBottleneck,
  hoursUntilBreakRequired,
  isOn34HourRestart,
  restartClearsAt,
  type HosState,
} from "./clock";

const fresh: HosState = {
  drivingSinceReset: 0,
  onDutyWindowElapsed: 0,
  drivingSinceLastBreak: 0,
  cycleHours: 0,
  cycleLimit: 70,
};

describe("availableDriveHours", () => {
  it("fresh driver has 8 hours (8/30 break cap)", () => {
    expect(availableDriveHours(fresh)).toBe(8);
  });

  it("after 5h driving, 5h window, 5h break-clock, 5h cycle — cap is 3h on break", () => {
    const s: HosState = { ...fresh, drivingSinceReset: 5, onDutyWindowElapsed: 5, drivingSinceLastBreak: 5, cycleHours: 5 };
    expect(availableDriveHours(s)).toBe(3);
  });

  it("exhausted cycle → 0 hours", () => {
    expect(availableDriveHours({ ...fresh, cycleHours: 70 })).toBe(0);
  });

  it("adverse conditions grants +2h", () => {
    const s: HosState = { ...fresh, drivingSinceReset: 10, onDutyWindowElapsed: 10, drivingSinceLastBreak: 4, adverseConditions: true };
    // 11-10+2=3, 14-10+2=6, 8-4=4, cycle 70 → min 3
    expect(availableDriveHours(s)).toBe(3);
  });
});

describe("identifyBottleneck", () => {
  it("flags cycle bottleneck first when min", () => {
    expect(identifyBottleneck({ ...fresh, cycleHours: 69 })).toBe("cycle");
  });
  it("flags 14-hour window when exhausted", () => {
    expect(identifyBottleneck({ ...fresh, onDutyWindowElapsed: 13.5 })).toBe("14");
  });
  it("flags 11-hour drive when exhausted", () => {
    expect(identifyBottleneck({ ...fresh, drivingSinceReset: 10.9, onDutyWindowElapsed: 11 })).toBe("11");
  });
  it("flags break when used ≥7.8h", () => {
    expect(identifyBottleneck({ ...fresh, drivingSinceLastBreak: 7.85 })).toBe("8/30");
  });
});

describe("canCompleteRun", () => {
  const now = new Date("2026-04-20T14:00:00Z");

  it("short run fits within current shift", () => {
    const r = canCompleteRun({
      state: fresh,
      neededDriveHours: 5,
      byUtc: new Date("2026-04-20T22:00:00Z"),
      nowUtc: now,
    });
    expect(r.feasible).toBe(true);
  });

  it("long run requires a reset and fits when budget allows", () => {
    const r = canCompleteRun({
      state: { ...fresh, drivingSinceLastBreak: 0, drivingSinceReset: 7, onDutyWindowElapsed: 7 },
      neededDriveHours: 9,
      byUtc: new Date("2026-04-22T14:00:00Z"), // 48h budget
      nowUtc: now,
    });
    expect(r.feasible).toBe(true);
  });

  it("infeasible when deliver-by too close", () => {
    const r = canCompleteRun({
      state: fresh,
      neededDriveHours: 11,
      byUtc: new Date("2026-04-20T18:00:00Z"), // 4h budget
      nowUtc: now,
    });
    expect(r.feasible).toBe(false);
  });
});

describe("34-hour restart", () => {
  it("34h off duty → restart cleared", () => {
    const off = new Date("2026-04-18T00:00:00Z");
    expect(isOn34HourRestart(off, new Date("2026-04-19T10:00:00Z"))).toBe(true);
  });

  it("33h off duty → not yet", () => {
    const off = new Date("2026-04-18T00:00:00Z");
    expect(isOn34HourRestart(off, new Date("2026-04-19T08:00:00Z"))).toBe(false);
  });

  it("restartClearsAt returns +34h", () => {
    const off = new Date("2026-04-18T00:00:00Z");
    expect(restartClearsAt(off).toISOString()).toBe("2026-04-19T10:00:00.000Z");
  });
});

describe("hoursUntilBreakRequired", () => {
  it("returns 8 for fresh", () => expect(hoursUntilBreakRequired(fresh)).toBe(8));
  it("returns 0 when exhausted", () => expect(hoursUntilBreakRequired({ ...fresh, drivingSinceLastBreak: 8.5 })).toBe(0));
});
