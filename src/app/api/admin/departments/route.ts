import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

export const GET = route(async () => {
  await requireUser("ADMIN", "GOVERNMENT");
  const rows = await db.department.findMany({ orderBy: { name: "asc" }, include: { teams: { orderBy: { name: "asc" } }, _count: { select: { users: true, reports: true } } } });
  return { items: rows };
});

const schema = z.object({
  name: z.string().trim().min(3).max(100), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,12}$/, "Code: 2–12 letters/numbers"),
  email: z.string().email().optional().or(z.literal("")), phone: z.string().max(20).optional().or(z.literal("")),
  centerLat: z.number().min(-90).max(90), centerLng: z.number().min(-180).max(180), radiusKm: z.number().min(1).max(500).default(15),
});

export const POST = route(async (req) => {
  const me = await requireUser("ADMIN");
  const d = await body(req, schema);
  if (await db.department.findFirst({ where: { OR: [{ name: d.name }, { code: d.code }] } })) throw new ApiError(409, "A department with that name or code already exists.");
  const dep = await db.department.create({ data: { ...d, email: d.email || null, phone: d.phone || null } });
  await audit(me.id, "admin.department_create", "Department", dep.id, { name: d.name }, req);
  return { department: dep };
});

const patch = schema.partial().extend({ id: z.string(), isActive: z.boolean().optional() });

export const PATCH = route(async (req) => {
  const me = await requireUser("ADMIN");
  const { id, ...d } = await body(req, patch);
  const dep = await db.department.update({ where: { id }, data: { ...d, email: d.email === "" ? null : d.email, phone: d.phone === "" ? null : d.phone } }).catch(() => { throw new ApiError(404, "Department not found."); });
  await audit(me.id, "admin.department_update", "Department", id, d, req);
  return { department: dep };
});
