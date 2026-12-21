import { requirePageUser } from "@/lib/auth";
import { DamageHub } from "./view";

export const metadata = { title: "Vehicle damage" };

export default async function Page() {
  const u = await requirePageUser("CITIZEN", "VEHICLE_OWNER");
  return <DamageHub isOwner={u.role === "VEHICLE_OWNER"} />;
}
