"use client";
import Link from "next/link";
import { useState } from "react";
import { LogIn } from "lucide-react";
import { Button, Field } from "@/components/ui";
import { api } from "@/lib/client";

const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "true"; // set only on the separate demo deployment

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await api<{ redirect: string }>("/api/auth/login", { method: "POST", json: { email, password } });
      location.href = r.redirect;
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div><h1 className="text-3xl font-extrabold">Welcome back</h1><p className="mt-1 text-sm text-slate-500">Sign in to RoadSense.</p></div>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      <Field label="Email" required><input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
      <Field label="Password" required><input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
      <Button type="submit" size="lg" className="w-full" loading={busy} icon={<LogIn className="h-4 w-4" />}>Sign in</Button>
      <p className="text-center text-sm text-slate-500">New to RoadSense? <Link href="/register" className="font-semibold text-brand">Create an account</Link></p>
      {DEMO && <details open className="rounded-xl bg-brand-50 p-3 text-xs text-slate-600">
        <summary className="cursor-pointer font-semibold text-brand">Demo accounts (sample data) — click one to fill in</summary>
        <ul className="mt-2 space-y-1">
          {[["Citizen", "citizen@roadsense.test"], ["Vehicle owner", "owner@roadsense.test"], ["Government (City Corporation)", "gov@roadsense.test"], ["Government (Highways)", "highways@roadsense.test"], ["Administrator", "admin@roadsense.test"]].map(([r, e]) => (
            <li key={e}><button type="button" className="text-left hover:underline" onClick={() => { setEmail(e); setPassword("RoadSense@123"); }}><b>{r}</b> — {e}</button></li>
          ))}
          <li>Password: RoadSense@123</li>
        </ul>
      </details>}
    </form>
  );
}
