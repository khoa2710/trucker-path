import type { LatLng } from "../types";

export interface TruckStop {
  id: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
  parkingSpaces?: number;
  amenities?: string[]; // "shower" | "scale" | "restaurant" | ...
  dieselPricePerGal?: number;
}

export interface FuelStation extends TruckStop {
  dieselPricePerGal: number;
}

export interface WeighStation {
  id: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
  interstate: string;
}

export interface RouteRequest {
  waypoints: LatLng[];
  vehicle: {
    heightIn: number;
    weightLbs: number;
    lengthFt: number;
    axles: number;
    hazmat: boolean;
  };
}

export interface Route {
  totalMiles: number;
  totalMinutes: number;
  tollsUsd: number;
  corridors: string[]; // e.g. ["I-10-AZ", "I-40-NM"]
  polyline: LatLng[]; // simplified
}

export interface NavProAdapter {
  truckSafeRoute(req: RouteRequest): Promise<Route>;
  etaToPickup(driverLoc: LatLng, origin: LatLng): Promise<{ minutes: number; miles: number }>;
  nearbyTruckStops(loc: LatLng, radiusMi: number): Promise<TruckStop[]>;
  nearbyFuel(loc: LatLng, radiusMi: number): Promise<FuelStation[]>;
  nearbyWeighStations(loc: LatLng, radiusMi: number): Promise<WeighStation[]>;
  dieselPriceAt(placeId: string): Promise<number>;
  deepLinkForRoute(route: Route): string; // tp:// URL launcher
}
