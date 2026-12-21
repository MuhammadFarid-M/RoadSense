"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, FileUp, Save, Trash2, X } from "lucide-react";
import { Button, Card, ErrorBox, Field, Spinner, cx, useUi } from "@/components/ui";
import { CostEstimator, type CostRow } from "@/components/CostEstimator";
import { api, fmtDateTime, useApi } from "@/lib/client";
import { inr } from "@/lib/damage";
import { DAMAGE_COMPONENTS } from "@/lib/workflow";
import { DAMAGE_STATUS, type DamageDto } from "../view";

export function DamageDetail({ id }: { id: string }) {
  const router = useRouter();
  const { toast, confirm } = useUi();
  const { data, error, loading, reload } = useApi<{ report: DamageDto }>(`/api/vehicle-damage/${id}`);
  const [rows, setRows] = useState<CostRow[]>([]);
  const [labour, setLabour] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("QUOTATION");
  const [amount, setAmount] = useState("");
  const [upBusy, setUpBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const d = data?.report;

  useEffect(() => { if (d) { setRows(d.components.map((c) => ({ component: c.component, otherLabel: c.otherLabel ?? "", action: c.action as "REPAIR" | "REPLACE", repairCost: c.repairCost, replacementCost: c.replacementCost }))); setLabour(d.labourCost); setDirty(false); } }, [d]);

  if (loading && !d) return <Spinner />;
  if (error || !d) return <ErrorBox message={error ?? "Not found"} retry={reload} />;
  const lbl = (c: string) => DAMAGE_COMPONENTS.find((x) => x.value === c)?.label ?? c;

  async function save() {
    if (rows.some((r) => r.component === "OTHER" && !r.otherLabel.trim())) { toast("error", "Name the 'Other' component."); return; }
    setBusy(true);
    try { await api(`/api/vehicle-damage/${id}`, { method: "PATCH", json: { labourCost: labour, components: rows.map((r) => ({ ...r, otherLabel: r.otherLabel || null })) } }); toast("success", "Estimate updated."); await reload(); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  async function upload(f: File) {
    setUpBusy(true);
    try { const fd = new FormData(); fd.append("file", f); fd.append("kind", kind); if (amount) fd.append("amount", amount); await api(`/api/vehicle-damage/${id}/estimates`, { method: "POST", form: fd }); toast("success", "Document uploaded."); setAmount(""); reload(); }
    catch (e) { toast("error", (e as Error).message); } finally { setUpBusy(false); if (file.current) file.current.value = ""; }
  }
  async function delDoc(eid: string) { await api(`/api/vehicle-damage/${id}/estimates?estimateId=${eid}`, { method: "DELETE" }); toast("success", "Removed."); reload(); }
  async function del() {
    if (!(await confirm({ title: "Delete this damage report?", text: "The report, photos and estimates will be permanently removed.", confirmLabel: "Delete", danger: true }))) return;
    try { await api(`/api/vehicle-damage/${id}`, { method: "DELETE" }); toast("success", "Deleted."); router.push("/vehicle-damage"); } catch (e) { toast("error", (e as Error).message); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/vehicle-damage" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" />Vehicle damage</Link>
      <Card className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-xs font-bold text-slate-500">{d.code}</div><h1 className="text-xl font-extrabold">{d.vehicle.registration} · {d.vehicle.model}</h1></div>
          <span className={cx("rounded-full px-3 py-1 text-xs font-bold", DAMAGE_STATUS[d.status].c)}>{DAMAGE_STATUS[d.status].l}</span></div>
        {d.govNote && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"><b>Authority note:</b> {d.govNote}</p>}
        <dl className="grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-xs text-slate-500">Incident</dt><dd className="font-semibold">{fmtDateTime(d.incidentAt)}</dd></div>
          <div><dt className="text-xs text-slate-500">Location</dt><dd className="font-semibold">{d.location.address ?? d.location.area ?? `${d.location.latitude.toFixed(4)}, ${d.location.longitude.toFixed(4)}`}</dd></div>
          <div><dt className="text-xs text-slate-500">Vehicle type</dt><dd className="font-semibold">{d.vehicle.type}</dd></div>
          <div><dt className="text-xs text-slate-500">Related pothole report</dt><dd className="font-semibold">{d.pothole ? <Link className="text-brand" href={`/community?focus=${d.pothole.id}`}>{d.pothole.code}</Link> : "Not linked"}</dd></div></dl>
        <p className="text-sm">{d.description}</p>{d.howItHappened && <p className="text-sm text-slate-600"><b>How it happened:</b> {d.howItHappened}</p>}
        <div className="flex gap-2 overflow-x-auto">{d.images.map((i) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={i.id} src={i.url} alt="Damage" className="h-32 w-44 shrink-0 rounded-xl object-cover" />)}</div>
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex items-center justify-between"><h2 className="font-bold">Cost estimate</h2><div className="text-right"><div className="text-xs text-slate-500">Total (estimate)</div><div className="text-xl font-extrabold">{inr(d.totals.total)}</div></div></div>
        <CostEstimator rows={rows} onRows={(r) => { setRows(r); setDirty(true); }} labour={labour} onLabour={(n) => { setLabour(n); setDirty(true); }} />
        <Button onClick={save} disabled={!dirty || !rows.length} loading={busy} icon={<Save className="h-4 w-4" />}>Save estimate</Button>
        <p className="text-xs text-slate-400">Components on file: {d.components.map((c) => c.component === "OTHER" ? c.otherLabel : lbl(c.component)).join(", ")}</p>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-bold">Repair quotations &amp; invoices</h2>
        {d.estimates.length === 0 && <p className="text-sm text-slate-500">No documents yet. Upload a garage quotation or invoice (JPG, PNG, WebP or PDF).</p>}
        <ul className="divide-y divide-slate-100">{d.estimates.map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-2 text-sm"><span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand">{e.kind === "INVOICE" ? "Invoice" : "Quotation"}</span>
            <a href={e.fileUrl} target="_blank" rel="noreferrer" className="flex-1 truncate font-semibold hover:text-brand">{e.fileName}</a>{e.amount != null && <span className="text-slate-500">{inr(e.amount)}</span>}
            <button aria-label="Remove document" onClick={() => delDoc(e.id)} className="rounded p-1 text-slate-400 hover:text-sev-high"><X className="h-4 w-4" /></button></li>))}</ul>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Type"><select className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="QUOTATION">Quotation</option><option value="INVOICE">Invoice</option></select></Field>
          <Field label="Amount on document (₹, optional)"><input className="input" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Button variant="secondary" loading={upBusy} onClick={() => file.current?.click()} icon={<FileUp className="h-4 w-4" />}>Upload</Button>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <a href={`/api/vehicle-damage/${id}/report`} download><Button icon={<Download className="h-4 w-4" />}>Download damage report</Button></a>
        <Button variant="danger" onClick={del} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
      </div>
      <p className="text-xs text-slate-500">The downloadable report is a self-contained document (open it and use Print → Save as PDF). All amounts are estimates, not guaranteed compensation.</p>
    </div>
  );
}
