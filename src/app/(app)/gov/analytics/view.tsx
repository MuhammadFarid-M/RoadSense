"use client";
import { ErrorBox, PageHeader, Spinner, StatCard } from "@/components/ui";
import { AreaBars, DeptPerformance, MonthlyTrend, SeverityDonut, StatusBars, money, type Analytics } from "@/components/charts";
import { useApi } from "@/lib/client";
import { IndianRupee, Timer } from "lucide-react";

export function AnalyticsView() {
  const { data, error, loading, reload } = useApi<Analytics>("/api/gov/analytics");
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? "Failed"} retry={reload} />;
  return (
    <div className="space-y-5">
      <PageHeader title="Analytics" subtitle="Live aggregates from the complaint database." />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Average repair completion time" value={data.avgRepairDays != null ? `${data.avgRepairDays.toFixed(1)} days` : "—"} icon={<Timer className="h-5 w-5" />} sub="from report to resolved" />
        <StatCard label="Total vehicle damage (owner estimates)" value={money(data.overview.damageTotal)} icon={<IndianRupee className="h-5 w-5" />} sub={`${data.overview.damageReports} reports · not verified`} />
        <StatCard label="Total complaints" value={data.overview.total} tone="slate" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2"><AreaBars data={data.byArea} /><SeverityDonut data={data.bySeverity} /><MonthlyTrend data={data.monthly} /><StatusBars data={data.byStatus} /></div>
      <DeptPerformance data={data.departments} />
    </div>
  );
}
