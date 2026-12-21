"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class ApiClientError extends Error {
  constructor(message: string, public status: number, public data?: Record<string, unknown>) { super(message); }
}

export async function api<T = unknown>(url: string, init: Omit<RequestInit, "body"> & { json?: unknown; form?: FormData } = {}): Promise<T> {
  const { json, form, ...rest } = init;
  const res = await fetch(url, {
    ...rest, credentials: "same-origin",
    headers: json !== undefined ? { "content-type": "application/json", ...rest.headers } : rest.headers,
    body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined" && !location.pathname.startsWith("/login")) location.href = "/login";
  if (!res.ok) throw new ApiClientError((data as { error?: string }).error ?? "Request failed", res.status, data);
  return data as T;
}

/** Fetches `url` (null = skip). Re-fetches when url changes; stale responses are ignored. */
export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!url) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const d = await api<T>(url);
      if (id === seq.current) { setData(d); setError(null); }
    } catch (e) {
      if (id === seq.current) setError((e as Error).message);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [url]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

export function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export type AppConfig = {
  map: { lat: number; lng: number; zoom: number; tileUrl: string; attribution: string };
  integrations: { detection: boolean; routing: boolean; geocoding: boolean; email: boolean; departmentWebhook: boolean };
  severity: { highMinCm: number; mediumMinCm: number }; proximityOptionsM: number[]; maxUploadMb: number;
};
let cfg: Promise<AppConfig> | null = null;
export const loadConfig = () => (cfg ??= api<AppConfig>("/api/config"));
export function useConfig() {
  const [c, setC] = useState<AppConfig | null>(null);
  useEffect(() => { loadConfig().then(setC).catch(() => { cfg = null; }); }, []);
  return c;
}

export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const fmtDateTime = (d: string | Date) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export function timeAgo(d: string | Date) {
  const s = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24); return days < 30 ? `${days} d ago` : fmtDate(d);
}
export const toLocalInput = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** Browser GPS wrapper — only ever called from an explicit user action (permission is requested then). */
export function getPosition(): Promise<{ lat: number; lng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Your browser does not support GPS location."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1 ? "Location permission was denied. Pick the spot on the map or enter an address instead." : "Could not determine your location. Pick it on the map instead.")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    );
  });
}

/**
 * Downscales large photos in the browser (longest side 1600 px, JPEG ~82%) so multi-photo uploads stay
 * well under hosting request-size limits. Falls back to the original file if anything fails.
 */
export async function shrinkImage(file: File, maxSide = 1600): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 400 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return file; }
}
