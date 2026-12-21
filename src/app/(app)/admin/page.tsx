import { requirePageUser } from "@/lib/auth";
import { AdminOverview } from "./view";

export const metadata = { title: "Admin overview" };

export default async function Page() {
  await requirePageUser("ADMIN");
  return <AdminOverview />;
}
