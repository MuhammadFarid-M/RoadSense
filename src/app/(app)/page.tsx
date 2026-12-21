import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import { HomeView } from "./home-view";

export default async function HomePage() {
  const u = await requirePageUser();
  if (u.role === "GOVERNMENT" || u.role === "ADMIN") redirect(homePathFor(u.role));
  return <HomeView name={u.name} />;
}
