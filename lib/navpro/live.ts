// INFERRED REST client — endpoints modeled on TruckerPathKit (iOS SDK).
// ⚠️ Confirm with partners@truckerpath.com before production use.
// This file is never imported in the default path; lib/navpro/index.ts
// only loads it when NAVPRO_MODE=live and NAVPRO_API_KEY is set.

import type { FuelStation, NavProAdapter, Route, RouteRequest, TruckStop, WeighStation } from "./adapter";
import type { LatLng } from "../types";
import { stubAdapter } from "./stub";

const BASE = "https://api.truckerpath.com/v1";

function authHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${process.env.NAVPRO_API_KEY}`,
    Accept: "application/json",
  };
}

async function jsonGet<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(`${BASE}${path}`, { headers: authHeaders() });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export const liveAdapter: NavProAdapter = {
  async truckSafeRoute(req: RouteRequest): Promise<Route> {
    try {
      const r = await fetch(`${BASE}/routing/route`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_profile: {
            height_in: req.vehicle.heightIn,
            weight_lbs: req.vehicle.weightLbs,
            length_ft: req.vehicle.lengthFt,
            axles: req.vehicle.axles,
            hazmat: req.vehicle.hazmat,
          },
          waypoints: req.waypoints.map((w) => ({ lat: w.lat, lon: w.lon })),
        }),
      });
      if (!r.ok) return stubAdapter.truckSafeRoute(req);
      const raw = (await r.json()) as any;
      return {
        totalMiles: raw.total_miles ?? 0,
        totalMinutes: raw.total_minutes ?? 0,
        tollsUsd: raw.tolls_usd ?? 0,
        corridors: raw.corridors ?? [],
        polyline: raw.polyline ?? req.waypoints,
      };
    } catch {
      return stubAdapter.truckSafeRoute(req);
    }
  },

  async etaToPickup(driverLoc: LatLng, origin: LatLng) {
    return stubAdapter.etaToPickup(driverLoc, origin);
  },

  async nearbyTruckStops(loc: LatLng, radiusMi: number): Promise<TruckStop[]> {
    const raw = await jsonGet<{ places: any[] }>(
      `/places/nearby?lat=${loc.lat}&lon=${loc.lon}&radius=${radiusMi}&type=truck_stop`,
    );
    if (!raw) return stubAdapter.nearbyTruckStops(loc, radiusMi);
    return raw.places.map((p) => ({
      id: p.id,
      name: p.name,
      city: p.city,
      state: p.state,
      lat: p.lat,
      lon: p.lon,
      parkingSpaces: p.parking_spaces,
      amenities: p.amenities,
      dieselPricePerGal: p.diesel_price,
    }));
  },

  async nearbyFuel(loc, radiusMi): Promise<FuelStation[]> {
    const raw = await jsonGet<{ places: any[] }>(
      `/places/nearby?lat=${loc.lat}&lon=${loc.lon}&radius=${radiusMi}&type=fuel`,
    );
    if (!raw) return stubAdapter.nearbyFuel(loc, radiusMi);
    return raw.places
      .filter((p) => typeof p.diesel_price === "number")
      .map((p) => ({
        id: p.id, name: p.name, city: p.city, state: p.state, lat: p.lat, lon: p.lon,
        dieselPricePerGal: p.diesel_price,
      }));
  },

  async nearbyWeighStations(loc, radiusMi): Promise<WeighStation[]> {
    return stubAdapter.nearbyWeighStations(loc, radiusMi);
  },

  async dieselPriceAt(placeId: string) {
    const raw = await jsonGet<{ price: number }>(`/fuel/prices?placeIDs[]=${placeId}`);
    return raw?.price ?? 5.61;
  },

  deepLinkForRoute(route) {
    return stubAdapter.deepLinkForRoute(route);
  },
};
