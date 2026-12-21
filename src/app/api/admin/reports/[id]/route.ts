import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

const schema = z.object({ isHidden: z.boolean().optional(), hiddenReason: z.string().trim().max(300).optional(), departmentId: z.string().nullable().optional() });

/** Moderation: hide/unhide a report from public views, or re-route it to another department. */
export const PATCH = route(async (req, { params }) => {
  const me = await requireUser("ADMIN");
  const { id } = await params;
  const d = await body(req, schema);
  const r = await db.potholeReport.findUnique({ where: { id } });
  if (!r) throw new ApiError(404, "Report not found.");
  if (d.isHidden === true && !d.hiddenReason) throw new ApiError(400, "Give a reason for hiding this report.");
  await db.potholeReport.update({ where: { id }, data: { isHidden: d.isHidden, hiddenReason: d.isHidden === false ? null : d.hiddenReason, departmentId: d.departmentId } });
  if (d.isHidden === true) await notify(r.reporterId, "SYSTEM", "Report hidden by moderators", `${r.code} was removed from public view: ${d.hiddenReason}`, `/my-reports/${r.id}`);
  await audit(me.id, "admin.report_moderate", "PotholeReport", id, d, req);
  return { ok: true };
});
