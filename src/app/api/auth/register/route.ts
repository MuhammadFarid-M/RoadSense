import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route, ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { setSessionCookie } from "@/lib/session";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { passwordRule } from "@/lib/validation";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z.string().trim().regex(/^[+0-9 -]{7,15}$/, "Enter a valid phone number").optional().or(z.literal("")),
  password: passwordRule,
  accountType: z.enum(["CITIZEN", "VEHICLE_OWNER"]).default("CITIZEN"),
});

export const POST = route(async (req) => {
  const d = await body(req, schema);
  if (await db.user.findUnique({ where: { email: d.email } })) throw new ApiError(409, "An account with this email already exists.");
  const role = await db.role.findUniqueOrThrow({ where: { name: d.accountType } });
  const user = await db.user.create({
    data: { name: d.name, email: d.email, phone: d.phone || null, passwordHash: await bcrypt.hash(d.password, 11), roleId: role.id },
  });
  await audit(user.id, "auth.register", "User", user.id, { role: d.accountType }, req);
  await notify(user.id, "SYSTEM", "Welcome to RoadSense", "Detect. Report. Track. Make roads safer. Start by exploring the map or reporting a pothole.", "/map");
  await setSessionCookie(user.id);
  return { ok: true };
}, { limit: 10, bucket: "auth" });
