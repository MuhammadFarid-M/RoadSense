import { db } from "./db";
import { DEFAULT_THRESHOLDS, type SeverityThresholds } from "./severity";

export type AppSettings = {
  severity: SeverityThresholds;
  duplicateRadiusM: number;
  proximityOptionsM: number[];
  communityRepairedThreshold: number;
  maintenanceMode: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  severity: DEFAULT_THRESHOLDS,
  duplicateRadiusM: 30,
  proximityOptionsM: [100, 250, 500],
  communityRepairedThreshold: 3,
  maintenanceMode: false,
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.systemSetting.findMany();
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) out[r.key] = r.value;
  return out as AppSettings;
}

export async function saveSettings(patch: Partial<AppSettings>) {
  await db.$transaction(
    Object.entries(patch).map(([key, value]) =>
      db.systemSetting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } }),
    ),
  );
}
