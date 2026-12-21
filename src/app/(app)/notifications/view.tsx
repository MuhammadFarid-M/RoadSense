"use client";
import Link from "next/link";
import { AlertTriangle, Bell, CheckCheck, CheckCircle2, ClipboardCheck, Hammer, Info, Trash2, Truck } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, PageHeader, Spinner, cx, useUi } from "@/components/ui";
import { api, timeAgo, useApi } from "@/lib/client";
import type { ReactNode } from "react";

type N = { id: string; type: string; title: string; body: string; link: string | null; isRead: boolean; createdAt: string };
const ICON: Record<string, ReactNode> = {
  NEARBY_ALERT: <AlertTriangle className="h-5 w-5" />, REPORT_SUBMITTED: <ClipboardCheck className="h-5 w-5" />, GOV_ACKNOWLEDGED: <CheckCircle2 className="h-5 w-5" />,
  REPORT_VERIFIED: <CheckCircle2 className="h-5 w-5" />, REPAIR_ASSIGNED: <Truck className="h-5 w-5" />, REPAIR_IN_PROGRESS: <Hammer className="h-5 w-5" />, REPAIR_COMPLETED: <CheckCheck className="h-5 w-5" />,
  REPORT_REJECTED: <AlertTriangle className="h-5 w-5" />, DAMAGE_UPDATE: <Info className="h-5 w-5" />, NEW_COMPLAINT: <Bell className="h-5 w-5" />, SYSTEM: <Info className="h-5 w-5" />,
};

export function NotificationsView() {
  const { toast, confirm } = useUi();
  const { data, error, loading, reload } = useApi<{ items: N[]; unread: number }>("/api/notifications");
  const read = async (ids?: string[]) => { await api("/api/notifications", { method: "PATCH", json: ids ? { ids } : { all: true } }); reload(); };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Notifications" subtitle={data ? `${data.unread} unread` : undefined}
        actions={<><Button variant="secondary" size="sm" disabled={!data?.unread} icon={<CheckCheck className="h-4 w-4" />} onClick={async () => { await read(); toast("success", "All marked as read."); }}>Mark all read</Button>
          <Button variant="ghost" size="sm" disabled={!data?.items.length} icon={<Trash2 className="h-4 w-4" />} onClick={async () => { if (await confirm({ title: "Clear all notifications?", text: "This removes every notification permanently.", confirmLabel: "Clear all", danger: true })) { await api("/api/notifications", { method: "DELETE" }); reload(); } }}>Clear</Button></>} />
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? <Card><EmptyState icon={<Bell className="h-7 w-7" />} title="You're all caught up" text="Updates about your reports, repairs and nearby potholes appear here." /></Card> : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {data.items.map((n) => (
            <div key={n.id} className={cx("flex gap-3 p-4", !n.isRead && "bg-brand-50/60")}>
              <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", n.isRead ? "bg-slate-100 text-slate-500" : "bg-brand text-white")}>{ICON[n.type] ?? <Bell className="h-5 w-5" />}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2"><div className={cx("text-sm", !n.isRead ? "font-bold" : "font-semibold")}>{n.title}</div><time className="shrink-0 text-xs text-slate-400" title={new Date(n.createdAt).toLocaleString()}>{timeAgo(n.createdAt)}</time></div>
                <p className="text-sm text-slate-600">{n.body}</p>
                <div className="mt-1 flex gap-3 text-xs font-semibold">
                  {n.link && <Link href={n.link} onClick={() => !n.isRead && read([n.id])} className="text-brand">Open</Link>}
                  {!n.isRead && <button onClick={() => read([n.id])} className="text-slate-500 hover:text-brand">Mark as read</button>}
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
