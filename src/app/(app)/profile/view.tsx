"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Car, LogOut, Save } from "lucide-react";
import { Button, Card, Field, PageHeader, useUi } from "@/components/ui";
import { api, useApi } from "@/lib/client";
import { ROLE_LABELS } from "@/lib/roles";
import type { CurrentUser } from "@/lib/auth";

export function ProfileView({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const { toast } = useUi();
  const { data } = useApi<{ emailConfigured: boolean }>("/api/me");
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [emailAlerts, setEmailAlerts] = useState(user.emailAlerts);
  const [busy, setBusy] = useState(false);
  const citizenLike = user.role === "CITIZEN" || user.role === "VEHICLE_OWNER";

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try { await api("/api/me", { method: "PATCH", json: { name, phone, emailAlerts } }); toast("success", "Profile saved."); router.refresh(); }
    catch (err) { toast("error", (err as Error).message); } finally { setBusy(false); }
  }
  async function upgrade() {
    try { await api("/api/me", { method: "PATCH", json: { becomeVehicleOwner: true } }); toast("success", "Vehicle owner features enabled."); location.href = "/vehicle-damage"; }
    catch (err) { toast("error", (err as Error).message); }
  }
  async function logout() { await api("/api/auth/logout", { method: "POST" }); location.href = "/login"; }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title="Profile" />
      <Card className="p-5">
        <form onSubmit={save} className="space-y-4">
          <Field label="Full name" required><input className="input" value={name} onChange={(e) => setName(e.target.value)} minLength={2} required /></Field>
          <Field label="Email" hint="Email can't be changed."><input className="input" value={user.email} disabled /></Field>
          <Field label="Phone" hint="Private. Never shown to other citizens."><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /></Field>
          <div className="grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-brand-50 p-3"><div className="text-xs text-slate-500">Role</div><b>{ROLE_LABELS[user.role]}</b></div>{user.departmentName && <div className="rounded-xl bg-brand-50 p-3"><div className="text-xs text-slate-500">Department</div><b>{user.departmentName}</b></div>}</div>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={emailAlerts} disabled={data ? !data.emailConfigured : false} onChange={(e) => setEmailAlerts(e.target.checked)} />
            <span><b>Email me about updates</b><br /><span className="text-slate-500">{data && !data.emailConfigured ? "Email delivery isn't configured on this server, so only in-app notifications are sent." : "Get an email for repair and status updates."}</span></span></label>
          <Button type="submit" loading={busy} icon={<Save className="h-4 w-4" />}>Save changes</Button>
        </form>
      </Card>
      {user.role === "CITIZEN" && (
        <Card className="flex items-center gap-4 p-5"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand"><Car className="h-6 w-6" /></span>
          <div className="flex-1"><div className="font-bold">Own a vehicle?</div><p className="text-sm text-slate-500">Enable vehicle owner features to log pothole damage and repair-cost estimates.</p></div><Button variant="secondary" onClick={upgrade}>Enable</Button></Card>
      )}
      {citizenLike && <p className="text-xs text-slate-500">Alert radius and sound are managed on the Alerts page.</p>}
      <Button variant="secondary" onClick={logout} icon={<LogOut className="h-4 w-4" />}>Sign out</Button>
    </div>
  );
}
