import Link from "next/link";
import { CheckCircle2, MapPin, Users } from "lucide-react";
import { SeverityBadge, StatusBadge } from "./ui";
import { fmtDate } from "@/lib/client";
import { formatDistance } from "@/lib/geo";

export type PublicReport = {
  id: string; code: string | null; severity: "HIGH" | "MEDIUM" | "LOW"; status: "SUBMITTED" | "UNDER_REVIEW" | "VERIFIED" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "REJECTED";
  description: string; createdAt: string; occurredAt: string; verified: boolean; reporterName: string; department: string | null;
  location: { latitude: number; longitude: number; address: string | null; area: string | null; city: string | null };
  images: { id: string; url: string; kind: string }[]; stillExists: number; repaired: number; mine: boolean; myVotes: string[]; distanceM?: number;
};

export const placeOf = (r: PublicReport) => r.location.address ?? r.location.area ?? `${r.location.latitude.toFixed(4)}, ${r.location.longitude.toFixed(4)}`;

export function ReportCard({ r, href, compact }: { r: PublicReport; href?: string; compact?: boolean }) {
  const inner = (
    <div className="flex gap-3 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={r.images[0]?.url ?? "/seed/pothole-1.svg"} alt="" className={`${compact ? "h-16 w-16" : "h-20 w-20 sm:h-24 sm:w-24"} shrink-0 rounded-xl bg-slate-100 object-cover`} loading="lazy" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs font-bold text-slate-500">{r.code}</span><SeverityBadge severity={r.severity} /><StatusBadge status={r.status} /></div>
        <p className="mt-1 flex items-start gap-1 text-sm font-semibold"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" /><span className="line-clamp-1">{placeOf(r)}</span></p>
        {!compact && <p className="line-clamp-1 text-xs text-slate-500">{r.description}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
          <span>{fmtDate(r.createdAt)}</span>
          {r.distanceM != null && <span>{formatDistance(r.distanceM)} away</span>}
          <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{r.stillExists} confirm</span>
          {r.verified && <span className="inline-flex items-center gap-1 text-emerald-600"><CheckCircle2 className="h-3 w-3" />Verified</span>}
        </div>
      </div>
    </div>
  );
  return href ? <Link href={href} className="card block transition hover:-translate-y-0.5 hover:shadow-soft">{inner}</Link> : <div className="card">{inner}</div>;
}
