"use client";
import { useEffect, useState } from "react";
import { Crosshair, Search, Users } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, Modal, PageHeader, Pagination, Spinner, cx, useUi } from "@/components/ui";
import { ReportCard, type PublicReport } from "@/components/ReportCard";
import { ReportDetail } from "@/components/ReportDetail";
import { getPosition, useApi, useDebounced } from "@/lib/client";

export function CommunityView({ focus, canVote }: { focus?: string; canVote: boolean }) {
  const { toast } = useUi();
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const [sev, setSev] = useState("");
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(1000);
  const [resolved, setResolved] = useState(false);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(focus ?? null);
  useEffect(() => setPage(1), [dq, sev, near, radius, resolved]);

  const qs = new URLSearchParams({ scope: "community", page: String(page), pageSize: "9", includeResolved: String(resolved) });
  if (dq) qs.set("q", dq);
  if (sev) qs.set("severity", sev);
  if (near) { qs.set("lat", String(near.lat)); qs.set("lng", String(near.lng)); qs.set("radius", String(radius)); }
  const { data, error, loading, reload } = useApi<{ items: PublicReport[]; total: number; pageSize: number }>(`/api/reports?${qs}`);

  async function useNear() { try { const p = await getPosition(); setNear({ lat: p.lat, lng: p.lng }); } catch (e) { toast("error", (e as Error).message); } }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Community road conditions" subtitle="Reports from your neighbours. Confirm what you still see — it helps authorities prioritise and keeps the map accurate." />
      <Card className="mb-4 space-y-3 p-4">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" placeholder="Search by area, road, report ID or description" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search reports" /></div>
        <div className="flex flex-wrap items-center gap-2">
          {[["", "All severities"], ["HIGH", "High"], ["MEDIUM", "Medium"], ["LOW", "Low"]].map(([v, l]) => (
            <button key={v} aria-pressed={sev === v} onClick={() => setSev(v)} className={cx("rounded-full px-3 py-1 text-sm font-semibold", sev === v ? "bg-brand text-white" : "bg-slate-100 text-slate-600 hover:bg-brand-50")}>{l}</button>
          ))}
          <span className="mx-1 h-5 w-px bg-slate-200" />
          {near ? (<><select className="input !w-auto !py-1.5" value={radius} onChange={(e) => setRadius(Number(e.target.value))} aria-label="Radius">{[500, 1000, 3000, 5000].map((r) => <option key={r} value={r}>Within {r >= 1000 ? `${r / 1000} km` : `${r} m`}</option>)}</select><Button size="sm" variant="ghost" onClick={() => setNear(null)}>Clear nearby</Button></>)
            : <Button size="sm" variant="secondary" onClick={useNear} icon={<Crosshair className="h-4 w-4" />}>Near me</Button>}
          <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={resolved} onChange={(e) => setResolved(e.target.checked)} />Show repaired</label>
        </div>
      </Card>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? <Card><EmptyState icon={<Users className="h-7 w-7" />} title="No reports found" text="Try a different search, or widen the filters." /></Card> : (
        <>
          <div className="grid gap-3 md:grid-cols-2">{data.items.map((r) => (
            <button key={r.id} onClick={() => setOpen(r.id)} className="text-left"><div className="card transition hover:-translate-y-0.5 hover:shadow-soft"><ReportCardInner r={r} /></div></button>
          ))}</div>
          <Card className="mt-4"><Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} /></Card>
        </>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title="Pothole details" wide>{open && <ReportDetail id={open} canVote={canVote} onChanged={reload} />}</Modal>
    </div>
  );
}
const ReportCardInner = ({ r }: { r: PublicReport }) => <div className="[&>.card]:border-0 [&>.card]:shadow-none"><ReportCard r={r} /></div>;
