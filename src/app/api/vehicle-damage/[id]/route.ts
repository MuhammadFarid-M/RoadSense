import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { componentSchema, damageDto, damageInclude } from "@/lib/damage-dto";

async function own(id: string, userId: string) {
  const d = await db.vehicleDamageReport.findFirst({ where: { id, ownerId: userId }, include: damageInclude });
  if (!d) throw new ApiError(404, "Damage report not found.");
  return d;
}

export const GET = route(async (_req, { params }) => {
  const me = await requireUser("VEHICLE_OWNER");
  return { report: damageDto(await own((await params).id, me.id)) };
});

const patch = z.object({
  description: z.string().trim().min(10).max(2000).optional(),
  howItHappened: z.string().trim().max(2000).nullable().optional(),
  labourCost: z.number().min(0).max(10_000_000).optional(),
  components: z.array(componentSchema).min(1).optional(),
});

export const PATCH = route(async (req, { params }) => {
  const me = await requireUser("VEHICLE_OWNER");
  const d = await own((await params).id, me.id);
  const p = await body(req, patch);
  await db.$transaction(async (tx) => {
    if (p.components) {
      await tx.damageComponent.deleteMany({ where: { damageId: d.id } });
      await tx.damageComponent.createMany({ data: p.components.map((c) => ({ ...c, damageId: d.id, otherLabel: c.component === "OTHER" ? c.otherLabel : null })) });
    }
    await tx.vehicleDamageReport.update({ where: { id: d.id }, data: { description: p.description, howItHappened: p.howItHappened, labourCost: p.labourCost } });
  });
  await audit(me.id, "damage.update", "VehicleDamageReport", d.id, { fields: Object.keys(p) }, req);
  return { report: damageDto(await own(d.id, me.id)) };
});

export const DELETE = route(async (req, { params }) => {
  const me = await requireUser("VEHICLE_OWNER");
  const d = await own((await params).id, me.id);
  await db.vehicleDamageReport.delete({ where: { id: d.id } });
  await audit(me.id, "damage.delete", "VehicleDamageReport", d.id, { code: d.code }, req);
  return { ok: true };
});
