import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError, body, query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { passwordRule } from "@/lib/validation";

const q = z.object({ q: z.string().max(100).optional(), role: z.string().optional(), active: z.enum(["true", "false"]).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(15) });

export const GET = route(async (req) => {
  await requireUser("ADMIN");
  const p = query(req, q);
  const where: Prisma.UserWhereInput = {};
  if (p.q) where.OR = [{ name: { contains: p.q, mode: "insensitive" } }, { email: { contains: p.q, mode: "insensitive" } }];
  if (p.role) where.role = { name: p.role };
  if (p.active) where.isActive = p.active === "true";
  const [rows, total] = await Promise.all([
    db.user.findMany({ where, include: { role: true, department: { select: { id: true, name: true } }, _count: { select: { reports: true } } }, orderBy: { createdAt: "desc" }, take: p.pageSize, skip: (p.page - 1) * p.pageSize }),
    db.user.count({ where }),
  ]);
  return { total, page: p.page, pageSize: p.pageSize, items: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role.name, department: u.department, isActive: u.isActive, reports: u._count.reports, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt })) };
});

const create = z.object({
  name: z.string().trim().min(2).max(80), email: z.string().trim().toLowerCase().email(), password: passwordRule,
  role: z.enum(["CITIZEN", "VEHICLE_OWNER", "GOVERNMENT", "ADMIN"]), departmentId: z.string().optional().nullable(),
});

/** Admin-created accounts (the only way to create government/admin users). */
export const POST = route(async (req) => {
  const me = await requireUser("ADMIN");
  const d = await body(req, create);
  if (d.role === "GOVERNMENT" && !d.departmentId) throw new ApiError(400, "Government officials must belong to a department.");
  if (await db.user.findUnique({ where: { email: d.email } })) throw new ApiError(409, "That email is already registered.");
  const role = await db.role.findUniqueOrThrow({ where: { name: d.role } });
  const u = await db.user.create({ data: { name: d.name, email: d.email, passwordHash: await bcrypt.hash(d.password, 11), roleId: role.id, departmentId: d.role === "GOVERNMENT" ? d.departmentId : null } });
  await audit(me.id, "admin.user_create", "User", u.id, { role: d.role }, req);
  return { id: u.id };
});
