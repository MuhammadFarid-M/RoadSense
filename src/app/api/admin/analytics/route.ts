import { route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { analytics } from "@/lib/analytics";

export const GET = route(async () => {
  await requireUser("ADMIN");
  const day = new Date(Date.now() - 86400_000);
  const [a, users, byRole, newUsers, newReports, logins, recent, hidden] = await Promise.all([
    analytics(null), db.user.count(), db.user.groupBy({ by: ["roleId"], _count: true }), db.user.count({ where: { createdAt: { gte: day } } }),
    db.potholeReport.count({ where: { createdAt: { gte: day } } }), db.auditLog.count({ where: { action: "auth.login", createdAt: { gte: day } } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { name: true } } } }), db.potholeReport.count({ where: { isHidden: true } }),
  ]);
  const roles = await db.role.findMany();
  return {
    ...a, users: { total: users, byRole: byRole.map((r) => ({ name: roles.find((x) => x.id === r.roleId)?.label ?? "?", count: r._count })) },
    activity24h: { newUsers, newReports, logins }, hiddenReports: hidden,
    recent: recent.map((l) => ({ id: l.id, at: l.createdAt, actor: l.actor?.name ?? "System", action: l.action, entity: l.entity })),
  };
});
