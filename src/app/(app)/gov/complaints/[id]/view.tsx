"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, Camera, CheckCircle2, Hammer, MessageSquarePlus, Play, Search, UserPlus, XCircle } from "lucide-react";
import { Button, Card, ErrorBox, Field, Modal, SeverityBadge, Spinner, StatusBadge, useUi } from "@/components/ui";
import { MapView } from "@/components/map/DynamicMap";
import { api, fmtDate, fmtDateTime, useApi, useConfig } from "@/lib/client";
import { inr } from "@/lib/damage";
import { STATUS_LABELS } from "@/lib/workflow";
import type { ReportStatus, Severity } from "@prisma/client";

type Detail = {
  report: {
    id: string; code: string; severity: Severity; status: ReportStatus; description: string; occurredAt: string; createdAt: string; rejectionReason: string | null; department: string | null;
    location: { latitude: number; longitude: number; address: string | null; area: string | null }; images: { id: string; url: string; kind: string }[];
    reporter: { name: string; phone: string | null; email: string }; detections: { id: string; modelName: string; count: number; maxConfidence: number | null }[]; stillExists: number; repaired: number;
    history: { id: string; to: ReportStatus; comment: string | null; by: string; at: string }[]; updates: { id: string; kind: string; message: string | null; photoUrl: string | null; by: string; at: string }[];
    assignments: { id: string; team: string; priority: string; targetDate: string | null; notes: string | null; status: string; by: string; at: string }[]; damage: { count: number; total: number };
  };
  teams: { id: string; name: string }[]; isAdmin?: boolean; departmentId?: string | null;
};

