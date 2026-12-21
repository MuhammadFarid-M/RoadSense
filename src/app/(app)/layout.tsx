import { Shell } from "@/components/Shell";
import { requirePageUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePageUser();
  return <Shell user={{ name: u.name, role: u.role, departmentName: u.departmentName, alertRadiusM: u.alertRadiusM, alertSound: u.alertSound }}>{children}</Shell>;
}
