// Cost-per-mile (CPM) engine.
// Calibrated against ATRI 2024 averages ($2.26/mi industry) and April 2026
// #2 diesel prices ($5.61/gal US avg).

export interface CPMInputs {
  fuelPricePerGal: number;
  mpg: number;
  driverPayPerMi: number;
  driverBenefitsPerMi: number;
  truckPaymentPerMi: number;
  maintenancePerMi: number;
  insurancePerMi: number;
  tollsPerMi: number;
  permitsTiresPerMi: number;
  overheadPerMi: number;
  deadheadRatio: number; // 0.15 = 15%
  corridorCostIdx: number; // 1.0 baseline, >1 expensive corridor
}

export interface CPMBreakdown {
  fuel: number;
  driverPay: number; // wages + benefits
  fixed: number; // truck payment + insurance + permits/tires
  variable: number; // maintenance + tolls
  overhead: number;
  deadheadPenalty: number;
}

export interface CPMResult {
  cpm: number;
  breakdown: CPMBreakdown;
  /**
   * Variable-only CPM — fuel + driver pay + maintenance + tolls (+ deadhead
   * penalty on the same buckets). Used for per-load Net Contribution
   * because fixed costs (truck payment, insurance, permits, overhead) are
   * period costs that accrue whether this load runs or not.
   * This is the number that matters when saying "yes/no" to a broker.
   */
  variableCpm: number;
}

export function computeCPM(i: CPMInputs): CPMResult {
  const fuel = (i.fuelPricePerGal / i.mpg) * i.corridorCostIdx;
  const driverPay = i.driverPayPerMi + i.driverBenefitsPerMi;
  const fixed = i.truckPaymentPerMi + i.insurancePerMi + i.permitsTiresPerMi;
  const variable = i.maintenancePerMi + i.tollsPerMi;
  const overhead = i.overheadPerMi;
  // Empty miles earn $0 but still burn fuel, driver time, and fixed costs.
  const deadheadPenalty = (fuel + driverPay + fixed) * i.deadheadRatio;
  const base = fuel + driverPay + fixed + variable + overhead;
  // Variable-only: exclude fixed + overhead. Deadhead on variable buckets only.
  const variableBase = fuel + driverPay + variable;
  const variableDeadhead = (fuel + driverPay + variable) * i.deadheadRatio;
  const variableCpm = variableBase + variableDeadhead;
  return {
    cpm: base + deadheadPenalty,
    variableCpm,
    breakdown: { fuel, driverPay, fixed, variable, overhead, deadheadPenalty },
  };
}

/**
 * Convenience: derive CPM inputs from a driver+truck pair using sensible
 * defaults. The caller supplies per-load tolls and corridor index.
 */
export interface DriverTruckCostProfile {
  mpg: number;
  driverPayPerMi: number;
  driverBenefitsPerMi: number;
  truckPaymentPerMi: number;
  maintenancePerMi: number;
  insurancePerMi: number;
  permitsTiresPerMi: number;
  overheadPerMi: number;
  deadheadRatio: number;
}

export function cpmFromProfile(
  p: DriverTruckCostProfile,
  opts: { fuelPricePerGal: number; tollsPerMi?: number; corridorCostIdx?: number },
): CPMResult {
  return computeCPM({
    ...p,
    fuelPricePerGal: opts.fuelPricePerGal,
    tollsPerMi: opts.tollsPerMi ?? 0,
    corridorCostIdx: opts.corridorCostIdx ?? 1.0,
  });
}
