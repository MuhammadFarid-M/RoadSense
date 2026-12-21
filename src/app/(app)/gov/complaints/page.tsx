import { requirePageUser } from "@/lib/auth";
import { ComplaintsView } from "./view";

export const metadata = { title: "Complaints" };

export default async function Page() {
  await requirePageUser("GOVERNMENT", "ADMIN");
  return <ComplaintsView />;
}
