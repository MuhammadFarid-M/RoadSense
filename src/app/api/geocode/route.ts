import { z } from "zod";
import { ApiError, query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const schema = z.object({ q: z.string().min(2).max(200).optional(), lat: z.coerce.number().optional(), lng: z.coerce.number().optional() });

type Nominatim = { lat: string; lon: string; display_name: string; address?: Record<string, string> };
const shape = (n: Nominatim) => {
  const a = n.address ?? {};
  return {
    lat: Number(n.lat), lng: Number(n.lon), address: n.display_name,
    area: a.suburb ?? a.neighbourhood ?? a.village ?? a.road ?? null,
    city: a.city ?? a.town ?? a.county ?? a.state_district ?? null,
  };
};

/** Server-side proxy to a Nominatim-compatible geocoder (GEOCODER_URL). Keeps third-party calls off the browser. */
export const GET = route(async (req) => {
  await requireUser();
  const base = process.env.GEOCODER_URL?.replace(/\/$/, "");
  if (!base) throw new ApiError(501, "Address search is not configured. Pick the spot on the map or use GPS instead.");
  const { q, lat, lng } = query(req, schema);
  const url = q
    ? `${base}/search?format=jsonv2&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`
    : lat != null && lng != null ? `${base}/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}` : null;
  if (!url) throw new ApiError(400, "Provide q or lat & lng.");
  try {
    const r = await fetch(url, { headers: { "user-agent": "RoadSense/1.0" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    const list: Nominatim[] = Array.isArray(j) ? j : j && !j.error ? [j] : [];
    return { results: list.map(shape) };
  } catch {
    throw new ApiError(502, "The address service is unavailable right now. Use the map or GPS instead.");
  }
}, { limit: 30, bucket: "geocode" });
