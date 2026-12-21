import { requirePageUser } from "@/lib/auth";
import { AnalyticsView } from "./view";

export const metadata = { title: "Analytics" };

export default async function Page() {
  await requirePageUser("GOVERNMENT", "ADMIN");
  return <AnalyticsView />;
}
