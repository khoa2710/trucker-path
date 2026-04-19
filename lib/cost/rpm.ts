/** Customer-facing RPM (rate per mile) — just rate / loaded miles. */
export function rpmAllIn(rateTotal: number, loadedMiles: number): number {
  return loadedMiles > 0 ? rateTotal / loadedMiles : 0;
}

/** Effective RPM seen by the fleet: includes deadhead in the denominator. */
export function rpmEffective(rateTotal: number, loadedMiles: number, deadheadMi: number): number {
  const total = loadedMiles + deadheadMi;
  return total > 0 ? rateTotal / total : 0;
}
