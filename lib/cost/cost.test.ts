import { describe, it, expect } from "vitest";
import { computeCPM, cpmFromProfile } from "./cpm";
import { rpmAllIn, rpmEffective } from "./rpm";
import { computeMarginPerMile } from "./margin";
import { computeNetContribution } from "./net";

describe("computeCPM", () => {
  const base = {
    fuelPricePerGal: 5.61,
    mpg: 6.5,
    driverPayPerMi: 0.62,
    driverBenefitsPerMi: 0.18,
    truckPaymentPerMi: 0.33,
    maintenancePerMi: 0.19,
    insurancePerMi: 0.11,
    tollsPerMi: 0.04,
    permitsTiresPerMi: 0.07,
    overheadPerMi: 0.18,
    deadheadRatio: 0,
    corridorCostIdx: 1.0,
  };

  it("benchmarks in the 2026 diesel-adjusted band ($2.00–$2.80/mi)", () => {
    // ATRI 2024 avg was $2.26/mi at ~$3.82 diesel. $5.61 diesel in April 2026
    // pushes the fuel wedge up ~$0.28/mi vs 2024, so $2.26 + $0.28 ≈ $2.54.
    // We budget ±$0.30 around that to accommodate the full MPG range.
    const r = computeCPM(base);
    expect(r.cpm).toBeGreaterThan(2.00);
    expect(r.cpm).toBeLessThan(2.80);
  });

  it("zero deadhead → zero deadhead penalty", () => {
    const r = computeCPM({ ...base, deadheadRatio: 0 });
    expect(r.breakdown.deadheadPenalty).toBe(0);
  });

  it("20% deadhead adds 20% of flexible costs", () => {
    const r = computeCPM({ ...base, deadheadRatio: 0.2 });
    const flexible = r.breakdown.fuel + r.breakdown.driverPay + r.breakdown.fixed;
    expect(r.breakdown.deadheadPenalty).toBeCloseTo(flexible * 0.2, 6);
  });

  it("corridor multiplier 1.12 bumps fuel cost 12%", () => {
    const baseline = computeCPM(base);
    const bumped = computeCPM({ ...base, corridorCostIdx: 1.12 });
    expect(bumped.breakdown.fuel).toBeCloseTo(baseline.breakdown.fuel * 1.12, 6);
  });

  it("higher MPG lowers CPM", () => {
    const worse = computeCPM({ ...base, mpg: 6.0 });
    const better = computeCPM({ ...base, mpg: 7.0 });
    expect(better.cpm).toBeLessThan(worse.cpm);
  });
});

describe("cpmFromProfile", () => {
  it("threads tolls + corridor through compute", () => {
    const r = cpmFromProfile(
      {
        mpg: 6.5,
        driverPayPerMi: 0.62,
        driverBenefitsPerMi: 0.18,
        truckPaymentPerMi: 0.33,
        maintenancePerMi: 0.19,
        insurancePerMi: 0.11,
        permitsTiresPerMi: 0.07,
        overheadPerMi: 0.18,
        deadheadRatio: 0.15,
      },
      { fuelPricePerGal: 5.61, tollsPerMi: 0.08, corridorCostIdx: 1.12 },
    );
    expect(r.cpm).toBeGreaterThan(2.2);
  });
});

describe("rpm", () => {
  it("rpmAllIn zero miles → 0", () => expect(rpmAllIn(100, 0)).toBe(0));
  it("rpmEffective includes deadhead in denom", () => {
    expect(rpmEffective(2850, 1066, 8)).toBeCloseTo(2850 / 1074, 6);
  });
});

describe("computeMarginPerMile", () => {
  it("positive margin on a $2.67/mi load at $2.40 cpm", () => {
    const r = computeMarginPerMile(2850, 1066, 8, 2.4);
    expect(r.margin).toBeGreaterThan(0.2);
  });
});

describe("variableCpm", () => {
  const base = {
    fuelPricePerGal: 5.61,
    mpg: 6.5,
    driverPayPerMi: 0.62,
    driverBenefitsPerMi: 0.18,
    truckPaymentPerMi: 0.33,
    maintenancePerMi: 0.19,
    insurancePerMi: 0.11,
    tollsPerMi: 0.04,
    permitsTiresPerMi: 0.07,
    overheadPerMi: 0.18,
    deadheadRatio: 0,
    corridorCostIdx: 1.0,
  };

  it("variableCpm excludes truck payment, insurance, permits, and overhead", () => {
    const r = computeCPM(base);
    const expected = r.breakdown.fuel + r.breakdown.driverPay + r.breakdown.variable;
    expect(r.variableCpm).toBeCloseTo(expected, 6);
  });

  it("variableCpm is always below all-in CPM", () => {
    const r = computeCPM({ ...base, deadheadRatio: 0.15 });
    expect(r.variableCpm).toBeLessThan(r.cpm);
  });

  it("variableCpm deadhead adjustment only loads variable buckets", () => {
    const zero = computeCPM({ ...base, deadheadRatio: 0 });
    const fifteen = computeCPM({ ...base, deadheadRatio: 0.15 });
    const variableBase = zero.breakdown.fuel + zero.breakdown.driverPay + zero.breakdown.variable;
    expect(fifteen.variableCpm).toBeCloseTo(variableBase * 1.15, 6);
  });
});

describe("computeNetContribution", () => {
  it("positive net on a paying lane (PHX→DAL style)", () => {
    const r = computeNetContribution({
      rateTotal: 2850,
      loadedMiles: 1066,
      deadheadMi: 8,
      variableCpm: 1.55,
    });
    expect(r.totalMiles).toBe(1074);
    expect(r.variableCostTotal).toBeCloseTo(1074 * 1.55, 6);
    expect(r.netContributionUsd).toBeCloseTo(2850 - 1074 * 1.55, 6);
    expect(r.netContributionUsd).toBeGreaterThan(0);
  });

  it("surfaces a negative contribution on an under-priced run", () => {
    const r = computeNetContribution({
      rateTotal: 800,
      loadedMiles: 500,
      deadheadMi: 120,
      variableCpm: 1.80,
    });
    expect(r.netContributionUsd).toBeLessThan(0);
  });

  it("deadhead miles dilute contribution per mile", () => {
    const noDh = computeNetContribution({ rateTotal: 2850, loadedMiles: 1066, deadheadMi: 0, variableCpm: 1.55 });
    const withDh = computeNetContribution({ rateTotal: 2850, loadedMiles: 1066, deadheadMi: 150, variableCpm: 1.55 });
    expect(withDh.contributionPerMile).toBeLessThan(noDh.contributionPerMile);
  });
});
