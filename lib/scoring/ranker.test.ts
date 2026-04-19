import { describe, it, expect } from "vitest";
import { computeFactors, computeScore, rankCandidates, rankByScore, DEFAULT_WEIGHTS, TIE_BAND_USD } from "./ranker";

const fresh = {
  marginPerMile: 0.25,
  deadheadMi: 20,
  availableDriveHours: 11,
  neededDriveHours: 8,
  daysOverPreference: 0,
  milesToOrigin: 20,
  yearsOnFleet: 8,
};

describe("computeFactors", () => {
  it("margin normalized to [0,1]", () => {
    const f = computeFactors({ ...fresh, marginPerMile: 0.4 });
    expect(f.marginPerMile).toBe(1);
  });
  it("200 mi deadhead → 0", () => {
    const f = computeFactors({ ...fresh, deadheadMi: 200 });
    expect(f.deadhead).toBe(0);
  });
  it("hosFit 1.0 when 50%+ cushion", () => {
    const f = computeFactors({ ...fresh, availableDriveHours: 12, neededDriveHours: 8 });
    expect(f.hosFit).toBe(1);
  });
  it("homeTimeFit drops 1/3 per day over", () => {
    const f = computeFactors({ ...fresh, daysOverPreference: 1 });
    expect(f.homeTimeFit).toBeCloseTo(2 / 3, 6);
  });
});

describe("ranking", () => {
  it("higher net contribution $ wins outright (even if soft score is lower)", () => {
    const a = { driverId: "a", netContributionUsd: 450, totalScore: 60 };
    const b = { driverId: "b", netContributionUsd: 200, totalScore: 95 };
    const ranked = rankCandidates([a, b]);
    expect(ranked[0].driverId).toBe("a");
  });

  it("within the $25 tie band, soft score decides", () => {
    const a = { driverId: "a", netContributionUsd: 400, totalScore: 70 };
    const b = { driverId: "b", netContributionUsd: 412, totalScore: 90 };
    const ranked = rankCandidates([a, b]);
    expect(ranked[0].driverId).toBe("b");
  });

  it("outside the tie band, soft score cannot rescue a weaker net $", () => {
    const a = { driverId: "a", netContributionUsd: 400, totalScore: 50 };
    const b = { driverId: "b", netContributionUsd: 500, totalScore: 70 };
    const ranked = rankCandidates([a, b]);
    expect(ranked[0].driverId).toBe("b");
  });

  it("home-time preference still shows up in soft score", () => {
    const prefOK = computeScore(computeFactors({ ...fresh, daysOverPreference: 0, yearsOnFleet: 2 }));
    const prefBreach = computeScore(computeFactors({ ...fresh, daysOverPreference: 3, yearsOnFleet: 10 }));
    expect(prefOK).toBeGreaterThan(prefBreach);
  });

  it("deterministic tie-break by driverId", () => {
    const a = { driverId: "b", netContributionUsd: 400, totalScore: 80 };
    const b = { driverId: "a", netContributionUsd: 400, totalScore: 80 };
    const ranked = rankByScore([a, b]);
    expect(ranked.map((r) => r.driverId)).toEqual(["a", "b"]);
  });

  it("tie-band constant stays at $25", () => {
    expect(TIE_BAND_USD).toBe(25);
  });

  it("score bounded [0, 100]", () => {
    const max = computeScore(computeFactors({
      marginPerMile: 1, deadheadMi: 0, availableDriveHours: 20, neededDriveHours: 8,
      daysOverPreference: 0, milesToOrigin: 0, yearsOnFleet: 20,
    }));
    expect(max).toBeLessThanOrEqual(100);
    expect(max).toBeGreaterThan(95);
  });
});

describe("DEFAULT_WEIGHTS", () => {
  it("sums to 1.0", () => {
    const sum = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 6);
  });
});
