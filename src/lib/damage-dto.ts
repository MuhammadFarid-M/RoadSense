import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { damageTotals } from "./damage";

export const componentSchema = z.object({
  component: z.enum(["TYRES", "WHEELS_RIMS", "SUSPENSION", "SHOCK_ABSORBERS", "STEERING", "UNDERCARRIAGE", "OTHER"]),
  otherLabel: z.string().trim().max(60).optional().nullable(),
  action: z.enum(["REPAIR", "REPLACE"]).default("REPAIR"),
  repairCost: z.number().min(0).max(10_000_000).default(0),
  replacementCost: z.number().min(0).max(10_000_000).default(0),
});

export const damageInclude = { vehicle: true, components: true, location: true, images: true, estimates: true, pothole: { select: { id: true, code: true, severity: true, status: true } } } as const;

export function damageDto(d: Prisma.VehicleDamageReportGetPayload<{ include: typeof damageInclude }>) {
  const totals = damageTotals(d.components, d.labourCost);
  return { id: d.id, code: d.code, status: d.status, govNote: d.govNote, incidentAt: d.incidentAt, createdAt: d.createdAt, description: d.description, howItHappened: d.howItHappened,
    vehicle: { registration: d.vehicle.registration, type: d.vehicle.type, model: d.vehicle.model },
    location: d.location, pothole: d.pothole, images: d.images, estimates: d.estimates, components: d.components, labourCost: d.labourCost, totals };
}

