import type { Prisma } from "@prisma/client";

export const reportInclude = {
  location: true,
  images: { orderBy: { createdAt: "asc" } },
  reporter: { select: { id: true, name: true } },
  department: { select: { id: true, name: true, code: true } },
  _count: { select: { confirmations: true } },
} satisfies Prisma.PotholeReportInclude;

export type ReportRow = Prisma.PotholeReportGetPayload<{ include: typeof reportInclude }>;

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? "Citizen";

/** Public-safe view of a report. Never exposes email/phone; reporter shown by first name only. */
export function publicReport(r: ReportRow, extra: { stillExists?: number; repaired?: number; mine?: boolean; myVotes?: string[]; distanceM?: number } = {}) {
  return {
    id: r.id, code: r.code, severity: r.severity, status: r.status, description: r.description,
    occurredAt: r.occurredAt, createdAt: r.createdAt, verified: ["VERIFIED", "ASSIGNED", "IN_PROGRESS", "RESOLVED"].includes(r.status),
    location: { latitude: r.location.latitude, longitude: r.location.longitude, address: r.location.address, area: r.location.area, city: r.location.city },
    images: r.images.map((i) => ({ id: i.id, url: i.url, kind: i.kind })),
    reporterName: firstName(r.reporter.name),
    department: r.department?.name ?? null,
    stillExists: extra.stillExists ?? 0, repaired: extra.repaired ?? 0,
    mine: !!extra.mine, myVotes: extra.myVotes ?? [], distanceM: extra.distanceM,
  };
}
