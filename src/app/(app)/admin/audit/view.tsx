"use client";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Card, EmptyState, ErrorBox, PageHeader, Pagination, Spinner } from "@/components/ui";
import { fmtDateTime, useApi, useDebounced } from "@/lib/client";

type L = { id: string; at: string; actor: string; actorEmail?: string; action: string; entity: string; entityId: string | null; details: unknown; ip: string | null };
const ENTITIES = ["User", "PotholeReport", "VehicleDamageReport", "Department", "RepairTeam", "SystemSetting", "System"];

export function AuditView() {
  const [q, setQ] = useState(""); const dq = useDebounced(q);
  const [entity, setEntity] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [dq, entity]);
  const qs = new URLSearchParams({ page: String(page), pageSize: "25" });
  if (dq) qs.set("q", dq); if (entity) qs.set("entity", entity);
  const { data, error, loading, reload } = useApi<{ items: L[]; total: number; pageSize: number }>(`/api/admin/audit?${qs}`);
  return (
    <div className="space-y-4">
      <PageHeader title="Audit logs" subtitle="Append-only record of sensitive actions across the system." />
      <Card className="grid gap-3 p-4 sm:grid-cols-3"><div className="relative sm:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" placeholder="Search action, actor or entity ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
        <select className="input" value={entity} onChange={(e) => setEntity(e.target.value)} aria-label="Entity"><option value="">All entities</option>{ENTITIES.map((e) => <option key={e}>{e}</option>)}</select></Card>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? <Card><EmptyState title="No log entries" /></Card> : (
        <Card className="overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[46rem]"><thead className="bg-brand-50"><tr><th className="th">Time</th><th className="th">Actor</th><th className="th">Action</th><th className="th">Entity</th><th className="th">Details</th><th className="th">IP</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{data.items.map((l) => (
            <tr key={l.id}><td className="td whitespace-nowrap text-xs">{fmtDateTime(l.at)}</td><td className="td"><div className="font-semibold">{l.actor}</div><div className="text-xs text-slate-500">{l.actorEmail}</div></td><td className="td font-mono text-xs">{l.action}</td>
              <td className="td text-xs">{l.entity}<div className="text-slate-400">{l.entityId?.slice(0, 10)}</div></td><td className="td max-w-xs truncate font-mono text-[11px] text-slate-500" title={JSON.stringify(l.details)}>{l.details ? JSON.stringify(l.details) : "—"}</td><td className="td text-xs">{l.ip ?? "—"}</td></tr>))}</tbody></table></div>
          <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} /></Card>)}
    </div>
  );
}
