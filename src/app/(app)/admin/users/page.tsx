import { requirePageUser } from "@/lib/auth";
import { UsersView } from "./view";

export const metadata = { title: "User management" };

export default async function Page() {
  const u = await requirePageUser("ADMIN");
  return <UsersView meId={u.id} />;
}
