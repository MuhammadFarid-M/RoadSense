import type { ReportStatus } from "@prisma/client";

export const STATUS_LABELS: Record<ReportStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  VERIFIED: "Verified",
  ASSIGNED: "Assigned for Repair",
  IN_PROGRESS: "Repair in Progress",
  RESOLVED: "Resolved",
  REJECTED: "Rejected",
};

export const STATUS_ORDER: ReportStatus[] = ["SUBMITTED", "UNDER_REVIEW", "VERIFIED", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "REJECTED"];

/** Allowed manual transitions. ASSIGNED is normally reached via the "assign repair team" action. */
export const TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["VERIFIED", "REJECTED"],
  VERIFIED: ["ASSIGNED", "REJECTED"],
  ASSIGNED: ["IN_PROGRESS", "VERIFIED"],
  IN_PROGRESS: ["RESOLVED", "ASSIGNED"],
  RESOLVED: [],
  REJECTED: [],
};

export const canTransition = (from: ReportStatus, to: ReportStatus) => TRANSITIONS[from].includes(to);

export const reportCode = (year: number, seq: number) => `RS-${year}-${String(seq).padStart(6, "0")}`;
export const damageCode = (year: number, n: number) => `VD-${year}-${String(n).padStart(6, "0")}`;

export const DAMAGE_COMPONENTS = [
  { value: "TYRES", label: "Tyres" },
  { value: "WHEELS_RIMS", label: "Wheels and rims" },
  { value: "SUSPENSION", label: "Suspension" },
  { value: "SHOCK_ABSORBERS", label: "Shock absorbers" },
  { value: "STEERING", label: "Steering system" },
  { value: "UNDERCARRIAGE", label: "Undercarriage" },
  { value: "OTHER", label: "Other" },
] as const;
