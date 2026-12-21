import { requirePageUser } from "@/lib/auth";
import { AlertsView } from "./view";

export const metadata = { title: "Pothole alerts" };

export default async function Page() {
  await requirePageUser("CITIZEN", "VEHICLE_OWNER");
  return <AlertsView />;
}
