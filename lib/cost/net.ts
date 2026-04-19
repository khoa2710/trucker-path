// Net Contribution — the primary decision number for accepting a broker load.
//
// Net Contribution ($) = Rate − (Variable CPM × Total Miles)
//
// Why variable, not all-in CPM?
//   Fixed costs (truck payment, insurance, permits, overhead) accrue whether
//   the truck rolls or sits. For the "should I take this load?" decision,
//   only variable costs should be netted against revenue — that's classical
//   contribution-margin accounting. An all-in CPM number double-counts fixed
//   costs that the fleet is already paying.
//
// Total Miles includes deadhead because the driver burns fuel and hours
// getting to the origin even on empty miles.

export interface NetContributionInputs {
  rateTotal: number;
  loadedMiles: number;
  deadheadMi: number;
  variableCpm: number;
}

export interface NetContributionResult {
  totalMiles: number;
  variableCostTotal: number;
  netContributionUsd: number;
  contributionPerMile: number; // net / total miles, for sanity
}

export function computeNetContribution(i: NetContributionInputs): NetContributionResult {
  const totalMiles = i.loadedMiles + i.deadheadMi;
  const variableCostTotal = i.variableCpm * totalMiles;
  const netContributionUsd = i.rateTotal - variableCostTotal;
  const contributionPerMile = totalMiles > 0 ? netContributionUsd / totalMiles : 0;
  return { totalMiles, variableCostTotal, netContributionUsd, contributionPerMile };
}
