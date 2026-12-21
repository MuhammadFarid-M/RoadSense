"use client";
import Link from "next/link";
import { useState } from "react";
import { FileText, PlusCircle } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, PageHeader, Pagination, Spinner, cx } from "@/components/ui";
import { ReportCard, type PublicReport } from "@/components/ReportCard";
import { useApi } from "@/lib/client";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/workflow";

export function MyReportsView() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<{ items: PublicReport[]; total: number; pageSize: number }>(`/api/reports?scope=mine&page=${page}&pageSize=10${status ? `&status=${status}` : ""}`);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My reports" subtitle="Track every pothole you've reported and see what the authorities have done." actions={<Link href="/report"><Button icon={<PlusCircle className="h-4 w-4" />}>New report</Button></Link>} />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter by status">
        {[["", "All"], ...STATUS_ORDER.map((s) => [s, STATUS_LABELS[s]])].map(([v, l]) => (
          <button key={v} role="tab" aria-selected={status === v} onClick={() => { setStatus(v); setPage(1); }}
            className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition", status === v ? "bg-brand text-white" : "bg-white text-slate-600 shadow-sm hover:bg-brand-50")}>{l}</button>
        ))}
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? (
        <Card><EmptyState icon={<FileText className="h-7 w-7" />} title={status ? "No reports with this status" : "You haven't reported anything yet"} text="Spotted a pothole? Report it with a photo and location." action={<Link href="/report"><Button>Report a pothole</Button></Link>} /></Card>
      ) : (
        <div className="space-y-3">{data.items.map((r) => <ReportCard key={r.id} r={r} href={`/my-reports/${r.id}`} />)}
          <Card><Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} /></Card></div>
      )}
    </div>
  );
}
