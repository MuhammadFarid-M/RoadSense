"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Button, Card, Field, Modal, useUi } from "@/components/ui";
import { ReportDetail } from "@/components/ReportDetail";
import { api, useApi } from "@/lib/client";
import type { PublicReport } from "@/components/ReportCard";

export function MyReportDetail({ id }: { id: string }) {
  const router = useRouter();
  const { toast, confirm } = useUi();
  const { data, reload } = useApi<{ report: PublicReport }>(`/api/reports/${id}`);
  const [edit, setEdit] = useState(false);
  const [desc, setDesc] = useState("");
  const [sev, setSev] = useState("MEDIUM");
  const [busy, setBusy] = useState(false);
  const r = data?.report;
  const canChange = r?.mine && r.status === "SUBMITTED";

  async function save() {
    setBusy(true);
    try { await api(`/api/reports/${id}`, { method: "PATCH", json: { description: desc, severity: sev } }); toast("success", "Report updated."); setEdit(false); reload(); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  async function withdraw() {
    if (!(await confirm({ title: "Withdraw this report?", text: "It will be permanently removed. This can't be undone.", confirmLabel: "Withdraw", danger: true }))) return;
    try { await api(`/api/reports/${id}`, { method: "DELETE" }); toast("success", "Report withdrawn."); router.push("/my-reports"); }
    catch (e) { toast("error", (e as Error).message); }
  }
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/my-reports" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" />My reports</Link>
      <Card className="p-5"><ReportDetail id={id} canVote={!r?.mine} onChanged={reload} /></Card>
      {canChange && (
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => { setDesc(r!.description); setSev(r!.severity); setEdit(true); }}>Edit</Button>
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={withdraw}>Withdraw</Button>
        </div>
      )}
      {r?.mine && !canChange && <p className="mt-4 text-xs text-slate-500">Reports can only be edited or withdrawn while their status is “Submitted”.</p>}
      <Modal open={edit} onClose={() => setEdit(false)} title="Edit report">
        <div className="space-y-3">
          <Field label="Description"><textarea className="input min-h-24" value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
          <Field label="Severity"><select className="input" value={sev} onChange={(e) => setSev(e.target.value)}><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></select></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setEdit(false)}>Cancel</Button><Button onClick={save} loading={busy} disabled={desc.trim().length < 10}>Save</Button></div>
        </div>
      </Modal>
    </div>
  );
}
