import type { Prisma, ReportStatus, Severity } from "@prisma/client";
import { z } from "zod";
import { query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { govWhere } from "@/lib/gov-scope";

const schema = z.object({
  q: z.string().max(100).optional(), severity: z.string().optional(), status: z.string().optional(), area: z.string().max(100).optional(),
  from: z.string().optional(), to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(15),
});

export const GET = route(async (req) => {
  const me = await requireUser("GOVERNMENT", "ADMIN");
  const p = query(req, schema);
  const where: Prisma.PotholeReportWhereInput = { ...govWhere(me), isHidden: false };
  if (p.severity) where.severity = { in: p.severity.split(",") as Severity[] };
  if (p.status) where.status = { in: p.status.split(",") as ReportStatus[] };
  if (p.area) where.location = { OR: [{ area: { contains: p.area, mode: "insensitive" } }, { address: { contains: p.area, mode: "insensitive" } }] };
  if (p.from || p.to) where.createdAt = { ...(p.from ? { gte: new Date(p.from) } : {}), ...(p.to ? { lte: new Date(`${p.to}T23:59:59.999Z`) } : {}) };
  if (p.q) where.OR = [{ code: { contains: p.q, mode: "insensitive" } }, { reporter: { name: { contains: p.q, mode: "insensitive" } } }, { description: { contains: p.q, mode: "insensitive" } }];
  const [rows, total] = await Promise.all([
    db.potholeReport.findMany({
      where, orderBy: [{ createdAt: "desc" }], take: p.pageSize, skip: (p.page - 1) * p.pageSize,
      include: { location: true, reporter: { select: { name: true } }, department: { select: { name: true } }, assignments: { where: { status: "ACTIVE" }, include: { team: true }, take: 1 } },
    }),
    db.potholeReport.count({ where }),
  ]);
  return {
    total, page: p.page, pageSize: p.pageSize,
    items: rows.map((r) => ({
      id: r.id, code: r.code, citizen: r.reporter.name, severity: r.severity, status: r.status, createdAt: r.createdAt,
      location: r.location.address ?? r.location.area ?? `${r.location.latitude.toFixed(4)}, ${r.location.longitude.toFixed(4)}`, area: r.location.area,
      department: r.department?.name ?? null, team: r.assignments[0]?.team.name ?? null,
    })),
  };
});
