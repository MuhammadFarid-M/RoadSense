import { requirePageUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ReportForm } from "@/components/ReportForm";

export const metadata = { title: "Report a pothole" };

export default async function ReportPage() {
  await requirePageUser("CITIZEN", "VEHICLE_OWNER");
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Report a pothole" subtitle="Photos, location and severity help authorities act faster." />
      <ReportForm />
    </div>
  );
}
