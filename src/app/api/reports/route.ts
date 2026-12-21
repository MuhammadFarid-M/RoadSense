import { Prisma, type ReportStatus, type Severity } from "@prisma/client";
import { z } from "zod";
import { ApiError, query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { reportInclude, publicReport } from "@/lib/dto";
import { nearbyReports, publicWhere, withVotes } from "@/lib/report-queries";
import { getSettings } from "@/lib/settings";
import { filesFrom, saveUpload } from "@/lib/storage";
import { departmentFor } from "@/lib/departments";
import { reportCode } from "@/lib/workflow";
import { notify, notifyMany, sendDepartmentWebhook } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { validCoord } from "@/lib/geo";

const listQuery = z.object({
  scope: z.enum(["mine", "community", "map"]).default("community"),
  severity: z.string().optional(), status: z.string().optional(), q: z.string().max(100).optional(),
  lat: z.coerce.number().optional(), lng: z.coerce.number().optional(), radius: z.coerce.number().min(50).max(50000).optional(),
  includeResolved: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(12),
});

export const GET = route(async (req) => {
  const me = await requireUser();
  const p = query(req, listQuery);
  const sevs = p.severity?.split(",").filter((s) => ["HIGH", "MEDIUM", "LOW"].includes(s)) as Severity[] | undefined;
  const stats = p.status?.split(",").filter(Boolean) as ReportStatus[] | undefined;
  const where: Prisma.PotholeReportWhereInput = p.scope === "mine" ? { reporterId: me.id } : { ...publicWhere };
  if (sevs?.length) where.severity = { in: sevs };
  if (stats?.length) where.status = { in: stats };
  else if (p.scope !== "mine" && p.includeResolved !== "true") where.status = { notIn: ["RESOLVED", "REJECTED"] };
  if (p.q) {
    where.OR = [
      { code: { contains: p.q, mode: "insensitive" } }, { description: { contains: p.q, mode: "insensitive" } },
      { location: { OR: [{ address: { contains: p.q, mode: "insensitive" } }, { area: { contains: p.q, mode: "insensitive" } }] } },
    ];
  }
  const origin = p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : undefined;

  if (origin && p.radius) {
    const rows = (await nearbyReports(origin.lat, origin.lng, p.radius, where));
    const total = rows.length;
    const page = rows.slice((p.page - 1) * p.pageSize, p.page * p.pageSize);
    return { items: await withVotes(page, me.id, origin), total, page: p.page, pageSize: p.pageSize };
  }
  // Map scope returns everything (capped) without pagination so every marker can be drawn.
  const take = p.scope === "map" ? 1000 : p.pageSize;
  const [rows, total] = await Promise.all([
    db.potholeReport.findMany({ where, include: reportInclude, orderBy: { createdAt: "desc" }, take, skip: p.scope === "map" ? 0 : (p.page - 1) * p.pageSize }),
    db.potholeReport.count({ where }),
  ]);
  return { items: await withVotes(rows, me.id, origin), total, page: p.page, pageSize: take };
});

const dataSchema = z.object({
  latitude: z.number(), longitude: z.number(),
  address: z.string().trim().max(300).optional().nullable(), area: z.string().trim().max(100).optional().nullable(), city: z.string().trim().max(100).optional().nullable(),
  severity: z.enum(["HIGH", "MEDIUM", "LOW"], { message: "Select a severity" }),
  description: z.string().trim().min(10, "Describe the pothole in at least 10 characters").max(1000),
  occurredAt: z.string().refine((s) => !isNaN(Date.parse(s)), "Enter a valid date and time"),
  notifyDepartment: z.boolean().default(false),
  force: z.boolean().default(false),
  detection: z.object({
    modelName: z.string(), modelVersion: z.string().optional(), imageWidth: z.number().optional(), imageHeight: z.number().optional(),
    count: z.number(), maxConfidence: z.number().nullable().optional(), severity: z.enum(["HIGH", "MEDIUM", "LOW"]).nullable().optional(), detections: z.array(z.unknown()),
  }).optional(),
});

export const POST = route(async (req) => {
  const me = await requireUser("CITIZEN", "VEHICLE_OWNER");
  const form = await req.formData();
  let raw: unknown;
  try { raw = JSON.parse(String(form.get("data") ?? "{}")); } catch { throw new ApiError(400, "Invalid form data."); }
  const d = dataSchema.parse(raw);
  if (!validCoord(d.latitude, d.longitude)) throw new ApiError(400, "Location coordinates are invalid.");
  if (new Date(d.occurredAt).getTime() > Date.now() + 5 * 60_000) throw new ApiError(400, "The date and time cannot be in the future.");
  const files = filesFrom(form, "photos", 6);
  if (!files.length) throw new ApiError(400, "Please upload at least one photograph.");

  const settings = await getSettings();
  if (!d.force) {
    const dups = await nearbyReports(d.latitude, d.longitude, settings.duplicateRadiusM, { status: { notIn: ["RESOLVED"] } });
    if (dups.length) {
      throw new ApiError(409, `A similar report already exists within ${settings.duplicateRadiusM} m of this spot.`, {
        duplicates: (await withVotes(dups.slice(0, 3), me.id, { lat: d.latitude, lng: d.longitude })), duplicate: true,
      });
    }
  }

  const uploaded = await Promise.all(files.map((f) => saveUpload(f)));
  const dept = await departmentFor(d.latitude, d.longitude);
  const year = new Date().getFullYear();

  const report = await db.$transaction(async (tx) => {
    const loc = await tx.location.create({ data: { latitude: d.latitude, longitude: d.longitude, address: d.address || null, area: d.area || null, city: d.city || null } });
    const r = await tx.potholeReport.create({
      data: {
        reporterId: me.id, locationId: loc.id, departmentId: dept?.id, severity: d.severity, description: d.description,
        occurredAt: new Date(d.occurredAt), notifyDepartment: d.notifyDepartment,
        images: { create: uploaded.map((u) => ({ url: u.url, uploadedById: me.id })) },
        history: { create: { toStatus: "SUBMITTED", comment: "Report submitted", changedById: me.id } },
      },
    });
    const code = reportCode(year, r.seq);
    await tx.potholeReport.update({ where: { id: r.id }, data: { code } });
    if (d.detection) {
      await tx.potholeDetection.create({
        data: { reportId: r.id, userId: me.id, modelName: d.detection.modelName, modelVersion: d.detection.modelVersion, imageWidth: d.detection.imageWidth, imageHeight: d.detection.imageHeight,
          count: d.detection.count, maxConfidence: d.detection.maxConfidence ?? null, severity: d.detection.severity ?? null, detections: d.detection.detections as Prisma.InputJsonValue },
      });
    }
    return { ...r, code };
  });

  let notified: { officials: number; webhook: "sent" | "failed" | "not_configured" } | null = null;
  if (d.notifyDepartment && dept) {
    const officials = await db.user.findMany({ where: { departmentId: dept.id, isActive: true, role: { name: "GOVERNMENT" } }, select: { id: true } });
    await notifyMany(officials.map((o) => o.id), "NEW_COMPLAINT", `New ${d.severity.toLowerCase()} severity complaint`, `${report.code} — ${d.address ?? d.area ?? "location pinned on map"}`, `/gov/complaints/${report.id}`);
    const webhook = await sendDepartmentWebhook({ code: report.code, severity: d.severity, latitude: d.latitude, longitude: d.longitude, address: d.address, description: d.description, department: dept.code });
    notified = { officials: officials.length, webhook };
  }
  await notify(me.id, "REPORT_SUBMITTED", "Report submitted", `Your report ${report.code} was received${d.notifyDepartment ? " and sent to the department" : ""}.`, `/my-reports/${report.id}`);
  await audit(me.id, "report.create", "PotholeReport", report.id, { code: report.code, severity: d.severity }, req);

  const full = await db.potholeReport.findUniqueOrThrow({ where: { id: report.id }, include: reportInclude });
  return { report: publicReport(full, { mine: true }), notified, department: dept?.name ?? null };
}, { limit: 20, bucket: "report-create" });
