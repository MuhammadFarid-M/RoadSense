"use client";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, EmptyState } from "./ui";
import { STATUS_LABELS } from "@/lib/workflow";
import { SEVERITY_META } from "@/lib/severity";
import { inr } from "@/lib/damage";
import type { ReactNode } from "react";

export type Analytics = {
  overview: { total: number; pending: number; verified: number; inProgress: number; resolved: number; rejected: number; high: number; damageReports: number; damageTotal: number };
  bySeverity: { name: "HIGH" | "MEDIUM" | "LOW"; count: number }[]; byStatus: { name: string; count: number }[]; byArea: { name: string; count: number }[];
  monthly: { month: string; reported: number; resolved: number }[]; avgRepairDays: number | null; departments: { name: string; total: number; resolved: number; days: number | null }[];
};

const BRAND = "#0759A8", NAVY = "#092C50", GREEN = "#059669";
const tip = { contentStyle: { borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 } };
const monthLabel = (m: string) => new Date(`${m}-01`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });

export function ChartCard({ title, sub, children, empty }: { title: string; sub?: string; children: ReactNode; empty?: boolean }) {
  return (
    <Card className="p-5"><h3 className="font-bold">{title}</h3>{sub && <p className="text-xs text-slate-500">{sub}</p>}
      <div className="mt-3 h-64">{empty ? <EmptyState title="No data yet" /> : children}</div></Card>
  );
}

export function SeverityDonut({ data }: { data: Analytics["bySeverity"] }) {
  const rows = data.map((d) => ({ name: SEVERITY_META[d.name].label, value: d.count, color: SEVERITY_META[d.name].color }));
  return (
    <ChartCard title="Reports by severity" empty={rows.every((r) => !r.value)}>
      <ResponsiveContainer><PieChart><Pie data={rows} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>{rows.map((r) => <Cell key={r.name} fill={r.color} />)}</Pie><Tooltip {...tip} /><Legend /></PieChart></ResponsiveContainer>
    </ChartCard>
  );
}
export function AreaBars({ data }: { data: Analytics["byArea"] }) {
  return (
    <ChartCard title="Reports by area" sub="Top areas by number of reports" empty={!data.length}>
      <ResponsiveContainer><BarChart data={data} layout="vertical" margin={{ left: 20 }}><CartesianGrid horizontal={false} stroke="#eef2f7" /><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis type="category" dataKey="name" width={100} fontSize={12} /><Tooltip {...tip} /><Bar dataKey="count" name="Reports" fill={BRAND} radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer>
    </ChartCard>
  );
}
export function MonthlyTrend({ data }: { data: Analytics["monthly"] }) {
  const rows = data.map((d) => ({ ...d, label: monthLabel(d.month) }));
  return (
    <ChartCard title="Monthly complaint trend" sub="Reported vs resolved (last 12 months)" empty={!rows.length}>
      <ResponsiveContainer><LineChart data={rows}><CartesianGrid stroke="#eef2f7" /><XAxis dataKey="label" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip {...tip} /><Legend />
        <Line type="monotone" dataKey="reported" name="Reported" stroke={BRAND} strokeWidth={3} dot={{ r: 3 }} /><Line type="monotone" dataKey="resolved" name="Resolved" stroke={GREEN} strokeWidth={3} dot={{ r: 3 }} /></LineChart></ResponsiveContainer>
    </ChartCard>
  );
}
export function StatusBars({ data }: { data: Analytics["byStatus"] }) {
  const rows = data.map((d) => ({ name: STATUS_LABELS[d.name as keyof typeof STATUS_LABELS] ?? d.name, count: d.count }));
  return (
    <ChartCard title="Complaints by status" empty={!rows.length}>
      <ResponsiveContainer><BarChart data={rows}><CartesianGrid vertical={false} stroke="#eef2f7" /><XAxis dataKey="name" fontSize={11} interval={0} angle={-20} textAnchor="end" height={55} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip {...tip} /><Bar dataKey="count" name="Complaints" fill={NAVY} radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
    </ChartCard>
  );
}
export function DeptPerformance({ data }: { data: Analytics["departments"] }) {
  return (
    <Card className="overflow-hidden"><div className="p-5 pb-3"><h3 className="font-bold">Department performance</h3><p className="text-xs text-slate-500">Formal complaints routed to each department</p></div>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-brand-50"><tr><th className="th">Department</th><th className="th text-right">Complaints</th><th className="th text-right">Resolved</th><th className="th text-right">Resolution rate</th><th className="th text-right">Avg. days to repair</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{data.map((d) => (
          <tr key={d.name}><td className="td font-semibold">{d.name}</td><td className="td text-right">{d.total}</td><td className="td text-right">{d.resolved}</td><td className="td text-right">{d.total ? `${Math.round((d.resolved / d.total) * 100)}%` : "—"}</td><td className="td text-right">{d.days != null ? d.days.toFixed(1) : "—"}</td></tr>))}
          {!data.length && <tr><td className="td text-slate-500" colSpan={5}>No departments.</td></tr>}</tbody></table></div></Card>
  );
}
export const money = inr;
