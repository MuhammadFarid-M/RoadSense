import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { notify, notifyMany } from "@/lib/notify";

const schema = z.object({ isHidden: z.boolean().optional(), hiddenReason: z.string().trim().max(300).optional(), departmentId: z.string().nullable().optional() });

/** Moderation: hide/unhide a report from public views, or re-route it to another department. */
export const PATCH = route(async (req, { params }) => {
  const me = await requireUser("ADMIN");
  const { id } = await params;
  const d = await body(req, schema);
  const r = await db.potholeReport.findUnique({ where: { id } });
  if (!r) throw new ApiError(404, "Report not found.");
  if (d.isHidden === true && !d.hiddenReason) throw new ApiError(400, "Give a reason for hiding this report.");
  let routedTo: string | null = null;
  if (d.departmentId) {
    const dep = await db.department.findFirst({ where: { id: d.departmentId, isActive: true } });
    if (!dep) throw new ApiError(400, "That department doesn't exist or is inactive.");
    routedTo = dep.name;
  }
  await db.potholeReport.update({
    where: { id },
    data: { isHidden: d.isHidden, hiddenReason: d.isHidden === false ? null : d.hiddenReason, departmentId: d.departmentId, ...(d.departmentId ? { notifyDepartment: true } : {}) },
  });
  if (d.departmentId && d.departmentId !== r.departmentId) {
    await db.repairUpdate.create({ data: { reportId: id, authorId: me.id, kind: "NOTE", message: `Routed to ${routedTo} by an administrator.` } });
    const officials = await db.user.findMany({ where: { departmentId: d.departmentId, isActive: true, role: { name: "GOVERNMENT" } }, select: { id: true } });
    await notifyMany(officials.map((o) => o.id), "NEW_COMPLAINT", "Complaint routed to your department", `${r.code} was assigned to ${routedTo}.`, `/gov/complaints/${id}`);
    await notify(r.reporterId, "GOV_ACKNOWLEDGED", "Report sent to the department", `${r.code} was routed to ${routedTo}.`, `/my-reports/${id}`);
  }
  await audit(me.id, "admin.report_moderate", "PotholeReport", id, d, req);
  return { ok: true };
});
