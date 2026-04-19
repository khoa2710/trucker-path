"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export interface MapDriver {
  id: string;
  name: string;
  lat: number;
  lon: number;
  tone: "ok" | "warn" | "danger" | "neutral";
  powerUnitNo?: string;
}

export interface MapLoadPin {
  kind: "origin" | "dest";
  lat: number;
  lon: number;
  label: string;
}

export interface MapTruckStop {
  id: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
}

export interface FleetMapProps {
  drivers?: MapDriver[];
  loadPins?: MapLoadPin[];
  truckStops?: MapTruckStop[];
  polyline?: { lat: number; lon: number }[];
  center?: { lat: number; lon: number };
  zoom?: number;
  className?: string;
}

const TONE_COLOR: Record<MapDriver["tone"], string> = {
  ok: "#22c55e",
  warn: "#f59e0b",
  danger: "#ef4444",
  neutral: "#3b82f6",
};

// After map.remove() MapLibre nulls out its internal style; any call to
// getLayer / getSource / removeLayer will throw "Cannot read properties of
// undefined (reading 'getLayer')". Guard cleanups with this.
function isMapAlive(map: maplibregl.Map): boolean {
  try {
    return typeof map.getStyle === "function" && !!map.getStyle();
  } catch {
    return false;
  }
}

export function FleetMap({ drivers = [], loadPins = [], truckStops = [], polyline, center = { lat: 33.45, lon: -112.07 }, zoom = 5, className }: FleetMapProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: ref.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [center.lon, center.lat],
      zoom,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drivers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers: maplibregl.Marker[] = [];
    drivers.forEach((d) => {
      const el = document.createElement("div");
      el.style.cssText = `width:14px;height:14px;border-radius:50%;background:${TONE_COLOR[d.tone]};box-shadow:0 0 0 2px white, 0 0 10px ${TONE_COLOR[d.tone]}66;`;
      el.title = `${d.name}${d.powerUnitNo ? ` · ${d.powerUnitNo}` : ""}`;
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([d.lon, d.lat]).addTo(map));
    });
    return () => markers.forEach((m) => m.remove());
  }, [drivers]);

  // Load pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers: maplibregl.Marker[] = [];
    loadPins.forEach((p) => {
      const el = document.createElement("div");
      el.style.cssText = `font-size:11px;font-weight:600;padding:4px 8px;border-radius:4px;background:${p.kind === "origin" ? "#1d4ed8" : "#ef4444"};color:white;box-shadow:0 1px 2px rgba(0,0,0,0.25);`;
      el.textContent = `${p.kind === "origin" ? "●" : "▲"} ${p.label}`;
      markers.push(new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([p.lon, p.lat]).addTo(map));
    });
    return () => markers.forEach((m) => m.remove());
  }, [loadPins]);

  // Truck stops
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers: maplibregl.Marker[] = [];
    truckStops.forEach((s) => {
      const el = document.createElement("div");
      el.style.cssText = `width:8px;height:8px;border-radius:2px;background:#0ea5e9;box-shadow:0 0 0 1px white;`;
      el.title = `${s.name} — ${s.city}, ${s.state}`;
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(map));
    });
    return () => markers.forEach((m) => m.remove());
  }, [truckStops]);

  // Polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !polyline || polyline.length < 2) return;
    const id = "route-line";
    let cancelled = false;
    const apply = () => {
      if (cancelled || !isMapAlive(map)) return;
      try {
        if (map.getSource(id)) {
          (map.getSource(id) as maplibregl.GeoJSONSource).setData({
            type: "Feature", properties: {},
            geometry: { type: "LineString", coordinates: polyline.map((p) => [p.lon, p.lat]) },
          });
        } else {
          map.addSource(id, {
            type: "geojson",
            data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: polyline.map((p) => [p.lon, p.lat]) } },
          });
          map.addLayer({
            id, type: "line", source: id,
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": "#1d4ed8", "line-width": 3, "line-opacity": 0.85 },
          });
        }
      } catch {
        // Map was torn down between the style-loaded check and apply()
      }
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
    return () => {
      cancelled = true;
      if (!isMapAlive(map)) return;
      try {
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource(id)) map.removeSource(id);
      } catch {
        // Map was already removed; nothing to clean up.
      }
    };
  }, [polyline]);

  return <div ref={ref} className={className ?? "h-[420px] w-full overflow-hidden rounded-md border"} />;
}
