import { requirePageUser } from "@/lib/auth";
import { ComplaintDetail } from "./view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser("GOVERNMENT", "ADMIN");
  return <ComplaintDetail id={(await params).id} />;
}
