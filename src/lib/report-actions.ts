import type { Prisma, ReportStatus } from "@prisma/client";
import { ApiError } from "./api";
import { STATUS_LABELS, canTransition } from "./workflow";

/** Validates a workflow transition and records timestamped history. */
export async function transition(tx: Prisma.TransactionClient, report: { id: string; status: ReportStatus }, to: ReportStatus, byId: string, comment?: string) {
  if (!canTransition(report.status, to))
    throw new ApiError(409, `A report that is "${STATUS_LABELS[report.status]}" cannot move to "${STATUS_LABELS[to]}".`);
  await tx.potholeReport.update({
    where: { id: report.id },
    data: {
      status: to,
      ...(to === "VERIFIED" ? { verifiedAt: new Date() } : {}),
      ...(to === "RESOLVED" ? { resolvedAt: new Date() } : {}),
      ...(to === "REJECTED" ? { rejectionReason: comment } : {}),
    },
  });
  await tx.reportStatusHistory.create({ data: { reportId: report.id, fromStatus: report.status, toStatus: to, comment, changedById: byId } });
}
