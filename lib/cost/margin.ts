import { rpmEffective } from "./rpm";

export interface MarginResult {
  rpm: number;
  cpm: number;
  margin: number;
}

export function computeMarginPerMile(
  rateTotal: number,
  loadedMi: number,
  deadheadMi: number,
  cpm: number,
): MarginResult {
  const rpm = rpmEffective(rateTotal, loadedMi, deadheadMi);
  return { rpm, cpm, margin: rpm - cpm };
}
