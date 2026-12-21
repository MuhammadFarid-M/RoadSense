import { route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { damageTotals } from "@/lib/damage";

/** Vehicle-damage claims linked to potholes in the official's department. */
export const GET = route(async () => {
  const me = await requireUser("GOVERNMENT", "ADMIN");
  const rows = await db.vehicleDamageReport.findMany({
    where: me.role === "ADMIN" ? { potholeId: { not: null } } : { pothole: { departmentId: me.departmentId ?? "none" } },
    include: { vehicle: true, components: true, owner: { select: { name: true } }, pothole: { select: { id: true, code: true, severity: true } }, location: true }, orderBy: { createdAt: "desc" }, take: 200,
  });
  return { items: rows.map((d) => ({ id: d.id, code: d.code, owner: d.owner.name, vehicle: `${d.vehicle.registration} · ${d.vehicle.model}`, incidentAt: d.incidentAt, status: d.status, govNote: d.govNote,
    pothole: d.pothole, location: d.location.address ?? d.location.area, total: damageTotals(d.components, d.labourCost).total, description: d.description })) };
});