export function ComplaintDetail({ id }: { id: string }) {
  const { toast, confirm } = useUi();
  const cfg = useConfig();
  const { data, error, loading, reload } = useApi<Detail>(`/api/gov/reports/${id}`);
  const [modal, setModal] = useState<null | "reject" | "assign" | "resolve" | "note">(null);
  const [busy, setBusy] = useState(false);
  const deps = useApi<{ items: { id: string; name: string; isActive: boolean }[] }>(data?.isAdmin ? "/api/admin/departments" : null);
  const [depSel, setDepSel] = useState("");
  const [text, setText] = useState("");
  const [team, setTeam] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [target, setTarget] = useState("");
  const photoRef = useRef<HTMLInputElement>(null);
  const [photoKind, setPhotoKind] = useState<"BEFORE" | "AFTER">("BEFORE");

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? "Not found"} retry={reload} />;
  const { report: r, teams } = data;
  const open = !["RESOLVED", "REJECTED"].includes(r.status);

  async function act(body: object, ok: string) {
    setBusy(true);
    try { await api(`/api/gov/reports/${id}`, { method: "POST", json: body }); toast("success", ok); setModal(null); setText(""); reload(); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  async function route() {
    if (!depSel) return;
    setBusy(true);
    try { await api(`/api/admin/reports/${id}`, { method: "PATCH", json: { departmentId: depSel } }); toast("success", "Routed to the department."); setDepSel(""); reload(); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  async function photo(f: File) {
    try { const fd = new FormData(); fd.append("file", f); fd.append("kind", photoKind); await api(`/api/gov/reports/${id}`, { method: "POST", form: fd }); toast("success", `${photoKind === "AFTER" ? "After" : "Before"} photo uploaded.`); reload(); }
    catch (e) { toast("error", (e as Error).message); } finally { if (photoRef.current) photoRef.current.value = ""; }
  }

  return (
    <div className="space-y-5">
      <Link href="/gov/complaints" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" />Complaints</Link>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold">{r.code}</h1><SeverityBadge severity={r.severity} /><StatusBadge status={r.status} /></div>
            <p className="mt-1 text-sm text-slate-500">{r.location.address ?? r.location.area} · reported {fmtDate(r.createdAt)} · {r.department}</p></div>
          {open && (
            <div className="flex flex-wrap gap-2">
              {r.status === "SUBMITTED" && <Button variant="secondary" icon={<Search className="h-4 w-4" />} loading={busy} onClick={() => act({ action: "review" }, "Marked under review.")}>Start review</Button>}
              {["SUBMITTED", "UNDER_REVIEW"].includes(r.status) && <Button variant="success" icon={<CheckCircle2 className="h-4 w-4" />} loading={busy} onClick={async () => { if (await confirm({ title: `Verify ${r.code}?`, text: "The citizen will be notified.", confirmLabel: "Verify" })) act({ action: "verify" }, "Pothole verified."); }}>Verify</Button>}
              {["VERIFIED", "ASSIGNED"].includes(r.status) && <Button icon={<UserPlus className="h-4 w-4" />} onClick={() => { setTeam(teams[0]?.id ?? ""); setModal("assign"); }}>{r.status === "ASSIGNED" ? "Re-assign team" : "Assign repair team"}</Button>}
              {r.status === "ASSIGNED" && <Button icon={<Play className="h-4 w-4" />} loading={busy} onClick={() => act({ action: "start" }, "Repair marked as in progress.")}>Start repair</Button>}
              {r.status === "IN_PROGRESS" && <Button variant="success" icon={<Hammer className="h-4 w-4" />} onClick={() => setModal("resolve")}>Mark completed</Button>}
              {r.status !== "ASSIGNED" && r.status !== "IN_PROGRESS" && <Button variant="danger" icon={<XCircle className="h-4 w-4" />} onClick={() => setModal("reject")}>Reject</Button>}
            </div>
          )}
        </div>
        {data.isAdmin && open && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm">
            <span className="font-semibold">Department:</span><span>{r.department ?? <b className="text-sev-high">not routed yet</b>}</span>
            <select className="input !w-auto !py-1.5" value={depSel} onChange={(e) => setDepSel(e.target.value)} aria-label="Route to department"><option value="">{r.department ? "Move to…" : "Route to…"}</option>
              {deps.data?.items.filter((d) => d.isActive && d.id !== data.departmentId).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
            <Button size="sm" disabled={!depSel} loading={busy} onClick={route}>Route</Button>
          </div>
        )}
        {r.rejectionReason && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><b>Rejected:</b> {r.rejectionReason}</p>}
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card className="space-y-3 p-5"><h2 className="font-bold">Report</h2><p className="text-sm">{r.description}</p>
            <div className="flex gap-2 overflow-x-auto pb-1">{r.images.map((i) => (
              <figure key={i.id} className="relative shrink-0">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={i.url} alt="Pothole" className="h-40 w-56 rounded-xl bg-slate-100 object-cover" />
                {i.kind !== "REPORT" && <figcaption className="absolute bottom-1 left-1 rounded bg-navy/80 px-1.5 py-0.5 text-[10px] font-bold text-white">{i.kind === "AFTER" ? "After" : "Before"}</figcaption>}</figure>))}</div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"><span className="text-sm font-semibold">Repair photos:</span>
              <select className="input !w-auto !py-1.5" value={photoKind} onChange={(e) => setPhotoKind(e.target.value as "BEFORE" | "AFTER")} aria-label="Photo type"><option value="BEFORE">Before</option><option value="AFTER">After</option></select>
              <Button size="sm" variant="secondary" icon={<Camera className="h-4 w-4" />} onClick={() => photoRef.current?.click()}>Upload photo</Button>
              <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && photo(e.target.files[0])} />
              <Button size="sm" variant="ghost" icon={<MessageSquarePlus className="h-4 w-4" />} onClick={() => setModal("note")}>Add official comment</Button></div></Card>
          <Card className="space-y-3 p-5"><h2 className="font-bold">Timeline</h2>
            <ol className="relative space-y-3 border-l-2 border-brand-100 pl-4">{r.history.map((h) => <li key={h.id} className="relative"><span className="absolute -left-[22px] top-1 h-3 w-3 rounded-full border-2 border-white bg-brand" /><div className="text-sm font-semibold">{STATUS_LABELS[h.to]}</div><div className="text-xs text-slate-500">{fmtDateTime(h.at)} · {h.by}</div>{h.comment && <div className="text-xs text-slate-600">{h.comment}</div>}</li>)}</ol>
            {r.updates.length > 0 && <div className="space-y-2 border-t border-slate-100 pt-3">{r.updates.map((u) => <div key={u.id} className="rounded-xl bg-brand-50 p-2 text-sm"><div className="text-xs text-slate-500"><b>{u.by}</b> · {u.kind.replace("_", " ").toLowerCase()} · {fmtDateTime(u.at)}</div>{u.message}{u.photoUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={u.photoUrl} alt="" className="mt-1 h-24 rounded-lg" />}</div>)}</div>}</Card>
        </div>
        <div className="space-y-5">
          <Card className="space-y-2 p-5 text-sm"><h2 className="font-bold">Citizen</h2><div className="font-semibold">{r.reporter.name}</div><div className="text-slate-500">{r.reporter.email}</div>{r.reporter.phone && <div className="text-slate-500">{r.reporter.phone}</div>}
            <div className="border-t border-slate-100 pt-2 text-slate-600">Community: <b>{r.stillExists}</b> still exists · <b>{r.repaired}</b> say repaired</div>
            {r.detections.length > 0 && <div className="text-slate-600">AI: {r.detections[0].count} detected by {r.detections[0].modelName}{r.detections[0].maxConfidence ? ` (${(r.detections[0].maxConfidence * 100).toFixed(0)}%)` : ""}</div>}
            {r.damage.count > 0 && <div className="rounded-xl bg-amber-50 p-2 text-amber-900">{r.damage.count} vehicle damage report(s) · est. {inr(r.damage.total)}</div>}</Card>
          {r.assignments.length > 0 && <Card className="space-y-2 p-5 text-sm"><h2 className="font-bold">Repair assignments</h2>{r.assignments.map((a) => <div key={a.id} className="rounded-xl border border-slate-200 p-2"><div className="font-semibold">{a.team} <span className="text-xs font-normal text-slate-500">({a.status.toLowerCase()})</span></div><div className="text-xs text-slate-500">{a.priority.toLowerCase()} priority{a.targetDate ? ` · target ${fmtDate(a.targetDate)}` : ""} · by {a.by}</div>{a.notes && <div className="text-xs">{a.notes}</div>}</div>)}</Card>}
          {cfg && <div className="h-56 overflow-hidden rounded-2xl border border-slate-200"><MapView config={cfg.map} pick={{ lat: r.location.latitude, lng: r.location.longitude }} fly={{ lat: r.location.latitude, lng: r.location.longitude, zoom: 16 }} /></div>}
        </div>
      </div>

      <Modal open={modal === "reject"} onClose={() => setModal(null)} title="Reject complaint">
        <Field label="Reason (shown to the citizen)" required><textarea className="input min-h-24" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" loading={busy} disabled={text.trim().length < 5} onClick={() => act({ action: "reject", reason: text }, "Complaint rejected.")}>Reject</Button></div>
      </Modal>
      <Modal open={modal === "assign"} onClose={() => setModal(null)} title="Assign repair team">
        <div className="space-y-3">
          <Field label="Maintenance team" required>{teams.length ? <select className="input" value={team} onChange={(e) => setTeam(e.target.value)}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select> : <p className="text-sm text-sev-high">No teams exist for this department yet. An administrator must add one.</p>}</Field>
          <Field label="Priority"><select className="input" value={priority} onChange={(e) => setPriority(e.target.value)}>{["LOW", "NORMAL", "HIGH", "URGENT"].map((p) => <option key={p} value={p}>{p[0] + p.slice(1).toLowerCase()}</option>)}</select></Field>
          <Field label="Target completion date"><input type="date" className="input" min={new Date().toISOString().slice(0, 10)} value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label="Repair notes"><textarea className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} disabled={!team} onClick={() => act({ action: "assign", teamId: team, priority, targetDate: target || null, notes: text || null }, "Repair team assigned.")}>Assign</Button></div>
        </div>
      </Modal>
      <Modal open={modal === "resolve"} onClose={() => setModal(null)} title="Mark repair as completed">
        <Field label="Completion details" required hint="Describe the work done. Tip: upload an 'after' photo first."><textarea className="input min-h-24" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button variant="success" loading={busy} disabled={text.trim().length < 5} onClick={() => act({ action: "resolve", note: text }, "Marked as resolved.")}>Mark completed</Button></div>
      </Modal>
      <Modal open={modal === "note"} onClose={() => setModal(null)} title="Official comment">
        <Field label="Comment / action details" required><textarea className="input min-h-24" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} disabled={text.trim().length < 2} onClick={() => act({ action: "note", message: text }, "Comment added.")}>Post</Button></div>
      </Modal>
    </div>
  );
}
