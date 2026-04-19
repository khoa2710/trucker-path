// Deterministic local NavPro stub. No network, no credentials.
// Models: truck-safe routing = haversine × detour factor × corridor multiplier.

import type { FuelStation, NavProAdapter, Route, RouteRequest, TruckStop, WeighStation } from "./adapter";
import type { LatLng } from "../types";
import { haversineMi, TRUCK_DETOUR_FACTOR, driveMinutes } from "../geo";
import { CORRIDOR_INDEX, TRUCK_STOPS, WEIGH_STATIONS } from "./fixtures";

function corridorsForRoute(waypoints: LatLng[]): string[] {
  // Very coarse corridor tagger based on state-bounding boxes, purely for demo.
  const out: Set<string> = new Set();
  const midLat = waypoints.reduce((a, b) => a + b.lat, 0) / waypoints.length;
  const lons = waypoints.map((w) => w.lon);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);

  if (midLat > 32 && midLat < 34.5 && minLon < -109) out.add("I-10-AZ");
  if (midLat > 34.5 && midLat < 36 && minLon < -108 && maxLon > -115) out.add("I-40-AZ");
  if (midLat > 34.5 && midLat < 36 && minLon < -105 && maxLon > -110) out.add("I-40-NM");
  if (midLat > 34.5 && midLat < 36 && maxLon > -103) out.add("I-40-TX");
  if (midLat > 32 && midLat < 34 && maxLon > -98) out.add("I-20-TX");
  if (midLat > 33 && midLat < 37 && minLon < -117) out.add("I-5-CA");
  return [...out];
}

export const stubAdapter: NavProAdapter = {
  async truckSafeRoute(req: RouteRequest): Promise<Route> {
    const wp = req.waypoints;
    if (wp.length < 2) return { totalMiles: 0, totalMinutes: 0, tollsUsd: 0, corridors: [], polyline: [...wp] };
    let miles = 0;
    for (let i = 1; i < wp.length; i++) miles += haversineMi(wp[i - 1], wp[i]) * TRUCK_DETOUR_FACTOR;
    const corridors = corridorsForRoute(wp);
    const corridorMultiplier = corridors.reduce((acc, c) => Math.max(acc, CORRIDOR_INDEX[c] ?? 1.0), 1.0);
    miles = miles * 1.0; // distance itself doesn't change with corridor cost — only fuel
    void corridorMultiplier;
    const minutes = driveMinutes(miles);
    const tollsUsd = miles * 0.03 * (corridors.some((c) => c.includes("I-5")) ? 1.5 : 0.3);
    return { totalMiles: Math.round(miles * 10) / 10, totalMinutes: Math.round(minutes), tollsUsd: Math.round(tollsUsd * 100) / 100, corridors, polyline: [...wp] };
  },

  async etaToPickup(driverLoc: LatLng, origin: LatLng) {
    const miles = haversineMi(driverLoc, origin) * TRUCK_DETOUR_FACTOR;
    return { miles: Math.round(miles * 10) / 10, minutes: Math.round(driveMinutes(miles)) };
  },

  async nearbyTruckStops(loc: LatLng, radiusMi: number): Promise<TruckStop[]> {
    return TRUCK_STOPS.filter((s) => haversineMi({ lat: s.lat, lon: s.lon }, loc) <= radiusMi);
  },

  async nearbyFuel(loc: LatLng, radiusMi: number): Promise<FuelStation[]> {
    return (await this.nearbyTruckStops(loc, radiusMi))
      .filter((s): s is FuelStation => typeof s.dieselPricePerGal === "number");
  },

  async nearbyWeighStations(loc: LatLng, radiusMi: number): Promise<WeighStation[]> {
    return WEIGH_STATIONS.filter((s) => haversineMi({ lat: s.lat, lon: s.lon }, loc) <= radiusMi);
  },

  async dieselPriceAt(placeId: string) {
    const stop = TRUCK_STOPS.find((s) => s.id === placeId);
    return stop?.dieselPricePerGal ?? 5.61;
  },

  deepLinkForRoute(route: Route): string {
    if (route.polyline.length < 2) return "tp://route";
    const enc = route.polyline.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join("|");
    return `tp://route?waypoints=${encodeURIComponent(enc)}`;
  },
};
