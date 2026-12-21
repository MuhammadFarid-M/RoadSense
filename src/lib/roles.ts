export type RoleName = "CITIZEN" | "VEHICLE_OWNER" | "GOVERNMENT" | "ADMIN";

export const ROLE_LABELS: Record<RoleName, string> = {
  CITIZEN: "Citizen / Driver",
  VEHICLE_OWNER: "Vehicle Owner",
  GOVERNMENT: "Government Authority",
  ADMIN: "Administrator",
};

/** Vehicle owners inherit every citizen permission. */
export const isCitizenLike = (r: RoleName) => r === "CITIZEN" || r === "VEHICLE_OWNER";
export const canReportVehicleDamage = (r: RoleName) => r === "VEHICLE_OWNER";
export const isGov = (r: RoleName) => r === "GOVERNMENT" || r === "ADMIN";

export function homePathFor(r: RoleName) {
  if (r === "ADMIN") return "/admin";
  if (r === "GOVERNMENT") return "/gov";
  return "/";
}
