import { requirePageUser } from "@/lib/auth";
import { ModerationView } from "./view";

export const metadata = { title: "Moderation" };

export default async function Page() {
  await requirePageUser("ADMIN");
  return <ModerationView />;
}
