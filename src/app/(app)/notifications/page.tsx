import { requirePageUser } from "@/lib/auth";
import { NotificationsView } from "./view";

export const metadata = { title: "Notifications" };

export default async function Page() {
  await requirePageUser();
  return <NotificationsView />;
}
