import { z } from "zod";
import { body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getSettings, saveSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { ApiError } from "@/lib/api";

export const GET = route(async () => {
  await requireUser("ADMIN");
  return { settings: await getSettings() };
});

const schema = z.object({
  severity: z.object({ highMinCm: z.number().min(1).max(100), mediumMinCm: z.number().min(0.5).max(100) }).optional(),
  duplicateRadiusM: z.number().int().min(5).max(500).optional(),
  proximityOptionsM: z.array(z.number().int().min(50).max(2000)).min(1).max(6).optional(),
  communityRepairedThreshold: z.number().int().min(1).max(50).optional(),
});

export const PATCH = route(async (req) => {
  const me = await requireUser("ADMIN");
  const d = await body(req, schema);
  if (d.severity && d.severity.mediumMinCm >= d.severity.highMinCm) throw new ApiError(400, "The medium threshold must be lower than the high threshold.");
  await saveSettings(d);
  await audit(me.id, "admin.settings_update", "SystemSetting", null, d, req);
  return { settings: await getSettings() };
});
