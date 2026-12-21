import type { Prisma } from "@prisma/client";
import type { CurrentUser } from "./auth";
import { ApiError } from "./api";

/** Officials only see formal complaints routed to their own department; admins see everything. */
export function govWhere(me: CurrentUser): Prisma.PotholeReportWhereInput {
  if (me.role === "ADMIN") return {};
  if (!me.departmentId) throw new ApiError(403, "Your account is not linked to a department. Contact an administrator.");
  return { departmentId: me.departmentId, notifyDepartment: true };
}
