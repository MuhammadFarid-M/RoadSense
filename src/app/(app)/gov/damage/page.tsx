import { requirePageUser } from "@/lib/auth";
import { GovDamageView } from "./view";

export const metadata = { title: "Vehicle damage claims" };

export default async function Page() {
  await requirePageUser("GOVERNMENT", "ADMIN");
  return <GovDamageView />;
}
