"use client";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ClipboardList, Hammer, IndianRupee, ShieldCheck, Timer } from "lucide-react";
import { Button, Card, ErrorBox, PageHeader, SeverityBadge, Spinner, StatCard, StatusBadge } from "@/components/ui";
import { AreaBars, MonthlyTrend, SeverityDonut, money, type Analytics } from "@/components/charts";
import { fmtDate, useApi } from "@/lib/client";
import type { ReportStatus, Severity } from "@prisma/client";

export type Row = { id: string; code: string; citizen: string; severity: Severity; status: ReportStatus; createdAt: string; location: string; area: string | null; department: string | null; team: string | null };

export function GovDashboard({ department }: { department: string }) {
  const a = useApi<Analytics>("/api/gov/stats");
  const recent = useApi<{ items: Row[] }>("/api/gov/reports?pageSize=6");
  if (a.loading && !a.data) return <Spinner />;
  if (a.error || !a.data) return <ErrorBox message={a.error ?? "Failed to load"} retry={a.reload} />;
  const o = a.data.overview;
  return (
    <div className="space-y-6">
      <PageHeader title="Government dashboard" subtitle={department} actions={<Link href="/gov/complaints"><Button icon={<ClipboardList className="h-4 w-4" />}>Manage complaints</Button></Link>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total complaints" value={o.total} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Pending review" value={o.pending} tone="amber" icon={<Timer className="h-5 w-5" />} />
        <StatCard label="Verified potholes" value={o.verified} tone="blue" icon={<ShieldCheck className="h-5 w-5" />} />
        <StatCard label="Repairs in progress" value={o.inProgress} tone="slate" icon={<Hammer className="h-5 w-5" />} sub="assigned + in progress" />
        <StatCard label="Successfully repaired" value={o.resolved} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="High-severity open" value={o.high} tone="red" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard label="Vehicle damage (est.)" value={money(o.damageTotal)} icon={<IndianRupee className="h-5 w-5" />} sub={`${o.damageReports} owner-estimated report${o.damageReports === 1 ? "" : "s"}`} />
        <StatCard label="Avg. days to repair" value={a.data.avgRepairDays != null ? a.data.avgRepairDays.toFixed(1) : "—"} icon={<Timer className="h-5 w-5" />} />
      </div>
      <div className="grid gap-5 lg:grid-cols-3"><SeverityDonut data={a.data.bySeverity} /><div className="lg:col-span-2"><MonthlyTrend data={a.data.monthly} /></div></div>
      <div className="grid gap-5 lg:grid-cols-2"><AreaBars data={a.data.byArea} />
        <Card className="overflow-hidden"><div className="flex items-center justify-between p-5 pb-3"><h3 className="font-bold">Latest complaints</h3><Link href="/gov/complaints" className="text-sm font-semibold text-brand">View all</Link></div>
          {recent.data ? <ul className="divide-y divide-slate-100">{recent.data.items.map((r) => (
            <li key={r.id}><Link href={`/gov/complaints/${r.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-brand-50"><div className="min-w-0 flex-1"><div className="font-bold">{r.code}</div><div className="truncate text-slate-500">{r.location} · {fmtDate(r.createdAt)}</div></div><SeverityBadge severity={r.severity} /><StatusBadge status={r.status} /></Link></li>))}
            {!recent.data.items.length && <li className="p-5 text-sm text-slate-500">No complaints yet.</li>}</ul> : <Spinner />}</Card></div>
    </div>
  );
}
