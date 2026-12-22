import { Shell } from "@/components/Shell";
import { requirePageUser } from "@/lib/auth";

function Demo() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") return null;
  return <div className="bg-amber-400 px-3 py-1 text-center text-xs font-bold text-navy lg:pl-64">DEMO ENVIRONMENT — sample data only. Changes may be reset.</div>;
}

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePageUser();
  return <><Demo /><Shell user={{ name: u.name, role: u.role, departmentName: u.departmentName, alertRadiusM: u.alertRadiusM, alertSound: u.alertSound }}>{children}</Shell></>;
}
