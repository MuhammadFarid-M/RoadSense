import { requirePageUser } from "@/lib/auth";
import { DamageDetail } from "./view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser("VEHICLE_OWNER");
  return <DamageDetail id={(await params).id} />;
}
