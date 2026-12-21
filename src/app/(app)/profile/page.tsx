import { requirePageUser } from "@/lib/auth";
import { ProfileView } from "./view";

export const metadata = { title: "Profile" };

export default async function Page() {
  const u = await requirePageUser();
  return <ProfileView user={u} />;
}
