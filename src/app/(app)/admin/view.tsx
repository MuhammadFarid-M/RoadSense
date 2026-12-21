"use client";
import { Activity, AlertTriangle, ClipboardList, EyeOff, LogIn, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { Card, ErrorBox, PageHeader, Spinner, StatCard } from "@/components/ui";
import { AreaBars, DeptPerformance, MonthlyTrend, SeverityDonut, StatusBars, money, type Analytics } from "@/components/charts";
import { timeAgo, useApi } from "@/lib/client";

type Data = Analytics & { users: { total: number; byRole: { name: string; count: number }[] }; activity24h: { newUsers: number; newReports: number; logins: number }; hiddenReports: number; recent: { id: string; at: string; actor: string; action: string; entity: string }[] };

export function AdminOverview() {
  const { data, error, loading, reload } = useApi<Data>("/api/admin/analytics");
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? "Failed"} retry={reload} />;
  const o = data.overview;
  return (
    <div className="space-y-6">
      <PageHeader title="Administrator overview" subtitle="System-wide activity and analytics." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Registered users" value={data.users.total} icon={<Users className="h-5 w-5" />} />
        <StatCard label="All reports" value={o.total} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="High severity open" value={o.high} tone="red" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard label="Hidden by moderation" value={data.hiddenReports} tone="slate" icon={<EyeOff className="h-5 w-5" />} />
        <StatCard label="New users (24 h)" value={data.activity24h.newUsers} tone="green" icon={<UserPlus className="h-5 w-5" />} />
        <StatCard label="New reports (24 h)" value={data.activity24h.newReports} tone="blue" icon={<Activity className="h-5 w-5" />} />
        <StatCard label="Sign-ins (24 h)" value={data.activity24h.logins} tone="amber" icon={<LogIn className="h-5 w-5" />} />
        <StatCard label="Vehicle damage (est.)" value={money(o.damageTotal)} sub="owner estimates" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3"><SeverityDonut data={data.bySeverity} /><div className="lg:col-span-2"><MonthlyTrend data={data.monthly} /></div></div>
      <div className="grid gap-5 lg:grid-cols-2"><AreaBars data={data.byArea} /><StatusBars data={data.byStatus} /></div>
      <div className="grid gap-5 lg:grid-cols-3"><div className="lg:col-span-2"><DeptPerformance data={data.departments} /></div>
        <Card className="p-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Recent activity</h3><Link href="/admin/audit" className="text-sm font-semibold text-brand">Audit log</Link></div>
          <ul className="space-y-2 text-sm">{data.recent.map((l) => <li key={l.id} className="flex justify-between gap-2"><span className="min-w-0 truncate"><b>{l.actor}</b> · {l.action}</span><span className="shrink-0 text-xs text-slate-400">{timeAgo(l.at)}</span></li>)}</ul>
          <h3 className="mb-2 mt-5 font-bold">Users by role</h3><ul className="space-y-1 text-sm">{data.users.byRole.map((r) => <li key={r.name} className="flex justify-between"><span>{r.name}</span><b>{r.count}</b></li>)}</ul></Card></div>
    </div>
  );
}
