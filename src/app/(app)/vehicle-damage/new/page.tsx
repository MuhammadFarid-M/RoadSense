import { requirePageUser } from "@/lib/auth";
import { NewDamage } from "./view";

export const metadata = { title: "Report vehicle damage" };

export default async function Page({ searchParams }: { searchParams: Promise<{ pothole?: string }> }) {
  await requirePageUser("VEHICLE_OWNER");
  return <NewDamage pothole={(await searchParams).pothole} />;
}
