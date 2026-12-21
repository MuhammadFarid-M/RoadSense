"use client";
import L from "leaflet";
import { useEffect, useMemo } from "react";
import { Circle, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents, ZoomControl } from "react-leaflet";
import { SEVERITY_META } from "@/lib/severity";
import type { AppConfig } from "@/lib/client";

export type MapReport = { id: string; code: string | null; severity: "HIGH" | "MEDIUM" | "LOW"; status: string; location: { latitude: number; longitude: number } };
export type RouteLine = { id: string; line: [number, number][]; color: string; weight?: number; dashed?: boolean };

const iconCache = new Map<string, L.DivIcon>();
function pin(color: string, selected: boolean) {
  const key = color + selected;
  if (!iconCache.has(key)) {
    const s = selected ? 44 : 34;
    iconCache.set(key, L.divIcon({
      className: "rs-marker", iconSize: [s, s], iconAnchor: [s / 2, s],
      html: `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><path d="M16 1C9.4 1 4.5 6 4.5 12.4c0 8.2 11.5 18.6 11.5 18.6s11.5-10.4 11.5-18.6C27.5 6 22.6 1 16 1z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="16" cy="12.5" r="4.6" fill="#fff"/></svg>`,
    }));
  }
  return iconCache.get(key)!;
}
const userIcon = L.divIcon({ className: "rs-marker", iconSize: [22, 22], iconAnchor: [11, 11], html: `<div style="width:22px;height:22px;border-radius:50%;background:#0759A8;border:4px solid #fff;box-shadow:0 0 0 6px rgba(7,89,168,.25)"></div>` });
const pickIcon = L.divIcon({ className: "rs-marker", iconSize: [38, 38], iconAnchor: [19, 38], html: `<svg width="38" height="38" viewBox="0 0 32 32"><path d="M16 1C9.4 1 4.5 6 4.5 12.4c0 8.2 11.5 18.6 11.5 18.6s11.5-10.4 11.5-18.6C27.5 6 22.6 1 16 1z" fill="#092C50" stroke="#fff" stroke-width="2"/><circle cx="16" cy="12.5" r="4.6" fill="#fff"/></svg>` });

function Fly({ target }: { target?: { lat: number; lng: number; zoom?: number; nonce?: number } | null }) {
  const map = useMap();
  useEffect(() => { if (target) map.flyTo([target.lat, target.lng], target.zoom ?? Math.max(map.getZoom(), 16), { duration: 0.8 }); }, [target?.lat, target?.lng, target?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
function FitBounds({ line }: { line?: [number, number][] }) {
  const map = useMap();
  useEffect(() => { if (line && line.length > 1) map.fitBounds(L.latLngBounds(line), { padding: [40, 40] }); }, [line, map]);
  return null;
}
function Clicks({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function MapView({
  config, reports = [], selectedId, onSelect, user, fly, pick, onPick, routes = [], fitLine, radiusM, className = "h-full w-full", zoomControl = true, hazardPoints = [],
}: {
  config: AppConfig["map"]; reports?: MapReport[]; selectedId?: string | null; onSelect?: (id: string) => void; user?: { lat: number; lng: number } | null;
  fly?: { lat: number; lng: number; zoom?: number; nonce?: number } | null; pick?: { lat: number; lng: number } | null; onPick?: (lat: number, lng: number) => void;
  routes?: RouteLine[]; fitLine?: [number, number][]; radiusM?: number; className?: string; zoomControl?: boolean; hazardPoints?: { id: string; lat: number; lng: number }[];
}) {
  const center = useMemo<[number, number]>(() => [pick?.lat ?? config.lat, pick?.lng ?? config.lng], []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MapContainer center={center} zoom={config.zoom} zoomControl={false} className={className} scrollWheelZoom>
      <TileLayer url={config.tileUrl} attribution={config.attribution} maxZoom={19} />
      {zoomControl && <ZoomControl position="bottomright" />}
      {reports.map((r) => (
        <Marker key={r.id} position={[r.location.latitude, r.location.longitude]} icon={pin(SEVERITY_META[r.severity].color, r.id === selectedId)}
          zIndexOffset={r.id === selectedId ? 1000 : SEVERITY_META[r.severity].rank * 10} eventHandlers={{ click: () => onSelect?.(r.id) }} title={r.code ?? undefined} />
      ))}
      {hazardPoints.map((h) => <Circle key={h.id} center={[h.lat, h.lng]} radius={14} pathOptions={{ color: "#DC2626", weight: 2, fillOpacity: 0.3 }} />)}
      {routes.map((r) => <Polyline key={r.id} positions={r.line} pathOptions={{ color: r.color, weight: r.weight ?? 6, opacity: 0.85, dashArray: r.dashed ? "8 10" : undefined }} />)}
      {user && <><Marker position={[user.lat, user.lng]} icon={userIcon} interactive={false} zIndexOffset={2000} />
        {radiusM && <Circle center={[user.lat, user.lng]} radius={radiusM} pathOptions={{ color: "#0759A8", weight: 1.5, fillOpacity: 0.06 }} />}</>}
      {pick && <Marker position={[pick.lat, pick.lng]} icon={pickIcon} />}
      {onPick && <Clicks onPick={onPick} />}
      <Fly target={fly} />
      <FitBounds line={fitLine} />
    </MapContainer>
  );
}
