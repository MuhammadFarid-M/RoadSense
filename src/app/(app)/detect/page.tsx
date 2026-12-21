import { requirePageUser } from "@/lib/auth";
import { DetectView } from "./detect-view";

export const metadata = { title: "Detect pothole" };

export default async function DetectPage() {
  await requirePageUser("CITIZEN", "VEHICLE_OWNER");
  return <DetectView />;
}
