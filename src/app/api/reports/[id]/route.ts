import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { reportInclude } from "@/lib/dto";
import { withVotes } from "@/lib/report-queries";
import { audit } from "@/lib/audit";

async function load(id: string) {
  const r = await db.potholeReport.findFirst({ where: { OR: [{ id }, { code: id }] }, include: { ...reportInclude, history: { orderBy: { createdAt: "asc" }, include: { changedBy: { select: { name: true, role: { select: { name: true } } } } } }, repairUpdates: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } }, assignments: { orderBy: { createdAt: "desc" }, include: { team: true }, take: 1 } } });
  if (!r) throw new ApiError(404, "Report not found.");
  return r;
}

export const GET = route(async (_req, { params }) => {
  const me = await requireUser();
  const r = await load((await params).id);
  const isOwner = r.reporterId === me.id;
  if ((r.isHidden || r.status === "REJECTED") && !isOwner && me.role !== "ADMIN" && !(me.role === "GOVERNMENT" && r.departmentId === me.departmentId))
    throw new ApiError(404, "Report not found.");
  const [base] = await withVotes([r], me.id);
  return {
    report: {
      ...base,
      rejectionReason: isOwner || me.role !== "CITIZEN" ? r.rejectionReason : null,
      history: r.history.map((h) => ({ id: h.id, from: h.fromStatus, to: h.toStatus, comment: h.comment, by: h.changedBy?.name ?? "System", at: h.createdAt })),
      updates: r.repairUpdates.map((u) => ({ id: u.id, kind: u.kind, message: u.message, photoUrl: u.photoUrl, by: u.author.name, at: u.createdAt })),
      assignment: r.assignments[0] ? { team: r.assignments[0].team.name, priority: r.assignments[0].priority, targetDate: r.assignments[0].targetDate, status: r.assignments[0].status } : null,
    },
  };
});

const patch = z.object({ description: z.string().trim().min(10).max(1000).optional(), severity: z.enum(["HIGH", "MEDIUM", "LOW"]).optional() });

/** Owners may edit only while the report is still Submitted. */
export const PATCH = route(async (req, { params }) => {
  const me = await requireUser("CITIZEN", "VEHICLE_OWNER");
  const r = await load((await params).id);
  if (r.reporterId !== me.id) throw new ApiError(403, "You can only edit your own reports.");
  if (r.status !== "SUBMITTED") throw new ApiError(409, "This report is already being processed and can no longer be edited.");
  const d = await body(req, patch);
  await db.potholeReport.update({ where: { id: r.id }, data: d });
  await audit(me.id, "report.update", "PotholeReport", r.id, d, req);
  return { ok: true };
});

export const DELETE = route(async (req, { params }) => {
  const me = await requireUser("CITIZEN", "VEHICLE_OWNER");
  const r = await load((await params).id);
  if (r.reporterId !== me.id) throw new ApiError(403, "You can only delete your own reports.");
  if (r.status !== "SUBMITTED") throw new ApiError(409, "Only reports that are still 'Submitted' can be withdrawn.");
  await db.potholeReport.delete({ where: { id: r.id } });
  await audit(me.id, "report.delete", "PotholeReport", r.id, { code: r.code }, req);
  return { ok: true };
});
