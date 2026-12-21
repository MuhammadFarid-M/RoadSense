import { requirePageUser } from "@/lib/auth";
import { CommunityView } from "./view";

export const metadata = { title: "Community road conditions" };

export default async function Page({ searchParams }: { searchParams: Promise<{ focus?: string }> }) {
  const u = await requirePageUser();
  return <CommunityView focus={(await searchParams).focus} canVote={u.role === "CITIZEN" || u.role === "VEHICLE_OWNER"} />;
}
