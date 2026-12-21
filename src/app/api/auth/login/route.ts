import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route, ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { setSessionCookie } from "@/lib/session";
import { audit } from "@/lib/audit";
import { homePathFor, type RoleName } from "@/lib/roles";

const schema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email"), password: z.string().min(1, "Enter your password") });
const MAX_FAILS = 5;

export const POST = route(async (req) => {
  const d = await body(req, schema);
  const u = await db.user.findUnique({ where: { email: d.email }, include: { role: true } });
  const generic = new ApiError(401, "Incorrect email or password.");
  if (!u) { await bcrypt.compare(d.password, "$2a$11$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali"); throw generic; }
  if (u.lockedUntil && u.lockedUntil > new Date()) throw new ApiError(429, "Too many failed attempts. Try again in a few minutes.");
  if (!(await bcrypt.compare(d.password, u.passwordHash))) {
    const fails = u.failedLogins + 1;
    await db.user.update({ where: { id: u.id }, data: fails >= MAX_FAILS ? { failedLogins: 0, lockedUntil: new Date(Date.now() + 15 * 60_000) } : { failedLogins: fails } });
    await audit(u.id, "auth.login_failed", "User", u.id, { fails }, req);
    throw generic;
  }
  if (!u.isActive) throw new ApiError(403, "This account has been deactivated. Contact an administrator.");
  await db.user.update({ where: { id: u.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await audit(u.id, "auth.login", "User", u.id, undefined, req);
  await setSessionCookie(u.id);
  return { ok: true, redirect: homePathFor(u.role.name as RoleName) };
}, { limit: 15, bucket: "auth" });
