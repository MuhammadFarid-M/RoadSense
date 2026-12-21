"use client";
import { CheckCircle2, MapPin, ThumbsUp, Wrench } from "lucide-react";
import { useState } from "react";
import { Button, Spinner, ErrorBox, SeverityBadge, StatusBadge, useUi } from "./ui";
import { api, fmtDate, fmtDateTime, useApi } from "@/lib/client";
import { STATUS_LABELS } from "@/lib/workflow";
import type { PublicReport } from "./ReportCard";
import { placeOf } from "./ReportCard";

type Detail = PublicReport & {
  rejectionReason: string | null;
  history: { id: string; from: string | null; to: keyof typeof STATUS_LABELS; comment: string | null; by: string; at: string }[];
  updates: { id: string; kind: string; message: string | null; photoUrl: string | null; by: string; at: string }[];
  assignment: { team: string; priority: string; targetDate: string | null; status: string } | null;
};

/** Full details of one report: photos, severity, status timeline, community confirmations. */
export function ReportDetail({ id, canVote = true, onChanged }: { id: string; canVote?: boolean; onChanged?: () => void }) {
  const { data, error, loading, reload } = useApi<{ report: Detail }>(`/api/reports/${id}`);
  const { toast } = useUi();
  const [busy, setBusy] = useState<string | null>(null);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? "Not found"} retry={reload} />;
  const r = data.report;

  async function vote(type: "STILL_EXISTS" | "REPAIRED") {
    setBusy(type);
    try {
      const on = !r.myVotes.includes(type);
      await api(`/api/reports/${r.id}/vote`, { method: "POST", json: { type, on } });
      toast("success", on ? (type === "STILL_EXISTS" ? "Thanks — confirmed that it still exists." : "Thanks — marked as repaired.") : "Vote removed.");
      await reload(); onChanged?.();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  }
  const imgs = [...r.images, ...r.updates.filter((u) => u.photoUrl && !r.images.some((i) => i.url === u.photoUrl)).map((u) => ({ id: u.id, url: u.photoUrl!, kind: u.kind }))];
  const kindLabel = (k: string) => (k === "BEFORE" || k === "BEFORE_PHOTO" ? "Before repair" : k === "AFTER" || k === "AFTER_PHOTO" ? "After repair" : "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-bold text-slate-500">{r.code}</span><SeverityBadge severity={r.severity} /><StatusBadge status={r.status} />
        {r.verified && <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" />Verified</span>}</div>
      {imgs.length > 0 && (
        <div className="flex snap-x gap-2 overflow-x-auto pb-1">
          {imgs.map((i) => (
            <figure key={i.id} className="relative shrink-0 snap-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.url} alt={`Pothole photo ${kindLabel(i.kind)}`.trim()} className="h-44 w-64 rounded-xl bg-slate-100 object-cover" />
              {kindLabel(i.kind) && <figcaption className="absolute bottom-1 left-1 rounded-md bg-navy/80 px-1.5 py-0.5 text-[10px] font-bold text-white">{kindLabel(i.kind)}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      <p className="text-sm">{r.description}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div className="col-span-2"><dt className="text-xs text-slate-500">Location</dt><dd className="flex items-start gap-1 font-semibold"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{placeOf(r)}</dd></div>
        <div><dt className="text-xs text-slate-500">Reported</dt><dd className="font-semibold">{fmtDate(r.createdAt)}</dd></div>
        <div><dt className="text-xs text-slate-500">Reported by</dt><dd className="font-semibold">{r.reporterName}</dd></div>
        <div><dt className="text-xs text-slate-500">Community confirmations</dt><dd className="font-semibold">{r.stillExists} still exists · {r.repaired} say repaired</dd></div>
        {r.department && <div><dt className="text-xs text-slate-500">Department</dt><dd className="font-semibold">{r.department}</dd></div>}
        {r.assignment && <div className="col-span-2 flex items-center gap-2 rounded-xl bg-violet-50 p-2 text-violet-800"><Wrench className="h-4 w-4" /><span>Assigned to <b>{r.assignment.team}</b> · {r.assignment.priority.toLowerCase()} priority{r.assignment.targetDate ? ` · target ${fmtDate(r.assignment.targetDate)}` : ""}</span></div>}
        {r.rejectionReason && <div className="col-span-2 rounded-xl bg-rose-50 p-2 text-rose-800"><b>Rejected:</b> {r.rejectionReason}</div>}
      </dl>
      {canVote && !["RESOLVED", "REJECTED"].includes(r.status) && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={r.myVotes.includes("STILL_EXISTS") ? "primary" : "secondary"} loading={busy === "STILL_EXISTS"} onClick={() => vote("STILL_EXISTS")} icon={<ThumbsUp className="h-4 w-4" />}>Still exists ({r.stillExists})</Button>
          <Button size="sm" variant={r.myVotes.includes("REPAIRED") ? "success" : "secondary"} loading={busy === "REPAIRED"} onClick={() => vote("REPAIRED")} icon={<Wrench className="h-4 w-4" />}>It&apos;s been repaired ({r.repaired})</Button>
        </div>
      )}
      <div>
        <h3 className="mb-2 text-sm font-bold">Status history</h3>
        <ol className="relative space-y-3 border-l-2 border-brand-100 pl-4">
          {r.history.map((h) => (
            <li key={h.id} className="relative"><span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full border-2 border-white bg-brand" />
              <div className="text-sm font-semibold">{STATUS_LABELS[h.to]}</div>
              <div className="text-xs text-slate-500">{fmtDateTime(h.at)} · {h.by}</div>{h.comment && <div className="text-xs text-slate-600">{h.comment}</div>}</li>
          ))}
        </ol>
        {r.updates.filter((u) => u.message).length > 0 && (
          <div className="mt-3 space-y-2">{r.updates.filter((u) => u.message).map((u) => <div key={u.id} className="rounded-xl bg-brand-50 p-2 text-xs"><b>{u.by}</b> · {fmtDateTime(u.at)}<div className="mt-0.5 text-sm">{u.message}</div></div>)}</div>
        )}
      </div>
    </div>
  );
}
