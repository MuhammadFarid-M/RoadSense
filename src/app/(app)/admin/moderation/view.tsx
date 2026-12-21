"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Search } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, Field, Modal, PageHeader, Pagination, SeverityBadge, Spinner, StatusBadge, useUi } from "@/components/ui";
import { api, fmtDate, useApi, useDebounced } from "@/lib/client";
import type { ReportStatus, Severity } from "@prisma/client";

type R = { id: string; code: string; description: string; severity: Severity; status: ReportStatus; isHidden: boolean; hiddenReason: string | null; reporter: { name: string; email: string }; department: { id: string; name: string } | null; location: string | null; image: string | null; createdAt: string };

export function ModerationView() {
  const { toast } = useUi();
  const [q, setQ] = useState(""); const dq = useDebounced(q);
  const [hidden, setHidden] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [dq, hidden]);
  const qs = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (dq) qs.set("q", dq); if (hidden) qs.set("hidden", hidden);
  const { data, error, loading, reload } = useApi<{ items: R[]; total: number; pageSize: number }>(`/api/admin/reports?${qs}`);
  const [target, setTarget] = useState<R | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function patch(r: R, body: object, ok: string) {
    setBusy(true);
    try { await api(`/api/admin/reports/${r.id}`, { method: "PATCH", json: body }); toast("success", ok); setTarget(null); setReason(""); reload(); } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-4">
      <PageHeader title="Report moderation" subtitle="Hide spam, abusive or inappropriate reports from public view. Hidden reports stay in the database and audit trail." />
      <Card className="grid gap-3 p-4 sm:grid-cols-3"><div className="relative sm:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" placeholder="Search ID, text or reporter" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
        <select className="input" value={hidden} onChange={(e) => setHidden(e.target.value)} aria-label="Visibility"><option value="">All reports</option><option value="false">Visible</option><option value="true">Hidden</option></select></Card>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? <Card><EmptyState title="No reports found" /></Card> : (
        <Card className="divide-y divide-slate-100 overflow-hidden">{data.items.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 p-4">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={r.image ?? "/seed/pothole-1.svg"} alt="" className="h-16 w-16 rounded-xl bg-slate-100 object-cover" />
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Link href={`/gov/complaints/${r.id}`} className="font-bold text-brand">{r.code}</Link><SeverityBadge severity={r.severity} /><StatusBadge status={r.status} />{r.isHidden && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-bold text-white">Hidden</span>}</div>
              <p className="line-clamp-1 text-sm">{r.description}</p><p className="text-xs text-slate-500">{r.reporter.name} ({r.reporter.email}) · {fmtDate(r.createdAt)} · {r.department?.name ?? "No department"}</p>{r.hiddenReason && <p className="text-xs text-rose-600">Reason: {r.hiddenReason}</p>}</div>
            {r.isHidden ? <Button size="sm" variant="secondary" icon={<Eye className="h-4 w-4" />} loading={busy} onClick={() => patch(r, { isHidden: false }, "Report restored.")}>Restore</Button> : <Button size="sm" variant="secondary" icon={<EyeOff className="h-4 w-4" />} onClick={() => setTarget(r)}>Hide</Button>}</div>))}
          <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} /></Card>)}
      <Modal open={!!target} onClose={() => setTarget(null)} title={`Hide ${target?.code ?? ""}`}>
        <Field label="Reason" required hint="The reporter is notified with this reason."><textarea className="input min-h-20" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button><Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => target && patch(target, { isHidden: true, hiddenReason: reason }, "Report hidden.")}>Hide report</Button></div>
      </Modal>
    </div>
  );
}
