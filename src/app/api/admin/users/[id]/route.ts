import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  role: z.enum(["CITIZEN", "VEHICLE_OWNER", "GOVERNMENT", "ADMIN"]).optional(),
  departmentId: z.string().nullable().optional(), isActive: z.boolean().optional(), name: z.string().trim().min(2).max(80).optional(),
});

export const PATCH = route(async (req, { params }) => {
  const me = await requireUser("ADMIN");
  const { id } = await params;
  const d = await body(req, schema);
  const target = await db.user.findUnique({ where: { id }, include: { role: true } });
  if (!target) throw new ApiError(404, "User not found.");
  if (id === me.id && (d.isActive === false || (d.role && d.role !== "ADMIN"))) throw new ApiError(400, "You cannot deactivate or demote your own account.");
  const nextRole = d.role ?? target.role.name;
  const dept = d.departmentId !== undefined ? d.departmentId : target.departmentId;
  if (nextRole === "GOVERNMENT" && !dept) throw new ApiError(400, "Government officials must belong to a department.");
  await db.user.update({
    where: { id },
    data: {
      name: d.name, isActive: d.isActive,
      ...(d.role ? { roleId: (await db.role.findUniqueOrThrow({ where: { name: d.role } })).id } : {}),
      departmentId: nextRole === "GOVERNMENT" ? dept : null,
      ...(d.isActive === true ? { failedLogins: 0, lockedUntil: null } : {}),
    },
  });
  await audit(me.id, "admin.user_update", "User", id, { ...d }, req);
  return { ok: true };
});
