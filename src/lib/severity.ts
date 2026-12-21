import type { Severity } from "@prisma/client";

export type SeverityThresholds = { highMinCm: number; mediumMinCm: number };
/** Initial project thresholds: High > 10 cm, Medium 5–10 cm, Low < 5 cm. Configurable by admins (system settings). */
export const DEFAULT_THRESHOLDS: SeverityThresholds = { highMinCm: 10, mediumMinCm: 5 };

export function classifyDepth(depthCm: number, t: SeverityThresholds = DEFAULT_THRESHOLDS): Severity {
  if (depthCm > t.highMinCm) return "HIGH";
  if (depthCm >= t.mediumMinCm) return "MEDIUM";
  return "LOW";
}

export const SEVERITY_META: Record<Severity, { label: string; color: string; bg: string; text: string; rank: number }> = {
  HIGH: { label: "High", color: "#DC2626", bg: "bg-red-100", text: "text-red-700", rank: 3 },
  MEDIUM: { label: "Medium", color: "#F59E0B", bg: "bg-amber-100", text: "text-amber-700", rank: 2 },
  LOW: { label: "Low", color: "#2563EB", bg: "bg-blue-100", text: "text-blue-700", rank: 1 },
};
