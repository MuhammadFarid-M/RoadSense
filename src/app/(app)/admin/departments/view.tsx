"use client";
import { useState } from "react";
import { Building2, Plus, Trash2, Users } from "lucide-react";
import { Button, Card, ErrorBox, Field, Modal, PageHeader, Spinner, cx, useUi } from "@/components/ui";
import { api, ApiClientError, useApi } from "@/lib/client";

type Dep = { id: string; name: string; code: string; email: string | null; phone: string | null; centerLat: number; centerLng: number; radiusKm: number; isActive: boolean; teams: { id: string; name: string; isActive: boolean }[]; _count: { users: number; reports: number } };
const blank = { id: "", name: "", code: "", email: "", phone: "", centerLat: "10.8050", centerLng: "78.6856", radiusKm: "15" };

export function DepartmentsView() {
  const { toast, confirm } = useUi();
  const { data, error, loading, reload } = useApi<{ items: Dep[] }>("/api/admin/departments");
  const [form, setForm] = useState<typeof blank | null>(null);
  const [errs, setErrs] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState<{ depId: string; name: string } | null>(null);

  async function save() {
    if (!form) return; setBusy(true); setErrs({});
    const body = { name: form.name, code: form.code, email: form.email, phone: form.phone, centerLat: Number(form.centerLat), centerLng: Number(form.centerLng), radiusKm: Number(form.radiusKm) };
    try { await api("/api/admin/departments", { method: form.id ? "PATCH" : "POST", json: form.id ? { id: form.id, ...body } : body }); toast("success", form.id ? "Department updated." : "Department created."); setForm(null); reload(); }
    catch (e) { const ce = e as ApiClientError; toast("error", ce.message); setErrs((ce.data?.details as Record<string, string[]>) ?? {}); } finally { setBusy(false); }
  }
  async function toggle(d: Dep) {
    if (await confirm({ title: `${d.isActive ? "Deactivate" : "Activate"} ${d.name}?`, text: d.isActive ? "New reports will no longer be routed to this department." : "It will receive new reports for its area again.", danger: d.isActive }))
      { await api("/api/admin/departments", { method: "PATCH", json: { id: d.id, isActive: !d.isActive } }); reload(); }
  }
  async function addTeam() {
    if (!team) return;
    try { await api("/api/admin/teams", { method: "POST", json: { departmentId: team.depId, name: team.name } }); toast("success", "Team added."); setTeam(null); reload(); } catch (e) { toast("error", (e as Error).message); }
  }
  async function delTeam(id: string) { if (await confirm({ title: "Remove this team?", text: "Teams with past assignments are archived instead of deleted.", confirmLabel: "Remove", danger: true })) { await api(`/api/admin/teams?id=${id}`, { method: "DELETE" }); reload(); } }
  const f = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form!, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <PageHeader title="Departments" subtitle="Reports are routed to the department whose service area covers them." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => { setErrs({}); setForm(blank); }}>Add department</Button>} />
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : (
        <div className="grid gap-4 lg:grid-cols-2">{data?.items.map((d) => (
          <Card key={d.id} className={cx("space-y-3 p-5", !d.isActive && "opacity-60")}>
            <div className="flex items-start justify-between gap-2"><div className="flex gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand"><Building2 className="h-5 w-5" /></span><div><div className="font-bold">{d.name}</div><div className="text-xs text-slate-500">{d.code} · {d.email ?? "no email"}</div></div></div>
              <div className="flex gap-1"><Button size="sm" variant="secondary" onClick={() => { setErrs({}); setForm({ id: d.id, name: d.name, code: d.code, email: d.email ?? "", phone: d.phone ?? "", centerLat: String(d.centerLat), centerLng: String(d.centerLng), radiusKm: String(d.radiusKm) }); }}>Edit</Button><Button size="sm" variant="ghost" onClick={() => toggle(d)}>{d.isActive ? "Deactivate" : "Activate"}</Button></div></div>
            <div className="flex gap-4 text-sm text-slate-600"><span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />{d._count.users} officials</span><span>{d._count.reports} reports</span><span>{d.radiusKm} km radius</span></div>
            <div><div className="mb-1 flex items-center justify-between text-sm font-semibold">Repair teams<Button size="sm" variant="ghost" onClick={() => setTeam({ depId: d.id, name: "" })}>+ Add team</Button></div>
              <div className="flex flex-wrap gap-2">{d.teams.filter((t) => t.isActive).map((t) => <span key={t.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{t.name}<button aria-label={`Remove ${t.name}`} onClick={() => delTeam(t.id)} className="text-slate-400 hover:text-sev-high"><Trash2 className="h-3 w-3" /></button></span>)}{!d.teams.some((t) => t.isActive) && <span className="text-xs text-slate-400">No teams yet</span>}</div></div>
          </Card>))}</div>)}
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit department" : "Add department"}>
        {form && <div className="space-y-3">
          <Field label="Name" required error={errs.name?.[0]}><input className="input" value={form.name} onChange={f("name")} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Code" required error={errs.code?.[0]}><input className="input uppercase" value={form.code} onChange={f("code")} /></Field><Field label="Service radius (km)"><input className="input" type="number" min={1} value={form.radiusKm} onChange={f("radiusKm")} /></Field></div>
          <div className="grid grid-cols-2 gap-3"><Field label="Centre latitude"><input className="input" type="number" step="any" value={form.centerLat} onChange={f("centerLat")} /></Field><Field label="Centre longitude"><input className="input" type="number" step="any" value={form.centerLng} onChange={f("centerLng")} /></Field></div>
          <div className="grid grid-cols-2 gap-3"><Field label="Email" error={errs.email?.[0]}><input className="input" type="email" value={form.email} onChange={f("email")} /></Field><Field label="Phone"><input className="input" value={form.phone} onChange={f("phone")} /></Field></div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></div></div>}
      </Modal>
      <Modal open={!!team} onClose={() => setTeam(null)} title="Add repair team"><Field label="Team name" required><input className="input" value={team?.name ?? ""} onChange={(e) => setTeam({ ...team!, name: e.target.value })} /></Field><div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setTeam(null)}>Cancel</Button><Button disabled={(team?.name.trim().length ?? 0) < 2} onClick={addTeam}>Add</Button></div></Modal>
    </div>
  );
}
