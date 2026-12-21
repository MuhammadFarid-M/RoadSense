import { route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const GET = route(async () => {
  const me = await requireUser("GOVERNMENT", "ADMIN");
  const teams = await db.repairTeam.findMany({
    where: { isActive: true, ...(me.role === "ADMIN" ? {} : { departmentId: me.departmentId ?? "none" }) },
    include: { department: { select: { name: true } }, _count: { select: { assignments: { where: { status: "ACTIVE" } } } } }, orderBy: { name: "asc" },
  });
  return { teams: teams.map((t) => ({ id: t.id, name: t.name, department: t.department.name, activeJobs: t._count.assignments })) };
});
