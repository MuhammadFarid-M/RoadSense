import { query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { nearbyReports, publicWhere } from "@/lib/report-queries";
import { z } from "zod";

const schema = z.object({ lat: z.coerce.number().optional(), lng: z.coerce.number().optional() });

/** Home-dashboard statistics: every number is a live DB aggregate. */
export const GET = route(async (req) => {
  const me = await requireUser();
  const { lat, lng } = query(req, schema);
  const [total, bySev, mine, resolved] = await Promise.all([
    db.potholeReport.count({ where: publicWhere }),
    db.potholeReport.groupBy({ by: ["severity"], where: { ...publicWhere, status: { notIn: ["RESOLVED", "REJECTED"] } }, _count: true }),
    db.potholeReport.count({ where: { reporterId: me.id } }),
    db.potholeReport.count({ where: { ...publicWhere, status: "RESOLVED" } }),
  ]);
  const sev = (s: string) => bySev.find((x) => x.severity === s)?._count ?? 0;
  let nearby = null;
  if (lat != null && lng != null) {
    const rows = await nearbyReports(lat, lng, 2000, { status: { notIn: ["RESOLVED"] } });
    nearby = { radiusM: 2000, total: rows.length, high: rows.filter((r) => r.severity === "HIGH").length, medium: rows.filter((r) => r.severity === "MEDIUM").length, low: rows.filter((r) => r.severity === "LOW").length };
  }
  return { total, high: sev("HIGH"), medium: sev("MEDIUM"), low: sev("LOW"), resolved, mine, nearby };
});
