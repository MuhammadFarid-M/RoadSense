"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Eye, Search, XCircle } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, Field, Modal, PageHeader, Pagination, SeverityBadge, Spinner, StatusBadge, useUi } from "@/components/ui";
import { api, fmtDate, useApi, useDebounced } from "@/lib/client";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/workflow";
import type { Row } from "../view";

export function ComplaintsView() {
  const { toast, confirm } = useUi();
  const [f, setF] = useState({ q: "", severity: "", status: "", area: "", from: "", to: "" });
  const dq = useDebounced(f.q), da = useDebounced(f.area);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [dq, da, f.severity, f.status, f.from, f.to]);
  const qs = new URLSearchParams({ page: String(page), pageSize: "12" });
  if (dq) qs.set("q", dq); if (da) qs.set("area", da);
  (["severity", "status", "from", "to"] as const).forEach((k) => f[k] && qs.set(k, f[k]));
  const { data, error, loading, reload } = useApi<{ items: Row[]; total: number; pageSize: number }>(`/api/gov/reports?${qs}`);
  const [rej, setRej] = useState<Row | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function act(id: string, body: object, ok: string) {
    setBusy(true);
    try { await api(`/api/gov/reports/${id}`, { method: "POST", json: body }); toast("success", ok); reload(); return true; }
    catch (e) { toast("error", (e as Error).message); return false; } finally { setBusy(false); }
  }
  async function verify(r: Row) {
    if (await confirm({ title: `Verify ${r.code}?`, text: "The citizen will be notified that this pothole has been verified.", confirmLabel: "Verify" })) act(r.id, { action: "verify" }, `${r.code} verified.`);
  }
  async function reject() {
    if (!rej) return;
    if (await act(rej.id, { action: "reject", reason }, `${rej.code} rejected.`)) { setRej(null); setReason(""); }
  }
  const clear = () => setF({ q: "", severity: "", status: "", area: "", from: "", to: "" });
  const dirty = Object.values(f).some(Boolean);

  return (
    <div className="space-y-4">
      <PageHeader title="Complaint management" subtitle="Review, verify and assign citizen complaints." />
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" placeholder="Search ID, citizen, description" value={f.q} onChange={set("q")} aria-label="Search" /></div>
        <select className="input" value={f.severity} onChange={set("severity")} aria-label="Severity"><option value="">All severities</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></select>
        <select className="input" value={f.status} onChange={set("status")} aria-label="Status"><option value="">All statuses</option>{STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select>
        <input className="input" placeholder="Location / area" value={f.area} onChange={set("area")} aria-label="Location" />
        <div className="flex gap-2"><input type="date" className="input" value={f.from} onChange={set("from")} aria-label="From date" /><input type="date" className="input" value={f.to} onChange={set("to")} aria-label="To date" /></div>
        {dirty && <div className="sm:col-span-2 lg:col-span-6"><Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button></div>}
      </Card>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? <Card><EmptyState title="No complaints match" text="Adjust or clear the filters." /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto"><table className="w-full min-w-[56rem]">
            <thead className="bg-brand-50"><tr><th className="th">Report ID</th><th className="th">Citizen</th><th className="th">Location</th><th className="th">Severity</th><th className="th">Reported</th><th className="th">Status</th><th className="th">Assigned</th><th className="th text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{data.items.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50"><td className="td font-bold"><Link href={`/gov/complaints/${r.id}`} className="text-brand">{r.code}</Link></td><td className="td">{r.citizen}</td>
                <td className="td max-w-[14rem] truncate" title={r.location}>{r.location}</td><td className="td"><SeverityBadge severity={r.severity} /></td><td className="td whitespace-nowrap">{fmtDate(r.createdAt)}</td><td className="td"><StatusBadge status={r.status} /></td>
                <td className="td text-xs">{r.team ?? r.department ?? "—"}</td>
                <td className="td"><div className="flex justify-end gap-1.5">
                  <Link href={`/gov/complaints/${r.id}`}><Button size="sm" variant="secondary" aria-label={`Open ${r.code}`} icon={<Eye className="h-3.5 w-3.5" />}>Open</Button></Link>
                  {["SUBMITTED", "UNDER_REVIEW"].includes(r.status) && <Button size="sm" variant="success" disabled={busy} onClick={() => verify(r)} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Verify</Button>}
                  {["SUBMITTED", "UNDER_REVIEW", "VERIFIED"].includes(r.status) && <Button size="sm" variant="ghost" className="!text-sev-high" onClick={() => setRej(r)} icon={<XCircle className="h-3.5 w-3.5" />}>Reject</Button>}</div></td></tr>))}</tbody></table></div>
          <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} /></Card>)}
      <Modal open={!!rej} onClose={() => setRej(null)} title={`Reject ${rej?.code ?? ""}`}>
        <Field label="Reason (shown to the citizen)" required hint="At least 5 characters."><textarea className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setRej(null)}>Cancel</Button><Button variant="danger" loading={busy} disabled={reason.trim().length < 5} onClick={reject}>Reject complaint</Button></div>
      </Modal>
    </div>
  );
}
