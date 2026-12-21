import { requirePageUser } from "@/lib/auth";
import { MyReportDetail } from "./view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser();
  return <MyReportDetail id={(await params).id} />;
}
