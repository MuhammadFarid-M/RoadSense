import { requirePageUser } from "@/lib/auth";
import { AuditView } from "./view";

export const metadata = { title: "Audit logs" };

export default async function Page() {
  await requirePageUser("ADMIN");
  return <AuditView />;
}
