import type { NextRequest } from "next/server";
import { db } from "./db";
import { clientIp } from "./api";

export async function audit(actorId: string | null, action: string, entity: string, entityId?: string | null, details?: Record<string, unknown>, req?: NextRequest) {
  try {
    await db.auditLog.create({
      data: { actorId, action, entity, entityId: entityId ?? null, details: (details ?? undefined) as never, ip: req ? clientIp(req) : null },
    });
  } catch (e) {
    console.error("[audit] failed", e);
  }
}
