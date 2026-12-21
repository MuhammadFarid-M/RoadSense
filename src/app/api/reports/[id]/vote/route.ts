import { z } from "zod";
import { ApiError, body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { notifyMany } from "@/lib/notify";

const schema = z.object({ type: z.enum(["STILL_EXISTS", "REPAIRED"]), on: z.boolean().default(true) });

/** Community confirmation: "still exists" / "has been repaired". Toggle per user. */
export const POST = route(async (req, { params }) => {
  const me = await requireUser("CITIZEN", "VEHICLE_OWNER");
  const { id } = await params;
  const { type, on } = await body(req, schema);
  const r = await db.potholeReport.findUnique({ where: { id }, include: { department: true } });
  if (!r || r.isHidden || r.status === "REJECTED") throw new ApiError(404, "Report not found.");
  const opposite = type === "STILL_EXISTS" ? "REPAIRED" : "STILL_EXISTS";
  if (on) {
    await db.communityConfirmation.deleteMany({ where: { reportId: id, userId: me.id, type: opposite } });
    await db.communityConfirmation.upsert({ where: { reportId_userId_type: { reportId: id, userId: me.id, type } }, create: { reportId: id, userId: me.id, type }, update: {} });
  } else {
    await db.communityConfirmation.deleteMany({ where: { reportId: id, userId: me.id, type } });
  }
  const counts = await db.communityConfirmation.groupBy({ by: ["type"], where: { reportId: id }, _count: true });
  const n = (t: string) => counts.find((c) => c.type === t)?._count ?? 0;

  if (on && type === "REPAIRED" && r.status !== "RESOLVED") {
    const { communityRepairedThreshold } = await getSettings();
    if (n("REPAIRED") === communityRepairedThreshold && r.departmentId) {
      const officials = await db.user.findMany({ where: { departmentId: r.departmentId, role: { name: "GOVERNMENT" }, isActive: true }, select: { id: true } });
      await notifyMany(officials.map((o) => o.id), "SYSTEM", "Community says a pothole is repaired", `${r.code}: ${communityRepairedThreshold} citizens report it as repaired. Please verify.`, `/gov/complaints/${r.id}`);
    }
  }
  return { stillExists: n("STILL_EXISTS"), repaired: n("REPAIRED"), myVotes: (await db.communityConfirmation.findMany({ where: { reportId: id, userId: me.id } })).map((c) => c.type) };
}, { limit: 60 });
