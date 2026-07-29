"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  ZoomControl,
  Marker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Stop } from "@/types/route";
import { stopToLatLng } from "@/types/route";

const DEFAULT_CENTER: [number, number] = [40.4168, -3.7038];
const DEFAULT_ZOOM = 13;

export type MapVehicle = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  updated_at?: string;
};

type RouteMapProps = {
  className?: string;
  stops?: Stop[];
  vehicles?: MapVehicle[];
  selectedStopId?: string | null;
  onSelectStop?: (id: string) => void;
  fitKey?: string | number;
};

function createNumberIcon(
  n: number,
  options: { done: boolean; selected: boolean },
) {
  const bg = options.done
    ? "#64748b"
    : options.selected
      ? "#046bd2"
      : "#045cb4";
  const ring = options.selected
    ? "0 0 0 3px rgba(4,107,210,0.35)"
    : "0 1px 4px rgba(0,0,0,0.35)";

  return L.divIcon({
    className: "gravi-marker",
    html: `<div style="
      width:36px;height:36px;border-radius:9999px;
      background:${bg};color:#fff;font-weight:700;font-size:14px;
      display:flex;align-items:center;justify-content:center;
      box-shadow:${ring};border:2px solid #fff;
      ${options.done ? "opacity:0.75;" : ""}
    ">${n}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function createVehicleIcon(label: string) {
  const short = label.slice(0, 3).toUpperCase();
  return L.divIcon({
    className: "gravi-marker",
    html: `<div style="
      min-width:40px;height:28px;padding:0 8px;border-radius:8px;
      background:#1e293b;color:#fff;font-weight:700;font-size:11px;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 1px 4px rgba(0,0,0,0.4);border:2px solid #fbbf24;
    ">${short}</div>`,
    iconSize: [40, 28],
    iconAnchor: [20, 14],
  });
}

function FitBounds({
  stops,
  vehicles,
  fitKey,
}: {
  stops: Stop[];
  vehicles: MapVehicle[];
  fitKey?: string | number;
}) {
  const map = useMap();

  useEffect(() => {
    const points: [number, number][] = [
      ...stops.map((s) => [s.lat, s.lng] as [number, number]),
      ...vehicles.map((v) => [v.lat, v.lng] as [number, number]),
    ];
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 15, { animate: true });
      return;
    }
    map.fitBounds(L.latLngBounds(points), {
      padding: [48, 48],
      maxZoom: 15,
      animate: true,
    });
  }, [map, stops, vehicles, fitKey]);

  return null;
}

export default function RouteMap({
  className = "h-full w-full",
  stops = [],
  vehicles = [],
  selectedStopId = null,
  onSelectStop,
  fitKey,
}: RouteMapProps) {
  const pendingLine = stops.filter((s) => !s.done).map(stopToLatLng);
  const allLine = stops.map(stopToLatLng);

  return (
    <MapContainer
      center={DEFAULT_CENTER}
      zoom={DEFAULT_ZOOM}
      className={className}
      zoomControl={false}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />
      <FitBounds stops={stops} vehicles={vehicles} fitKey={fitKey} />

      {allLine.length >= 2 && (
        <Polyline
          positions={allLine}
          pathOptions={{
            color: "#93c5fd",
            weight: 5,
            opacity: 0.7,
            dashArray: "8 10",
          }}
        />
      )}
      {pendingLine.length >= 2 && (
        <Polyline
          positions={pendingLine}
          pathOptions={{ color: "#046bd2", weight: 4, opacity: 0.9 }}
        />
      )}

      {stops.map((stop, index) => (
        <Marker
          key={stop.id}
          position={[stop.lat, stop.lng]}
          icon={createNumberIcon(index + 1, {
            done: stop.done,
            selected: stop.id === selectedStopId,
          })}
          eventHandlers={{
            click: () => onSelectStop?.(stop.id),
          }}
        />
      ))}

      {vehicles.map((vehicle) => (
        <Marker
          key={vehicle.id}
          position={[vehicle.lat, vehicle.lng]}
          icon={createVehicleIcon(vehicle.name)}
        >
          <Popup>
            <strong>{vehicle.name}</strong>
            {vehicle.updated_at && (
              <div style={{ fontSize: 12, marginTop: 4 }}>
                Actualizado: {new Date(vehicle.updated_at).toLocaleTimeString()}
              </div>
            )}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
