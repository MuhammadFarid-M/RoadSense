import { requirePageUser } from "@/lib/auth";
import { MapPageView } from "./map-view";

export const metadata = { title: "Road map" };

export default async function MapPage() {
  const u = await requirePageUser();
  return <MapPageView role={u.role} />;
}
