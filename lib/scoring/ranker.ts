// Candidate ranking.
//
// Primary sort key is **Net Contribution in USD** — the dollars this load
// drops to the bottom line after variable costs. This is the number a
// dispatcher defends to the owner at the end of the week.
//
//   netContributionUsd = rateTotal − (variableCpm × totalMiles)
//
// Soft factors (home time, proximity, tenure, deadhead, HOS cushion) only
// kick in as a tiebreaker when two candidates are within a small dollar
// band of each other. They are still *surfaced* on the explanation card so
// the dispatcher can see non-financial context.

import type { ScoreFactors } from "../types";

export interface ScoreWeights {
  marginPerMile: number;
  deadhead: number;
  hosFit: number;
  homeTimeFit: number;
  proximity: number;
  tenure: number;
}

export const DEFAULT_WEIGHTS: ScoreWeights = {
  marginPerMile: 0.35,
  deadhead: 0.2,
  hosFit: 0.15,
  homeTimeFit: 0.15,
  proximity: 0.1,
  tenure: 0.05,
};

/** Dollar band within which we fall back to soft-score tiebreaks. */
export const TIE_BAND_USD = 25;

export interface ScoreInputs {
  marginPerMile: number;
  deadheadMi: number;
  availableDriveHours: number;
  neededDriveHours: number;
  daysOverPreference: number;
  milesToOrigin: number;
  yearsOnFleet: number;
}

const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));

export function computeFactors(i: ScoreInputs): ScoreFactors {
  const marginPerMile = clamp((i.marginPerMile - 0.05) / 0.35);
  const deadhead = 1 - clamp(i.deadheadMi / 200);
  const hosFit = Math.min(i.availableDriveHours / Math.max(i.neededDriveHours, 0.01), 1.5) / 1.5;
  const homeTimeFit = i.daysOverPreference <= 0 ? 1 : Math.max(0, 1 - i.daysOverPreference / 3);
  const proximity = 1 - clamp(i.milesToOrigin / 500);
  const tenure = Math.min(i.yearsOnFleet / 10, 1);
  return { marginPerMile, deadhead, hosFit, homeTimeFit, proximity, tenure };
}

export function computeScore(factors: ScoreFactors, w: ScoreWeights = DEFAULT_WEIGHTS): number {
  const raw =
    factors.marginPerMile * w.marginPerMile +
    factors.deadhead * w.deadhead +
    factors.hosFit * w.hosFit +
    factors.homeTimeFit * w.homeTimeFit +
    factors.proximity * w.proximity +
    factors.tenure * w.tenure;
  return Math.round(raw * 1000) / 10;
}

export interface RankableCandidate {
  driverId: string;
  netContributionUsd: number;
  totalScore: number;
}

/**
 * Rank by Net Contribution $ first. Candidates within `tieBandUsd` of each
 * other fall back to the weighted soft score. Driver ID used as final
 * deterministic tiebreak so the top card never flickers on re-render.
 */
export function rankCandidates<T extends RankableCandidate>(items: T[], tieBandUsd = TIE_BAND_USD): T[] {
  return [...items].sort((a, b) => {
    const d = b.netContributionUsd - a.netContributionUsd;
    if (Math.abs(d) > tieBandUsd) return d;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.driverId.localeCompare(b.driverId);
  });
}

/** Legacy alias kept for any callers that imported `rankByScore` directly. */
export const rankByScore = rankCandidates;
