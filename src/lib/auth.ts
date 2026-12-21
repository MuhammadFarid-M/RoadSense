import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { COOKIE, verifySession } from "./session";
import { ApiError } from "./api";
import { homePathFor, type RoleName } from "./roles";

export type CurrentUser = {
  id: string; email: string; name: string; phone: string | null;
  role: RoleName; departmentId: string | null; departmentName: string | null;
  alertRadiusM: number; alertSound: boolean; emailAlerts: boolean;
};

/** Loads the signed-in user from the DB on every request (so deactivation takes effect immediately). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const s = await verifySession((await cookies()).get(COOKIE)?.value);
  if (!s) return null;
  const u = await db.user.findUnique({ where: { id: s.uid }, include: { role: true, department: true } });
  if (!u || !u.isActive) return null;
  return {
    id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role.name as RoleName,
    departmentId: u.departmentId, departmentName: u.department?.name ?? null,
    alertRadiusM: u.alertRadiusM, alertSound: u.alertSound, emailAlerts: u.emailAlerts,
  };
});

/** For API routes: throws 401/403 ApiError. */
export async function requireUser(...roles: RoleName[]): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) throw new ApiError(401, "Please sign in to continue.");
  if (roles.length && !roles.includes(u.role)) throw new ApiError(403, "You do not have permission to do that.");
  return u;
}

/** For server-component pages/layouts: redirects instead of throwing. */
export async function requirePageUser(...roles: RoleName[]): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  if (roles.length && !roles.includes(u.role)) redirect(homePathFor(u.role));
  return u;
}
