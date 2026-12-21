import { z } from "zod";
import { body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const GET = route(async (req) => {
  const me = await requireUser();
  const unreadOnly = new URL(req.url).searchParams.get("unread") === "true";
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: me.id, ...(unreadOnly ? { isRead: false } : {}) }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.notification.count({ where: { userId: me.id, isRead: false } }),
  ]);
  return { items, unread };
});

const schema = z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() });

export const PATCH = route(async (req) => {
  const me = await requireUser();
  const d = await body(req, schema);
  await db.notification.updateMany({ where: { userId: me.id, ...(d.all ? {} : { id: { in: d.ids ?? [] } }) }, data: { isRead: true } });
  return { ok: true };
});

export const DELETE = route(async (req) => {
  const me = await requireUser();
  const id = new URL(req.url).searchParams.get("id");
  await db.notification.deleteMany({ where: { userId: me.id, ...(id ? { id } : {}) } });
  return { ok: true };
});
