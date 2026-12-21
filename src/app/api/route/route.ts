import { z } from "zod";
import { ApiError, body, route as apiRoute } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { publicWhere } from "@/lib/report-queries";
import { scoreRoute, SEVERITY_WEIGHT, type LatLng } from "@/lib/routing";

const pt = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const schema = z.object({ from: pt, to: pt });

/**
 * Asks an OSRM-compatible service (ROUTING_URL) for alternative driving routes, then ranks them by the
 * severity-weighted count of KNOWN reported potholes within 30 m of the path. It can only avoid what
 * has been reported — a route is never guaranteed pothole-free.
 */
export const POST = apiRoute(async (req) => {
  await requireUser();
  const base = process.env.ROUTING_URL?.replace(/\/$/, "");
  if (!base) throw new ApiError(501, "Route planning is not configured on this server (set ROUTING_URL).");
  const { from, to } = await body(req, schema);
  let data: { routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
  try {
    const r = await fetch(`${base}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?alternatives=true&overview=full&geometries=geojson`, { signal: AbortSignal.timeout(15000), headers: { "user-agent": "RoadSense/1.0" } });
    if (!r.ok) throw new Error(String(r.status));
    data = await r.json();
  } catch {
    throw new ApiError(502, "The routing service is unavailable right now.");
  }
  if (!data.routes?.length) throw new ApiError(404, "No drivable route found between those points.");

  const pad = 0.003;
  const all = data.routes.flatMap((r) => r.geometry.coordinates);
  const lats = all.map((c) => c[1]), lngs = all.map((c) => c[0]);
  const rows = await db.potholeReport.findMany({
    where: { ...publicWhere, status: { notIn: ["RESOLVED"] }, location: { latitude: { gte: Math.min(...lats) - pad, lte: Math.max(...lats) + pad }, longitude: { gte: Math.min(...lngs) - pad, lte: Math.max(...lngs) + pad } } },
    include: { location: true },
  });
  const hazards = rows.map((r) => ({ id: r.id, lat: r.location.latitude, lng: r.location.longitude, weight: SEVERITY_WEIGHT[r.severity] }));
  const routes = data.routes.map((r, i) => {
    const line: LatLng[] = r.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const s = scoreRoute(line, hazards);
    return { index: i, distanceM: Math.round(r.distance), durationS: Math.round(r.duration), line, knownPotholes: s.hazardIds.length, hazardIds: s.hazardIds, score: s.score };
  });
  const best = [...routes].sort((a, b) => a.score - b.score || a.durationS - b.durationS)[0].index;
  return {
    routes, recommended: best, hazards: hazards.map((h) => ({ id: h.id, lat: h.lat, lng: h.lng })),
    disclaimer: "Ranked by known reported potholes only. Unreported potholes may still exist — drive carefully.",
  };
}, { limit: 20, bucket: "route" });
