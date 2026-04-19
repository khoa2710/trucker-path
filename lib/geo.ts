import type { LatLng } from "./types";

const EARTH_R_MI = 3958.7613;

export function haversineMi(a: LatLng, b: LatLng): number {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R_MI * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Truck-safe routing is always longer than great-circle. 1.08 is a reasonable
// factor for interstate-heavy routes in the southwest US based on empirical
// PC*Miler vs great-circle comparisons.
export const TRUCK_DETOUR_FACTOR = 1.08;

export function truckMilesBetween(a: LatLng, b: LatLng): number {
  return haversineMi(a, b) * TRUCK_DETOUR_FACTOR;
}

// Rough minutes to drive X miles assuming 55 mph average (interstate mix,
// 65-mph posted with stops). Hackathon-grade; a live router would supply this.
export function driveMinutes(miles: number, avgMph = 55): number {
  return (miles / avgMph) * 60;
}
