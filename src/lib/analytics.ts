import { Prisma } from "@prisma/client";
import { db } from "./db";
import { damageTotals } from "./damage";

/** dep = null => system-wide (admin). Otherwise only that department's formal complaints. */
export async function analytics(dep: string | null) {
  const scope = Prisma.sql`r."isHidden" = false AND (${dep}::text IS NULL OR (r."departmentId" = ${dep} AND r."notifyDepartment" = true))`;
  const where: Prisma.PotholeReportWhereInput = dep ? { departmentId: dep, notifyDepartment: true, isHidden: false } : { isHidden: false };

  const [byStatus, bySeverity, byArea, monthly, repair, perf, damageRows] = await Promise.all([
    db.potholeReport.groupBy({ by: ["status"], where, _count: true }),
    db.potholeReport.groupBy({ by: ["severity"], where, _count: true }),
    db.$queryRaw<{ name: string; count: number }[]>`
      SELECT COALESCE(l.area, 'Unspecified') AS name, count(*)::int AS count FROM "PotholeReport" r
      JOIN "Location" l ON l.id = r."locationId" WHERE ${scope} GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
    db.$queryRaw<{ month: string; reported: number; resolved: number }[]>`
      SELECT to_char(date_trunc('month', r."createdAt"), 'YYYY-MM') AS month, count(*)::int AS reported,
             count(*) FILTER (WHERE r.status = 'RESOLVED')::int AS resolved
      FROM "PotholeReport" r WHERE ${scope} AND r."createdAt" > now() - interval '12 months' GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<{ days: number | null }[]>`
      SELECT avg(extract(epoch FROM (r."resolvedAt" - r."createdAt")) / 86400)::float AS days FROM "PotholeReport" r
      WHERE ${scope} AND r.status = 'RESOLVED' AND r."resolvedAt" IS NOT NULL`,
    db.$queryRaw<{ name: string; total: number; resolved: number; days: number | null }[]>`
      SELECT d.name, count(r.id)::int AS total, count(r.id) FILTER (WHERE r.status = 'RESOLVED')::int AS resolved,
             avg(extract(epoch FROM (r."resolvedAt" - r."createdAt")) / 86400) FILTER (WHERE r.status = 'RESOLVED')::float AS days
      FROM "Department" d LEFT JOIN "PotholeReport" r ON r."departmentId" = d.id AND r."notifyDepartment" = true AND r."isHidden" = false
      WHERE (${dep}::text IS NULL OR d.id = ${dep}) GROUP BY d.id ORDER BY total DESC`,
    db.vehicleDamageReport.findMany({ where: dep ? { pothole: { departmentId: dep } } : {}, include: { components: true } }),
  ]);
  const c = (s: string) => byStatus.find((x) => x.status === s)?._count ?? 0;
  const total = byStatus.reduce((a, b) => a + b._count, 0);
  const damageTotal = damageRows.reduce((s, d) => s + damageTotals(d.components, d.labourCost).total, 0);
  return {
    overview: {
      total, pending: c("SUBMITTED") + c("UNDER_REVIEW"), verified: c("VERIFIED"), inProgress: c("IN_PROGRESS") + c("ASSIGNED"), resolved: c("RESOLVED"), rejected: c("REJECTED"),
      high: await db.potholeReport.count({ where: { ...where, severity: "HIGH", status: { notIn: ["RESOLVED", "REJECTED"] } } }),
      damageReports: damageRows.length, damageTotal,
    },
    bySeverity: (["HIGH", "MEDIUM", "LOW"] as const).map((s) => ({ name: s, count: bySeverity.find((x) => x.severity === s)?._count ?? 0 })),
    byStatus: byStatus.map((s) => ({ name: s.status, count: s._count })),
    byArea, monthly, avgRepairDays: repair[0]?.days ?? null, departments: perf,
  };
}
