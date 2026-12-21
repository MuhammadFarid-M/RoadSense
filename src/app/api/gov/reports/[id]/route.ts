import { z } from "zod";
import { ApiError, route } from "@/lib/api";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { govWhere } from "@/lib/gov-scope";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { transition } from "@/lib/report-actions";
import { saveUpload } from "@/lib/storage";
import { damageTotals } from "@/lib/damage";

async function load(me: CurrentUser, id: string) {
  const r = await db.potholeReport.findFirst({
    where: { id, ...govWhere(me) },
    include: {
      location: true, images: true, reporter: { select: { name: true, phone: true, email: true } }, department: true, detections: true,
      history: { orderBy: { createdAt: "asc" }, include: { changedBy: { select: { name: true } } } },
      repairUpdates: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } },
      assignments: { orderBy: { createdAt: "desc" }, include: { team: true, assignedBy: { select: { name: true } } } },
      damageReports: { include: { components: true } }, _count: { select: { confirmations: true } },
    },
  });
  if (!r) throw new ApiError(404, "Complaint not found, or it belongs to another department.");
  return r;
}

export const GET = route(async (_req, { params }) => {
  const me = await requireUser("GOVERNMENT", "ADMIN");
  const r = await load(me, (await params).id);
  const teams = await db.repairTeam.findMany({ where: { departmentId: r.departmentId ?? me.departmentId ?? "", isActive: true }, orderBy: { name: "asc" } });
  const votes = await db.communityConfirmation.groupBy({ by: ["type"], where: { reportId: r.id }, _count: true });
  return {
    report: {
      id: r.id, code: r.code, severity: r.severity, status: r.status, description: r.description, occurredAt: r.occurredAt, createdAt: r.createdAt, rejectionReason: r.rejectionReason,
      location: r.location, images: r.images, department: r.department?.name ?? null,
      reporter: { name: r.reporter.name, phone: r.reporter.phone, email: r.reporter.email },
      detections: r.detections, stillExists: votes.find((v) => v.type === "STILL_EXISTS")?._count ?? 0, repaired: votes.find((v) => v.type === "REPAIRED")?._count ?? 0,
      history: r.history.map((h) => ({ id: h.id, from: h.fromStatus, to: h.toStatus, comment: h.comment, by: h.changedBy?.name ?? "System", at: h.createdAt })),
      updates: r.repairUpdates.map((u) => ({ id: u.id, kind: u.kind, message: u.message, photoUrl: u.photoUrl, by: u.author.name, at: u.createdAt })),
      assignments: r.assignments.map((a) => ({ id: a.id, team: a.team.name, priority: a.priority, targetDate: a.targetDate, notes: a.notes, status: a.status, by: a.assignedBy.name, at: a.createdAt, completedAt: a.completedAt })),
      damage: { count: r.damageReports.length, total: r.damageReports.reduce((s, d) => s + damageTotals(d.components, d.labourCost).total, 0) },
    },
    teams, isAdmin: me.role === "ADMIN", departmentId: r.departmentId,
  };
});

const actions = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review") }),
  z.object({ action: z.literal("verify"), comment: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("reject"), reason: z.string().trim().min(5, "Give a reason (min 5 characters)").max(500) }),
  z.object({ action: z.literal("assign"), teamId: z.string().min(1, "Choose a repair team"), priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    targetDate: z.string().optional().nullable(), notes: z.string().trim().max(500).optional().nullable() }),
  z.object({ action: z.literal("start"), note: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("resolve"), note: z.string().trim().min(5, "Describe the completed work (min 5 characters)").max(1000) }),
  z.object({ action: z.literal("note"), message: z.string().trim().min(2, "Write a comment").max(1000) }),
]);

