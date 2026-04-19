// FMCSA Hours-of-Service clocks for property-carrying CMV drivers.
// Rules implemented (current, non-pilot):
//   • 11-hour driving limit after 10 consecutive hours off duty.
//   • 14-hour on-duty window after coming on duty following 10+ hours off.
//   • 30-minute break required after 8 cumulative hours of driving without
//     at least a 30-minute interruption of driving.
//   • 60-/70-hour cycle limit (7-day / 8-day).
//   • 34-hour restart to reset the cycle.
//   • Sleeper splits 7/3 and 8/2 only (no 2026 pilot 6/4 or 5/5).

export interface HosState {
  drivingSinceReset: number;     // 0..11
  onDutyWindowElapsed: number;   // 0..14
  drivingSinceLastBreak: number; // 0..8
  cycleHours: number;            // 0..cycleLimit
  cycleLimit: 60 | 70;
  adverseConditions?: boolean;
}

export interface HosFitResult {
  feasible: boolean;
  availableDriveHours: number;
  neededDriveHours: number;
  bottleneck: "11" | "14" | "8/30" | "cycle" | "none";
  hoursUntilNextBreak: number;
  cushion: number; // available - needed, clamped ≥ -neededDriveHours
}

export function availableDriveHours(s: HosState): number {
  const elevenLeft = 11 - s.drivingSinceReset;
  const fourteenLeft = 14 - s.onDutyWindowElapsed;
  const breakLeft = Math.max(0, 8 - s.drivingSinceLastBreak);
  const cycleLeft = s.cycleLimit - s.cycleHours;
  const adverse = s.adverseConditions ? 2 : 0;
  // Adverse-conditions exception (§395.1(b)(1)) extends the 11 and 14 by up to 2h.
  const candidates = [elevenLeft + adverse, fourteenLeft + adverse, breakLeft, cycleLeft];
  return Math.max(0, Math.min(...candidates));
}

export function identifyBottleneck(s: HosState): HosFitResult["bottleneck"] {
  const elevenLeft = 11 - s.drivingSinceReset;
  const fourteenLeft = 14 - s.onDutyWindowElapsed;
  const breakLeft = Math.max(0, 8 - s.drivingSinceLastBreak);
  const cycleLeft = s.cycleLimit - s.cycleHours;
  const min = Math.min(elevenLeft, fourteenLeft, breakLeft, cycleLeft);
  if (min === breakLeft && breakLeft <= 0.25) return "8/30";
  if (min === cycleLeft) return "cycle";
  if (min === fourteenLeft) return "14";
  if (min === elevenLeft) return "11";
  return "none";
}

export function hoursUntilBreakRequired(s: HosState): number {
  return Math.max(0, 8 - s.drivingSinceLastBreak);
}

/**
 * Can the driver legally complete a run requiring `neededDriveHours` of
 * drive time (plus an assumed 30-min pickup + 30-min drop), before `byUtc`?
 *
 * Coarse feasibility model for dispatch ranking (not an e-log audit):
 *   • Shift 1 uses the driver's current `availableDriveHours` (bottleneck
 *     of the 11/14/8-30/cycle clocks).
 *   • Each additional 10-hour off-duty reset unlocks another 11-hour shift.
 *   • Total clock time must fit inside `byUtc − nowUtc`.
 *   • Total driving must stay within the 60/70-hour cycle remaining.
 */
export function canCompleteRun(args: {
  state: HosState;
  neededDriveHours: number;
  byUtc: Date;
  nowUtc: Date;
  mandatoryTouchHours?: number; // pickup+drop float time; default 1.0h
}): HosFitResult {
  const { state, neededDriveHours, byUtc, nowUtc } = args;
  const mandatoryTouch = args.mandatoryTouchHours ?? 1.0;

  const avail = availableDriveHours(state);
  const hoursBudget = (byUtc.getTime() - nowUtc.getTime()) / 3_600_000;
  const cycleLeft = state.cycleLimit - state.cycleHours;
  const bottleneck = identifyBottleneck(state);
  const hoursUntilNextBreak = hoursUntilBreakRequired(state);

  // Model shift 1 + N additional 10-hour resets, each allowing up to 11h of
  // additional driving. Stop as soon as total driving covers the run.
  let remaining = neededDriveHours;
  let clockSpent = mandatoryTouch;
  let drivingDone = 0;

  const shift1 = Math.min(avail, remaining);
  drivingDone += shift1;
  clockSpent += shift1;
  remaining -= shift1;

  while (remaining > 1e-6) {
    clockSpent += 10; // 10-hour off-duty reset
    const shift = Math.min(11, remaining);
    drivingDone += shift;
    clockSpent += shift;
    remaining -= shift;
  }

  const fitsWithinBudget = clockSpent <= hoursBudget;
  const fitsWithinCycle = drivingDone <= cycleLeft;
  const feasible = fitsWithinBudget && fitsWithinCycle;

  return {
    feasible,
    availableDriveHours: avail,
    neededDriveHours,
    bottleneck: feasible
      ? "none"
      : !fitsWithinCycle
        ? "cycle"
        : bottleneck,
    hoursUntilNextBreak,
    cushion: avail - neededDriveHours,
  };
}

/** 34+ consecutive hours off duty restarts the 60/70-hr cycle. */
export function isOn34HourRestart(lastOffDutyStart: Date, nowUtc: Date): boolean {
  const hrs = (nowUtc.getTime() - lastOffDutyStart.getTime()) / 3_600_000;
  return hrs >= 34;
}

/** When will a driver exit 34-hr restart if they started at `offDutyStart`? */
export function restartClearsAt(offDutyStart: Date): Date {
  return new Date(offDutyStart.getTime() + 34 * 3_600_000);
}

export function formatClock(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}
