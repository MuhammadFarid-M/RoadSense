import { requirePageUser } from "@/lib/auth";
import { DepartmentsView } from "./view";

export const metadata = { title: "Departments" };

export default async function Page() {
  await requirePageUser("ADMIN");
  return <DepartmentsView />;
}
