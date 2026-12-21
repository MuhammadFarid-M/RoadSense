import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({ q: z.string().max(100).optional(), entity: z.string().optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25) });

export const GET = route(async (req) => {
  await requireUser("ADMIN");
  const p = query(req, schema);
  const where: Prisma.AuditLogWhereInput = {};
  if (p.entity) where.entity = p.entity;
  if (p.q) where.OR = [{ action: { contains: p.q, mode: "insensitive" } }, { actor: { name: { contains: p.q, mode: "insensitive" } } }, { entityId: { contains: p.q } }];
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: p.pageSize, skip: (p.page - 1) * p.pageSize, include: { actor: { select: { name: true, email: true } } } }),
    db.auditLog.count({ where }),
  ]);
  return { total, page: p.page, pageSize: p.pageSize, items: rows.map((l) => ({ id: l.id, at: l.createdAt, actor: l.actor?.name ?? "System", actorEmail: l.actor?.email, action: l.action, entity: l.entity, entityId: l.entityId, details: l.details, ip: l.ip })) };
});
