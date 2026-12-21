import { z } from "zod";
import { body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { emailConfigured } from "@/lib/notify";

export const GET = route(async () => ({ user: await requireUser(), emailConfigured: emailConfigured() }));

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().regex(/^[+0-9 -]{7,15}$/, "Enter a valid phone number").or(z.literal("")).optional(),
  alertRadiusM: z.number().int().min(50).max(2000).optional(),
  alertSound: z.boolean().optional(),
  emailAlerts: z.boolean().optional(),
  becomeVehicleOwner: z.literal(true).optional(),
});

export const PATCH = route(async (req) => {
  const me = await requireUser();
  const d = await body(req, schema);
  const { becomeVehicleOwner, phone, ...rest } = d;
  const data: Record<string, unknown> = { ...rest };
  if (phone !== undefined) data.phone = phone || null;
  if (becomeVehicleOwner && me.role === "CITIZEN") data.roleId = (await db.role.findUniqueOrThrow({ where: { name: "VEHICLE_OWNER" } })).id;
  await db.user.update({ where: { id: me.id }, data });
  await audit(me.id, "profile.update", "User", me.id, { fields: Object.keys(d) }, req);
  return { ok: true };
});
