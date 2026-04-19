import type { TruckStop, WeighStation } from "./adapter";

// Deterministic demo fixtures (AZ/NM/TX/CA corridors relevant to Rivera Freight).
export const TRUCK_STOPS: TruckStop[] = [
  { id: "ts-phx-tt", name: "TA Phoenix", city: "Phoenix", state: "AZ", lat: 33.42, lon: -112.11, parkingSpaces: 220, amenities: ["shower", "scale", "restaurant"], dieselPricePerGal: 5.49 },
  { id: "ts-tolleson", name: "Love's Tolleson", city: "Tolleson", state: "AZ", lat: 33.43, lon: -112.24, parkingSpaces: 140, amenities: ["shower", "scale"], dieselPricePerGal: 5.42 },
  { id: "ts-casa-grande", name: "Pilot Casa Grande", city: "Casa Grande", state: "AZ", lat: 32.88, lon: -111.76, parkingSpaces: 180, amenities: ["shower", "restaurant"], dieselPricePerGal: 5.55 },
  { id: "ts-tucson", name: "TA Tucson", city: "Tucson", state: "AZ", lat: 32.09, lon: -110.71, parkingSpaces: 160, amenities: ["shower", "scale"], dieselPricePerGal: 5.48 },
  { id: "ts-gallup-nm", name: "Pilot Gallup", city: "Gallup", state: "NM", lat: 35.52, lon: -108.74, parkingSpaces: 120, amenities: ["shower"], dieselPricePerGal: 5.89 },
  { id: "ts-holbrook", name: "TA Holbrook", city: "Holbrook", state: "AZ", lat: 34.90, lon: -110.17, parkingSpaces: 95, amenities: ["shower"], dieselPricePerGal: 5.84 },
  { id: "ts-albuquerque", name: "Flying J Albuquerque", city: "Albuquerque", state: "NM", lat: 35.11, lon: -106.58, parkingSpaces: 175, amenities: ["shower", "scale"], dieselPricePerGal: 5.62 },
  { id: "ts-amarillo", name: "TA Amarillo", city: "Amarillo", state: "TX", lat: 35.20, lon: -101.92, parkingSpaces: 240, amenities: ["shower", "scale", "restaurant"], dieselPricePerGal: 5.31 },
  { id: "ts-okc", name: "Love's OKC", city: "Oklahoma City", state: "OK", lat: 35.47, lon: -97.52, parkingSpaces: 130, amenities: ["shower", "scale"], dieselPricePerGal: 5.22 },
  { id: "ts-dallas", name: "Petro Dallas", city: "Dallas", state: "TX", lat: 32.78, lon: -96.80, parkingSpaces: 260, amenities: ["shower", "scale", "restaurant"], dieselPricePerGal: 5.18 },
  { id: "ts-barstow", name: "TA Barstow", city: "Barstow", state: "CA", lat: 34.89, lon: -117.02, parkingSpaces: 180, amenities: ["shower", "scale"], dieselPricePerGal: 6.02 },
  { id: "ts-ontario", name: "Love's Ontario", city: "Ontario", state: "CA", lat: 34.07, lon: -117.65, parkingSpaces: 155, amenities: ["shower"], dieselPricePerGal: 6.08 },
  { id: "ts-lax-commerce", name: "Pilot Commerce", city: "Commerce", state: "CA", lat: 34.00, lon: -118.16, parkingSpaces: 90, amenities: ["shower"], dieselPricePerGal: 6.15 },
  { id: "ts-flagstaff", name: "Flying J Flagstaff", city: "Flagstaff", state: "AZ", lat: 35.18, lon: -111.65, parkingSpaces: 140, amenities: ["shower", "scale"], dieselPricePerGal: 5.71 },
  { id: "ts-fresno", name: "TA Fresno", city: "Fresno", state: "CA", lat: 36.74, lon: -119.79, parkingSpaces: 170, amenities: ["shower", "scale"], dieselPricePerGal: 5.97 },
];

export const WEIGH_STATIONS: WeighStation[] = [
  { id: "ws-i10-quartzsite", city: "Quartzsite", state: "AZ", lat: 33.67, lon: -114.21, interstate: "I-10" },
  { id: "ws-i40-lupton", city: "Lupton", state: "AZ", lat: 35.35, lon: -109.05, interstate: "I-40" },
  { id: "ws-i40-gallup", city: "Gallup", state: "NM", lat: 35.53, lon: -108.75, interstate: "I-40" },
  { id: "ws-i40-tucumcari", city: "Tucumcari", state: "NM", lat: 35.17, lon: -103.73, interstate: "I-40" },
  { id: "ws-i20-kent", city: "Kent", state: "TX", lat: 31.07, lon: -104.24, interstate: "I-20" },
  { id: "ws-i5-needles", city: "Needles", state: "CA", lat: 34.84, lon: -114.61, interstate: "I-40" },
];

// Corridor cost indices — where HOS-forced stops land drivers at expensive fuel.
// I-40 through NM is notoriously ~$0.30 over national average in spring 2026.
export const CORRIDOR_INDEX: Record<string, number> = {
  "I-10-AZ": 1.0,
  "I-10-NM": 1.04,
  "I-40-AZ": 1.06,
  "I-40-NM": 1.12, // Gallup/Holbrook diesel premium
  "I-40-TX": 1.02,
  "I-40-OK": 0.98,
  "I-20-TX": 1.00,
  "I-5-CA": 1.08,
  "I-8-CA": 1.05,
  "I-15-CA": 1.06,
};

export function cityCoords(city: string, state: string): { lat: number; lon: number } | null {
  const key = `${city.toLowerCase()},${state.toLowerCase()}`;
  const m: Record<string, { lat: number; lon: number }> = {
    "phoenix,az": { lat: 33.45, lon: -112.07 },
    "tempe,az": { lat: 33.43, lon: -111.94 },
    "tucson,az": { lat: 32.22, lon: -110.97 },
    "flagstaff,az": { lat: 35.20, lon: -111.65 },
    "gilbert,az": { lat: 33.35, lon: -111.79 },
    "fresno,ca": { lat: 36.74, lon: -119.79 },
    "albuquerque,nm": { lat: 35.08, lon: -106.65 },
    "los angeles,ca": { lat: 34.05, lon: -118.24 },
    "dallas,tx": { lat: 32.78, lon: -96.80 },
    "oklahoma city,ok": { lat: 35.47, lon: -97.52 },
    "amarillo,tx": { lat: 35.20, lon: -101.83 },
    "el paso,tx": { lat: 31.76, lon: -106.49 },
    "san diego,ca": { lat: 32.72, lon: -117.16 },
    "las vegas,nv": { lat: 36.17, lon: -115.14 },
    "denver,co": { lat: 39.74, lon: -104.99 },
    "salt lake city,ut": { lat: 40.76, lon: -111.89 },
    "san francisco,ca": { lat: 37.77, lon: -122.42 },
    "reno,nv": { lat: 39.53, lon: -119.81 },
    "kingman,az": { lat: 35.19, lon: -114.05 },
    "lubbock,tx": { lat: 33.58, lon: -101.86 },
  };
  return m[key] ?? null;
}
