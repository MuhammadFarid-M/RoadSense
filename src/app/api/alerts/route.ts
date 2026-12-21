import { z } from "zod";
import { body, query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { nearbyReports } from "@/lib/report-queries";
import { haversine } from "@/lib/geo";
import { SEVERITY_META } from "@/lib/severity";

const nearQ = z.object({ lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional(), radius: z.coerce.number().min(50).max(2000).default(250) });

/**
 * GET without coords  -> alert history for the signed-in user.
 * GET with lat/lng    -> potholes within `radius` m, high severity first, each flagged `alreadyAlerted`
 *                        when this user was alerted for it in the last 6 h (server-side de-duplication).
 */
export const GET = route(async (req) => {
  const me = await requireUser();
  const { lat, lng, radius } = query(req, nearQ);
  if (lat == null || lng == null) {
    const rows = await db.alertHistory.findMany({
      where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 100,
      include: { report: { select: { id: true, code: true, severity: true, location: { select: { address: true, area: true } } } } },
    });
    return { history: rows.map((h) => ({ id: h.id, distanceM: h.distanceM, at: h.createdAt, report: h.report })) };
  }
  const rows = await nearbyReports(lat, lng, radius, { status: { notIn: ["RESOLVED"] } });
  const since = new Date(Date.now() - 6 * 3600_000);
  const recent = await db.alertHistory.findMany({ where: { userId: me.id, createdAt: { gte: since }, reportId: { in: rows.map((r) => r.id) } }, select: { reportId: true } });
  const seen = new Set(recent.map((r) => r.reportId));
  const alerts = rows
    .map((r) => ({
      id: r.id, code: r.code, severity: r.severity, address: r.location.address ?? r.location.area ?? "Pinned location",
      latitude: r.location.latitude, longitude: r.location.longitude,
      distanceM: Math.round(haversine(lat, lng, r.location.latitude, r.location.longitude)), alreadyAlerted: seen.has(r.id),
    }))
    .sort((a, b) => SEVERITY_META[b.severity].rank - SEVERITY_META[a.severity].rank || a.distanceM - b.distanceM);
  return { alerts };
});

const post = z.object({ reportId: z.string(), distanceM: z.number().int().min(0).max(5000) });

export const POST = route(async (req) => {
  const me = await requireUser();
  const d = await body(req, post);
  const exists = await db.potholeReport.findUnique({ where: { id: d.reportId }, select: { id: true } });
  if (!exists) return { ok: false };
  await db.alertHistory.create({ data: { userId: me.id, reportId: d.reportId, distanceM: d.distanceM } });
  return { ok: true };
}, { limit: 120 });
