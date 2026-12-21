import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";

const schema = z.object({ status: z.enum(["ACKNOWLEDGED", "CLOSED"]), note: z.string().trim().max(500).optional() });

export const PATCH = route(async (req, { params }) => {
  const me = await requireUser("GOVERNMENT", "ADMIN");
  const d = await db.vehicleDamageReport.findFirst({
    where: { id: (await params).id, ...(me.role === "ADMIN" ? {} : { pothole: { departmentId: me.departmentId ?? "none" } }) },
  });
  if (!d) throw new ApiError(404, "Damage report not found for your department.");
  const p = await body(req, schema);
  await db.vehicleDamageReport.update({ where: { id: d.id }, data: { status: p.status, govNote: p.note ?? d.govNote } });
  await notify(d.ownerId, "DAMAGE_UPDATE", `Damage report ${p.status === "CLOSED" ? "closed" : "acknowledged"}`,
    `${d.code} was ${p.status === "CLOSED" ? "closed" : "acknowledged"} by the authorities.${p.note ? ` Note: ${p.note}` : ""} (This is an acknowledgement, not a compensation decision.)`, `/vehicle-damage/${d.id}`);
  await audit(me.id, "gov.damage_status", "VehicleDamageReport", d.id, p, req);
  return { ok: true };
});
