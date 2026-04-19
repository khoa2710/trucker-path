import type { ScoreFactors } from "../types";

const LABELS: Record<keyof ScoreFactors, string> = {
  marginPerMile: "margin per mile",
  deadhead: "low deadhead",
  hosFit: "HOS headroom",
  homeTimeFit: "home-time fit",
  proximity: "proximity to pickup",
  tenure: "tenure",
};

export interface ExplanationArgs {
  driverFirstName: string;
  factors: ScoreFactors;
  deadheadMi: number;
  marginPerMile: number;
  hoursOfCushion: number; // available - needed
  preferenceBreach: boolean;
  netContributionUsd?: number;
  contributionPerMile?: number;
}

/**
 * Build a one-sentence "why this driver wins" line plus a set of
 * factor highlights (top 2 positive + top 1 negative).
 */
export function buildExplanation(a: ExplanationArgs): { why: string; highlights: string[]; warnings: string[] } {
  const entries = (Object.entries(a.factors) as [keyof ScoreFactors, number][])
    .map(([k, v]) => ({ k, v }));
  const sorted = [...entries].sort((x, y) => y.v - x.v);
  const topPositives = sorted.slice(0, 2).map((e) => LABELS[e.k]);
  const worst = sorted[sorted.length - 1];
  const worstLabel = worst.v < 0.5 ? LABELS[worst.k] : null;

  const highlights: string[] = [];
  if (typeof a.netContributionUsd === "number" && a.netContributionUsd > 0) {
    highlights.push(`Nets $${Math.round(a.netContributionUsd)} after variable costs`);
  }
  if (typeof a.contributionPerMile === "number" && a.contributionPerMile > 0) {
    highlights.push(`$${a.contributionPerMile.toFixed(2)}/mi contribution`);
  }
  if (a.factors.deadhead >= 0.85) highlights.push(`${a.deadheadMi.toFixed(0)} mi deadhead — tight`);
  if (a.factors.hosFit >= 0.8) highlights.push(`HOS: ${a.hoursOfCushion.toFixed(1)}h cushion`);
  if (a.factors.homeTimeFit === 1) highlights.push("home-time preference satisfied");

  const warnings: string[] = [];
  if (a.preferenceBreach) warnings.push("Home-by-Friday preference at risk");
  if (a.factors.hosFit < 0.5) warnings.push("Tight HOS — may require a reset");
  if (a.factors.marginPerMile < 0.3) warnings.push("Thin margin — under $0.15/mi");

  const whyParts = [...topPositives];
  if (worstLabel) whyParts.push(`despite ${worstLabel}`);
  const why = `${a.driverFirstName} wins on ${whyParts.slice(0, 2).join(" and ")}${whyParts.length > 2 ? " " + whyParts[2] : ""}.`;

  return { why, highlights, warnings };
}
