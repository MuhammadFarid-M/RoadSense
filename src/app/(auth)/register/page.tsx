"use client";
import Link from "next/link";
import { useState } from "react";
import { Car, User, UserPlus } from "lucide-react";
import { Button, Field, cx } from "@/components/ui";
import { api, ApiClientError } from "@/lib/client";

export default function RegisterPage() {
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "", accountType: "CITIZEN" });
  const [errs, setErrs] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setErrs({});
    try {
      await api("/api/auth/register", { method: "POST", json: f });
      location.href = "/";
    } catch (err) {
      const ce = err as ApiClientError;
      setError(ce.message); setErrs((ce.data?.details as Record<string, string[]>) ?? {}); setBusy(false);
    }
  }
  const fe = (k: string) => errs[k]?.[0];

  return (
    <form onSubmit={submit} className="space-y-4">
      <div><h1 className="text-3xl font-extrabold">Create your account</h1><p className="mt-1 text-sm text-slate-500">Free for citizens and vehicle owners.</p></div>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      <div className="grid grid-cols-2 gap-3">
        {[{ v: "CITIZEN", l: "Citizen / Driver", i: <User className="h-5 w-5" />, d: "Report & track potholes" }, { v: "VEHICLE_OWNER", l: "Vehicle Owner", i: <Car className="h-5 w-5" />, d: "Also log vehicle damage" }].map((o) => (
          <button type="button" key={o.v} onClick={() => setF({ ...f, accountType: o.v })} aria-pressed={f.accountType === o.v}
            className={cx("rounded-xl border-2 p-3 text-left transition", f.accountType === o.v ? "border-brand bg-brand-50" : "border-slate-200 bg-white hover:border-brand-200")}>
            <span className="text-brand">{o.i}</span><div className="mt-1 text-sm font-bold">{o.l}</div><div className="text-xs text-slate-500">{o.d}</div>
          </button>
        ))}
      </div>
      <Field label="Full name" error={fe("name")} required><input className="input" value={f.name} onChange={set("name")} autoComplete="name" required /></Field>
      <Field label="Email" error={fe("email")} required><input className="input" type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></Field>
      <Field label="Phone (optional)" hint="Never shown publicly." error={fe("phone")}><input className="input" value={f.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" /></Field>
      <Field label="Password" hint="At least 8 characters, with a letter and a number." error={fe("password")} required><input className="input" type="password" value={f.password} onChange={set("password")} autoComplete="new-password" required /></Field>
      <Button type="submit" size="lg" className="w-full" loading={busy} icon={<UserPlus className="h-4 w-4" />}>Create account</Button>
      <p className="text-center text-sm text-slate-500">Already registered? <Link href="/login" className="font-semibold text-brand">Sign in</Link></p>
    </form>
  );
}