export const POST = route(async (req, { params }) => {
  const me = await requireUser("GOVERNMENT", "ADMIN");
  const r = await load(me, (await params).id);

  // multipart => before/after photo upload
  if ((req.headers.get("content-type") ?? "").startsWith("multipart/")) {
    const form = await req.formData();
    const file = form.get("file");
    const kind = form.get("kind") === "AFTER" ? "AFTER_PHOTO" : "BEFORE_PHOTO";
    if (!(file instanceof File)) throw new ApiError(400, "Attach a photograph.");
    if (["RESOLVED", "REJECTED"].includes(r.status) && kind === "BEFORE_PHOTO") throw new ApiError(409, "This complaint is closed.");
    const saved = await saveUpload(file);
    await db.$transaction([
      db.potholeImage.create({ data: { reportId: r.id, url: saved.url, kind: kind === "AFTER_PHOTO" ? "AFTER" : "BEFORE", uploadedById: me.id } }),
      db.repairUpdate.create({ data: { reportId: r.id, authorId: me.id, kind, photoUrl: saved.url, message: String(form.get("message") ?? "") || null } }),
    ]);
    await audit(me.id, "gov.photo", "PotholeReport", r.id, { kind }, req);
    return { ok: true };
  }

  const a = actions.parse(await req.json().catch(() => ({})));
  const link = `/my-reports/${r.id}`;
  switch (a.action) {
    case "review":
      await db.$transaction((tx) => transition(tx, r, "UNDER_REVIEW", me.id, "Under review by the department"));
      await notify(r.reporterId, "GOV_ACKNOWLEDGED", "Report acknowledged", `${r.code} is now under review by ${r.department?.name ?? "the department"}.`, link);
      break;
    case "verify":
      await db.$transaction(async (tx) => {
        let cur = r;
        if (r.status === "SUBMITTED") { await transition(tx, r, "UNDER_REVIEW", me.id, "Under review by the department"); cur = { ...r, status: "UNDER_REVIEW" }; }
        await transition(tx, cur, "VERIFIED", me.id, a.comment || "Verified by the department");
      });
      await notify(r.reporterId, "REPORT_VERIFIED", "Pothole verified", `${r.code} has been verified by the authorities.`, link);
      break;
    case "reject":
      await db.$transaction((tx) => transition(tx, r, "REJECTED", me.id, a.reason));
      await notify(r.reporterId, "REPORT_REJECTED", "Report rejected", `${r.code} was rejected: ${a.reason}`, link);
      break;
    case "assign": {
      const team = await db.repairTeam.findFirst({ where: { id: a.teamId, isActive: true, ...(me.role === "ADMIN" ? {} : { departmentId: me.departmentId! }) } });
      if (!team) throw new ApiError(400, "That repair team is not available to you.");
      if (a.targetDate && isNaN(Date.parse(a.targetDate))) throw new ApiError(400, "Invalid target date.");
      await db.$transaction(async (tx) => {
        if (r.status === "VERIFIED") await transition(tx, r, "ASSIGNED", me.id, `Assigned to ${team.name}`);
        else if (r.status === "ASSIGNED") await tx.reportStatusHistory.create({ data: { reportId: r.id, fromStatus: "ASSIGNED", toStatus: "ASSIGNED", comment: `Re-assigned to ${team.name}`, changedById: me.id } });
        else throw new ApiError(409, "Only verified complaints can be assigned for repair.");
        await tx.governmentAssignment.updateMany({ where: { reportId: r.id, status: "ACTIVE" }, data: { status: "CANCELLED" } });
        await tx.governmentAssignment.create({ data: { reportId: r.id, teamId: team.id, assignedById: me.id, priority: a.priority, targetDate: a.targetDate ? new Date(a.targetDate) : null, notes: a.notes || null } });
      });
      await notify(r.reporterId, "REPAIR_ASSIGNED", "Repair team assigned", `${r.code} has been assigned to ${team.name}${a.targetDate ? ` (target ${new Date(a.targetDate).toLocaleDateString("en-IN")})` : ""}.`, link);
      break;
    }
    case "start":
      await db.$transaction((tx) => transition(tx, r, "IN_PROGRESS", me.id, a.note || "Repair work started"));
      await notify(r.reporterId, "REPAIR_IN_PROGRESS", "Repair started", `Work has started on ${r.code}.`, link);
      break;
    case "resolve":
      await db.$transaction(async (tx) => {
        await transition(tx, r, "RESOLVED", me.id, a.note);
        await tx.governmentAssignment.updateMany({ where: { reportId: r.id, status: "ACTIVE" }, data: { status: "COMPLETED", completedAt: new Date() } });
        await tx.repairUpdate.create({ data: { reportId: r.id, authorId: me.id, kind: "COMPLETION", message: a.note } });
      });
      await notify(r.reporterId, "REPAIR_COMPLETED", "Repair completed", `${r.code} has been repaired. ${a.note}`, link);
      break;
    case "note":
      await db.repairUpdate.create({ data: { reportId: r.id, authorId: me.id, kind: "NOTE", message: a.message } });
      break;
  }
  await audit(me.id, `gov.${a.action}`, "PotholeReport", r.id, { code: r.code }, req);
  return { ok: true };
}, { limit: 60 });
