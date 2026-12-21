import { requirePageUser } from "@/lib/auth";
import { MyReportsView } from "./view";

export const metadata = { title: "My reports" };

export default async function Page() {
  await requirePageUser("CITIZEN", "VEHICLE_OWNER");
  return <MyReportsView />;
}
