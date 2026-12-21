import { route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const GET = route(async () => {
  const me = await requireUser("VEHICLE_OWNER");
  return { vehicles: await db.vehicleDetail.findMany({ where: { ownerId: me.id }, orderBy: { createdAt: "desc" } }) };
});
