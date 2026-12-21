import { route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { analytics } from "@/lib/analytics";
import { govWhere } from "@/lib/gov-scope";

export const GET = route(async () => {
  const me = await requireUser("GOVERNMENT", "ADMIN");
  govWhere(me); // ensures department linkage
  return analytics(me.role === "ADMIN" ? null : me.departmentId);
});
