import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({ departmentId: z.string(), name: z.string().trim().min(2).max(60) });

export const POST = route(async (req) => {
  const me = await requireUser("ADMIN");
  const d = await body(req, schema);
  if (await db.repairTeam.findUnique({ where: { departmentId_name: d } })) throw new ApiError(409, "That team already exists.");
  const t = await db.repairTeam.create({ data: d });
  await audit(me.id, "admin.team_create", "RepairTeam", t.id, d, req);
  return { team: t };
});

export const DELETE = route(async (req) => {
  const me = await requireUser("ADMIN");
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const t = await db.repairTeam.findUnique({ where: { id }, include: { _count: { select: { assignments: true } } } });
  if (!t) throw new ApiError(404, "Team not found.");
  if (t._count.assignments) await db.repairTeam.update({ where: { id }, data: { isActive: false } }); // keep history
  else await db.repairTeam.delete({ where: { id } });
  await audit(me.id, "admin.team_remove", "RepairTeam", id, undefined, req);
  return { ok: true };
});
