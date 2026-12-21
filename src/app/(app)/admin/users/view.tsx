"use client";
import { useEffect, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, Field, Modal, PageHeader, Pagination, Spinner, cx, useUi } from "@/components/ui";
import { api, ApiClientError, fmtDate, useApi, useDebounced } from "@/lib/client";
import { ROLE_LABELS, type RoleName } from "@/lib/roles";

type U = { id: string; name: string; email: string; role: RoleName; department: { id: string; name: string } | null; isActive: boolean; reports: number; createdAt: string; lastLoginAt: string | null };
type Dep = { id: string; name: string };

export function UsersView({ meId }: { meId: string }) {
  const { toast, confirm } = useUi();
  const [q, setQ] = useState(""); const dq = useDebounced(q);
  const [role, setRole] = useState(""); const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [dq, role, active]);
  const qs = new URLSearchParams({ page: String(page), pageSize: "12" });
  if (dq) qs.set("q", dq); if (role) qs.set("role", role); if (active) qs.set("active", active);
  const { data, error, loading, reload } = useApi<{ items: U[]; total: number; pageSize: number }>(`/api/admin/users?${qs}`);
  const deps = useApi<{ items: Dep[] }>("/api/admin/departments");
  const [edit, setEdit] = useState<U | null>(null);
  const [roleSel, setRoleSel] = useState<RoleName>("CITIZEN"); const [depSel, setDepSel] = useState("");
  const [create, setCreate] = useState(false);
  const [nu, setNu] = useState({ name: "", email: "", password: "", role: "GOVERNMENT" as RoleName, departmentId: "" });
  const [errs, setErrs] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  async function patch(u: U, body: object, ok: string) {
    try { await api(`/api/admin/users/${u.id}`, { method: "PATCH", json: body }); toast("success", ok); reload(); return true; } catch (e) { toast("error", (e as Error).message); return false; }
  }
  async function toggle(u: U) {
    if (await confirm({ title: u.isActive ? `Deactivate ${u.name}?` : `Reactivate ${u.name}?`, text: u.isActive ? "They will be signed out and unable to log in." : "They will be able to sign in again.", confirmLabel: u.isActive ? "Deactivate" : "Reactivate", danger: u.isActive }))
      patch(u, { isActive: !u.isActive }, u.isActive ? "Account deactivated." : "Account reactivated.");
  }
  async function saveRole() {
    if (!edit) return; setBusy(true);
    if (await patch(edit, { role: roleSel, departmentId: roleSel === "GOVERNMENT" ? depSel : null }, "Role updated.")) setEdit(null);
    setBusy(false);
  }
  async function createUser() {
    setBusy(true); setErrs({});
    try { await api("/api/admin/users", { method: "POST", json: { ...nu, departmentId: nu.role === "GOVERNMENT" ? nu.departmentId : null } }); toast("success", "Account created."); setCreate(false); setNu({ name: "", email: "", password: "", role: "GOVERNMENT", departmentId: "" }); reload(); }
    catch (e) { const ce = e as ApiClientError; toast("error", ce.message); setErrs((ce.data?.details as Record<string, string[]>) ?? {}); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="User management" subtitle="Manage accounts, roles and department assignments." actions={<Button icon={<UserPlus className="h-4 w-4" />} onClick={() => { setNu({ ...nu, departmentId: deps.data?.items[0]?.id ?? "" }); setCreate(true); }}>Add user</Button>} />
      <Card className="grid gap-3 p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" /></div>
        <select className="input" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role"><option value="">All roles</option>{Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="input" value={active} onChange={(e) => setActive(e.target.value)} aria-label="Status"><option value="">Active & inactive</option><option value="true">Active</option><option value="false">Deactivated</option></select>
      </Card>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? <Card><EmptyState title="No users found" /></Card> : (
        <Card className="overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[48rem]"><thead className="bg-brand-50"><tr><th className="th">User</th><th className="th">Role</th><th className="th">Department</th><th className="th">Reports</th><th className="th">Joined</th><th className="th">Status</th><th className="th text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{data.items.map((u) => (
            <tr key={u.id}><td className="td"><div className="font-semibold">{u.name}{u.id === meId && <span className="ml-1 text-xs text-slate-400">(you)</span>}</div><div className="text-xs text-slate-500">{u.email}</div></td><td className="td">{ROLE_LABELS[u.role]}</td><td className="td text-xs">{u.department?.name ?? "—"}</td><td className="td">{u.reports}</td><td className="td whitespace-nowrap">{fmtDate(u.createdAt)}</td>
              <td className="td"><span className={cx("rounded-full px-2 py-0.5 text-xs font-bold", u.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600")}>{u.isActive ? "Active" : "Deactivated"}</span></td>
              <td className="td"><div className="flex justify-end gap-1.5"><Button size="sm" variant="secondary" onClick={() => { setEdit(u); setRoleSel(u.role); setDepSel(u.department?.id ?? deps.data?.items[0]?.id ?? ""); }}>Change role</Button>
                <Button size="sm" variant={u.isActive ? "ghost" : "secondary"} className={u.isActive ? "!text-sev-high" : ""} disabled={u.id === meId} onClick={() => toggle(u)}>{u.isActive ? "Deactivate" : "Reactivate"}</Button></div></td></tr>))}</tbody></table></div>
          <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} /></Card>)}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={`Change role · ${edit?.name ?? ""}`}>
        <div className="space-y-3"><Field label="Role"><select className="input" value={roleSel} disabled={edit?.id === meId} onChange={(e) => setRoleSel(e.target.value as RoleName)}>{Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          {roleSel === "GOVERNMENT" && <Field label="Department" required><select className="input" value={depSel} onChange={(e) => setDepSel(e.target.value)}>{deps.data?.items.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>}
          {edit?.id === meId && <p className="text-xs text-slate-500">You can&apos;t change your own role.</p>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} disabled={edit?.id === meId} onClick={saveRole}>Save</Button></div></div>
      </Modal>
      <Modal open={create} onClose={() => setCreate(false)} title="Add user">
        <div className="space-y-3">
          <Field label="Name" required error={errs.name?.[0]}><input className="input" value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} /></Field>
          <Field label="Email" required error={errs.email?.[0]}><input className="input" type="email" value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} /></Field>
          <Field label="Temporary password" required hint="8+ characters with a letter and a number." error={errs.password?.[0]}><input className="input" type="text" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} /></Field>
          <Field label="Role"><select className="input" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value as RoleName })}>{Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          {nu.role === "GOVERNMENT" && <Field label="Department" required><select className="input" value={nu.departmentId} onChange={(e) => setNu({ ...nu, departmentId: e.target.value })}>{deps.data?.items.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setCreate(false)}>Cancel</Button><Button loading={busy} onClick={createUser}>Create account</Button></div></div>
      </Modal>
    </div>
  );
}
