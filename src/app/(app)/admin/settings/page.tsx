import { requirePageUser } from "@/lib/auth";
import { SettingsView } from "./view";

export const metadata = { title: "System settings" };

export default async function Page() {
  await requirePageUser("ADMIN");
  return <SettingsView />;
}
