import { z } from "zod";
import { componentSchema } from "@/lib/damage-dto";
import { ApiError, query, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { filesFrom, saveUpload } from "@/lib/storage";
import { damageCode } from "@/lib/workflow";
import { damageDto, damageInclude as include } from "@/lib/damage-dto";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { validCoord } from "@/lib/geo";

const create = z.object({
  registration: z.string().trim().toUpperCase().regex(/^[A-Z0-9 -]{4,15}$/, "Enter a valid registration number"),
  vehicleType: z.enum(["CAR", "BIKE", "SCOOTER", "TRUCK", "OTHER"]),
  vehicleModel: z.string().trim().min(2, "Enter the vehicle model").max(80),
  incidentAt: z.string().refine((s) => !isNaN(Date.parse(s)), "Enter a valid incident date"),
  latitude: z.number(), longitude: z.number(),
  address: z.string().trim().max(300).optional().nullable(), area: z.string().trim().max(100).optional().nullable(), city: z.string().trim().max(100).optional().nullable(),
  potholeCode: z.string().trim().optional().nullable(),
  description: z.string().trim().min(10, "Describe the damage (min 10 characters)").max(2000),
  howItHappened: z.string().trim().max(2000).optional().nullable(),
  components: z.array(componentSchema).min(1, "Select at least one damaged component"),
  labourCost: z.number().min(0).max(10_000_000).default(0),
});

export const GET = route(async (req) => {
  const me = await requireUser("VEHICLE_OWNER");
  const page = Number(new URL(req.url).searchParams.get("page") ?? 1);
  const [rows, total] = await Promise.all([
    db.vehicleDamageReport.findMany({ where: { ownerId: me.id }, include, orderBy: { createdAt: "desc" }, take: 20, skip: (Math.max(page, 1) - 1) * 20 }),
    db.vehicleDamageReport.count({ where: { ownerId: me.id } }),
  ]);
  return { items: rows.map(damageDto), total };
});

export const POST = route(async (req) => {
  const me = await requireUser("VEHICLE_OWNER");
  const form = await req.formData();
  let raw: unknown;
  try { raw = JSON.parse(String(form.get("data") ?? "{}")); } catch { throw new ApiError(400, "Invalid form data."); }
  const d = create.parse(raw);
  if (!validCoord(d.latitude, d.longitude)) throw new ApiError(400, "Incident location is invalid.");
  if (new Date(d.incidentAt).getTime() > Date.now() + 5 * 60_000) throw new ApiError(400, "Incident date cannot be in the future.");
  if (d.components.some((c) => c.component === "OTHER" && !c.otherLabel)) throw new ApiError(400, "Name the 'Other' damaged component.");
  const photos = filesFrom(form, "photos", 8);
  if (!photos.length) throw new ApiError(400, "Upload at least one photograph of the damage.");

  let pothole = null;
  if (d.potholeCode) {
    pothole = await db.potholeReport.findFirst({ where: { code: d.potholeCode.toUpperCase(), isHidden: false } });
    if (!pothole) throw new ApiError(400, `No pothole report found with ID ${d.potholeCode}.`);
  }
  const uploaded = await Promise.all(photos.map((f) => saveUpload(f)));
  const year = new Date().getFullYear();

  const created = await db.$transaction(async (tx) => {
    const vehicle = await tx.vehicleDetail.upsert({
      where: { ownerId_registration: { ownerId: me.id, registration: d.registration } },
      create: { ownerId: me.id, registration: d.registration, type: d.vehicleType, model: d.vehicleModel },
      update: { type: d.vehicleType, model: d.vehicleModel },
    });
    const loc = await tx.location.create({ data: { latitude: d.latitude, longitude: d.longitude, address: d.address || null, area: d.area || null, city: d.city || null } });
    const n = (await tx.vehicleDamageReport.count()) + 1;
    return tx.vehicleDamageReport.create({
      data: {
        code: `${damageCode(year, n)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        ownerId: me.id, vehicleId: vehicle.id, potholeId: pothole?.id, locationId: loc.id, incidentAt: new Date(d.incidentAt),
        description: d.description, howItHappened: d.howItHappened || null, labourCost: d.labourCost,
        components: { create: d.components.map((c) => ({ ...c, otherLabel: c.component === "OTHER" ? c.otherLabel : null })) },
        images: { create: uploaded.map((u) => ({ url: u.url })) },
      },
      include,
    });
  });
  await audit(me.id, "damage.create", "VehicleDamageReport", created.id, { code: created.code }, req);
  await notify(me.id, "DAMAGE_UPDATE", "Vehicle damage report saved", `${created.code} for ${d.registration} was recorded. Amounts are your own estimates, not verified quotations.`, `/vehicle-damage/${created.id}`);
  return { report: damageDto(created) };
}, { limit: 20, bucket: "damage-create" });
