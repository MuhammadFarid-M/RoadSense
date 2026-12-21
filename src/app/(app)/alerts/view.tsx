"use client";
import Link from "next/link";
import { BellRing, Info, MapPin, Siren } from "lucide-react";
import { Button, Card, EmptyState, PageHeader, SeverityBadge, Spinner } from "@/components/ui";
import { useAlerts } from "@/components/AlertsProvider";
import { fmtDateTime, useApi, useConfig } from "@/lib/client";
import { formatDistance } from "@/lib/geo";

type H = { id: string; distanceM: number; at: string; report: { id: string; code: string | null; severity: "HIGH" | "MEDIUM" | "LOW"; location: { address: string | null; area: string | null } } };

export function AlertsView() {
  const al = useAlerts();
  const cfg = useConfig();
  const { data, loading } = useApi<{ history: H[] }>(`/api/alerts?h=${al.active?.id ?? ""}`);
  const options = cfg?.proximityOptionsM ?? [100, 250, 500];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Pothole alerts" subtitle="Get warned about reported potholes near your live location." />
      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-sev-high"><Siren className="h-6 w-6" /></span>
          <div className="flex-1"><div className="font-bold">{al.enabled ? "Alerts are ON" : "Alerts are OFF"}</div>
            <div className="text-sm text-slate-500">{al.enabled ? (al.position ? `Tracking your location · ${al.nearby.length} known pothole${al.nearby.length === 1 ? "" : "s"} within ${al.radiusM} m` : "Waiting for GPS…") : "Your browser will ask for location (and notification) permission when you turn this on."}</div></div>
          {al.enabled ? <Button variant="secondary" onClick={al.stop}>Turn off</Button> : <Button onClick={al.start} icon={<BellRing className="h-4 w-4" />}>Turn on alerts</Button>}
        </div>
        {al.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{al.error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><div className="mb-1.5 text-sm font-semibold">Alert distance</div>
            <div className="flex gap-2" role="radiogroup">{options.map((m) => <button key={m} role="radio" aria-checked={al.radiusM === m} onClick={() => al.setRadius(m)} className={`flex-1 rounded-xl border-2 py-2 text-sm font-bold ${al.radiusM === m ? "border-brand bg-brand text-white" : "border-slate-200 hover:border-brand-200"}`}>{m} m</button>)}</div></div>
          <div><div className="mb-1.5 text-sm font-semibold">Audio alert</div>
            <button role="switch" aria-checked={al.sound} onClick={() => al.setSound(!al.sound)} className={`flex w-full items-center justify-between rounded-xl border-2 px-3 py-2 text-sm font-bold ${al.sound ? "border-brand bg-brand-50 text-brand" : "border-slate-200 text-slate-500"}`}>{al.sound ? "Sound on (beep + voice for high severity)" : "Sound off — visual only"}</button></div>
        </div>
        <div className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p><b>Please note:</b> alerts rely on your browser&apos;s location access. Browsers pause location tracking and scripts when RoadSense is closed or the device sleeps, so alerts work best with the app open (a backgrounded tab may still show system notifications if you allowed them). Only <i>reported</i> potholes are known — stay alert and never use your phone while driving.</p></div>
      </Card>

      {al.enabled && al.nearby.length > 0 && (
        <Card className="p-5"><h2 className="mb-3 font-bold">Nearby right now</h2>
          <ul className="divide-y divide-slate-100">{al.nearby.map((a) => <li key={a.id} className="flex items-center gap-3 py-2 text-sm"><SeverityBadge severity={a.severity} /><span className="flex-1 truncate">{a.address}</span><b>{formatDistance(a.distanceM)}</b></li>)}</ul></Card>
      )}

      <Card className="p-5"><h2 className="mb-3 font-bold">Alert history</h2>
        {loading && !data ? <Spinner /> : !data?.history.length ? <EmptyState title="No alerts yet" text="Alerts you receive will be listed here." /> : (
          <ul className="divide-y divide-slate-100">{data.history.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm"><SeverityBadge severity={h.report.severity} />
              <Link href={`/community?focus=${h.report.id}`} className="flex flex-1 items-center gap-1 font-semibold hover:text-brand"><MapPin className="h-4 w-4 text-brand" />{h.report.location.address ?? h.report.location.area ?? h.report.code}</Link>
              <span className="text-slate-500">{formatDistance(h.distanceM)} away · {fmtDateTime(h.at)}</span></li>
          ))}</ul>)}
      </Card>
    </div>
  );
}
