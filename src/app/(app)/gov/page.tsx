import { requirePageUser } from "@/lib/auth";
import { GovDashboard } from "./view";

export const metadata = { title: "Government dashboard" };

export default async function Page() {
  const u = await requirePageUser("GOVERNMENT");
  return <GovDashboard department={u.departmentName ?? "Department"} />;
}
