import { db } from "./db";
import { haversine } from "./geo";

/** Picks the active department whose service radius covers the point; falls back to the nearest centre. */
export async function departmentFor(lat: number, lng: number) {
  const deps = await db.department.findMany({ where: { isActive: true } });
  if (!deps.length) return null;
  const scored = deps.map((d) => ({ d, km: haversine(lat, lng, d.centerLat, d.centerLng) / 1000 })).sort((a, b) => a.km - b.km);
  return (scored.find((x) => x.km <= x.d.radiusKm) ?? scored[0]).d;
}
