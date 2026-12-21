import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({ q: z.string().max(100).optional(), hidden: z.enum(["true", "false"]).optional(), status: z.string().optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(15) });

export const GET = route(async (req) => {
  await requireUser("ADMIN");
  const p = query(req, schema);
  const where: Prisma.PotholeReportWhereInput = {};
  if (p.hidden) where.isHidden = p.hidden === "true";
  if (p.status) where.status = p.status as never;
  if (p.q) where.OR = [{ code: { contains: p.q, mode: "insensitive" } }, { description: { contains: p.q, mode: "insensitive" } }, { reporter: { name: { contains: p.q, mode: "insensitive" } } }];
  const [rows, total] = await Promise.all([
    db.potholeReport.findMany({ where, orderBy: { createdAt: "desc" }, take: p.pageSize, skip: (p.page - 1) * p.pageSize, include: { location: true, reporter: { select: { name: true, email: true } }, department: { select: { id: true, name: true } }, images: { take: 1 } } }),
    db.potholeReport.count({ where }),
  ]);
  return { total, page: p.page, pageSize: p.pageSize, items: rows.map((r) => ({ id: r.id, code: r.code, description: r.description, severity: r.severity, status: r.status, isHidden: r.isHidden, hiddenReason: r.hiddenReason, reporter: r.reporter, department: r.department, location: r.location.address ?? r.location.area, image: r.images[0]?.url ?? null, createdAt: r.createdAt })) };
});
