import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { publicReport, reportInclude, type ReportRow } from "./dto";
import { bbox, haversine } from "./geo";

/** Attaches community vote counts (grouped in one query) and the caller's own votes. */
export async function withVotes(rows: ReportRow[], userId?: string, origin?: { lat: number; lng: number }) {
  const ids = rows.map((r) => r.id);
  const grouped = ids.length
    ? await db.communityConfirmation.groupBy({ by: ["reportId", "type"], where: { reportId: { in: ids } }, _count: true })
    : [];
  const mine = ids.length && userId ? await db.communityConfirmation.findMany({ where: { reportId: { in: ids }, userId } }) : [];
  return rows.map((r) => {
    const g = (t: string) => grouped.find((x) => x.reportId === r.id && x.type === t)?._count ?? 0;
    return publicReport(r, {
      stillExists: g("STILL_EXISTS"), repaired: g("REPAIRED"), mine: r.reporterId === userId,
      myVotes: mine.filter((m) => m.reportId === r.id).map((m) => m.type),
      distanceM: origin ? Math.round(haversine(origin.lat, origin.lng, r.location.latitude, r.location.longitude)) : undefined,
    });
  });
}

/** Reports visible on the public map / community feed. */
export const publicWhere: Prisma.PotholeReportWhereInput = { isHidden: false, status: { not: "REJECTED" } };

export async function nearbyReports(lat: number, lng: number, radiusM: number, extra: Prisma.PotholeReportWhereInput = {}) {
  const b = bbox(lat, lng, radiusM);
  const rows = await db.potholeReport.findMany({
    where: { ...publicWhere, ...extra, location: { latitude: { gte: b.minLat, lte: b.maxLat }, longitude: { gte: b.minLng, lte: b.maxLng } } },
    include: reportInclude, take: 500,
  });
  return rows
    .map((r) => ({ r, d: haversine(lat, lng, r.location.latitude, r.location.longitude) }))
    .filter((x) => x.d <= radiusM)
    .sort((a, b) => a.d - b.d)
    .map((x) => x.r);
}
