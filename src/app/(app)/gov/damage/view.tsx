"use client";
import Link from "next/link";
import { useState } from "react";
import { Car } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, Field, Modal, PageHeader, Spinner, cx, useUi } from "@/components/ui";
import { api, fmtDate, useApi } from "@/lib/client";
import { inr } from "@/lib/damage";
import { DAMAGE_STATUS } from "../../vehicle-damage/view";

type D = { id: string; code: string; owner: string; vehicle: string; incidentAt: string; status: string; govNote: string | null; pothole: { id: string; code: string; severity: string } | null; location: string | null; total: number; description: string };

export function GovDamageView() {
  const { toast } = useUi();
  const { data, error, loading, reload } = useApi<{ items: D[] }>("/api/gov/damage");
  const [sel, setSel] = useState<D | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const total = data?.items.reduce((s, d) => s + d.total, 0) ?? 0;

  async function act(status: "ACKNOWLEDGED" | "CLOSED") {
    if (!sel) return; setBusy(true);
    try { await api(`/api/gov/damage/${sel.id}`, { method: "PATCH", json: { status, note: note || undefined } }); toast("success", "Owner notified."); setSel(null); setNote(""); reload(); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-5">
      <PageHeader title="Vehicle damage reports" subtitle="Owner-submitted damage linked to potholes in your jurisdiction. Amounts are owner estimates, not verified." />
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? <Card><EmptyState icon={<Car className="h-7 w-7" />} title="No damage reports linked to your potholes" /></Card> : (
        <Card className="overflow-hidden"><div className="border-b border-slate-100 p-4 text-sm">Estimated total financial impact: <b>{inr(total)}</b> across {data.items.length} reports</div>
          <div className="overflow-x-auto"><table className="w-full"><thead className="bg-brand-50"><tr><th className="th">Report</th><th className="th">Owner / vehicle</th><th className="th">Pothole</th><th className="th">Incident</th><th className="th text-right">Est. cost</th><th className="th">Status</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">{data.items.map((d) => (
              <tr key={d.id}><td className="td font-bold">{d.code}</td><td className="td"><div className="font-semibold">{d.owner}</div><div className="text-xs text-slate-500">{d.vehicle}</div></td>
                <td className="td">{d.pothole ? <Link className="font-semibold text-brand" href={`/gov/complaints/${d.pothole.id}`}>{d.pothole.code}</Link> : "—"}</td><td className="td">{fmtDate(d.incidentAt)}</td><td className="td text-right font-bold">{inr(d.total)}</td>
                <td className="td"><span className={cx("rounded-full px-2 py-0.5 text-xs font-bold", DAMAGE_STATUS[d.status].c)}>{DAMAGE_STATUS[d.status].l}</span></td><td className="td"><Button size="sm" variant="secondary" onClick={() => { setSel(d); setNote(d.govNote ?? ""); }}>Review</Button></td></tr>))}</tbody></table></div></Card>)}
      <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.code ?? ""}>
        {sel && <div className="space-y-3 text-sm"><p>{sel.description}</p><p className="text-slate-500">{sel.vehicle} · {sel.location}</p><p className="font-bold">Owner-estimated cost: {inr(sel.total)}</p>
          <Field label="Note to owner (optional)"><textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
          <p className="text-xs text-slate-500">Acknowledging confirms receipt only — it isn&apos;t a compensation decision.</p>
          <div className="flex justify-end gap-2"><Button variant="secondary" loading={busy} onClick={() => act("CLOSED")}>Close</Button><Button loading={busy} onClick={() => act("ACKNOWLEDGED")}>Acknowledge</Button></div></div>}
      </Modal>
    </div>
  );
}
