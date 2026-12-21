"use client";
import Link from "next/link";
import { Car, FileWarning, PlusCircle } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, PageHeader, Spinner, cx, useUi } from "@/components/ui";
import { api, fmtDate, useApi } from "@/lib/client";
import { inr } from "@/lib/damage";

export type DamageDto = {
  id: string; code: string; status: "SUBMITTED" | "ACKNOWLEDGED" | "CLOSED"; govNote: string | null; incidentAt: string; createdAt: string; description: string; howItHappened: string | null;
  vehicle: { registration: string; type: string; model: string }; location: { address: string | null; area: string | null; latitude: number; longitude: number };
  pothole: { id: string; code: string | null; severity: string; status: string } | null; images: { id: string; url: string }[];
  estimates: { id: string; kind: string; fileUrl: string; fileName: string; amount: number | null }[];
  components: { id: string; component: string; otherLabel: string | null; action: string; repairCost: number; replacementCost: number }[]; labourCost: number; totals: { parts: number; labour: number; total: number };
};
export const DAMAGE_STATUS: Record<string, { l: string; c: string }> = { SUBMITTED: { l: "Submitted", c: "bg-slate-100 text-slate-700" }, ACKNOWLEDGED: { l: "Acknowledged by authority", c: "bg-emerald-100 text-emerald-700" }, CLOSED: { l: "Closed", c: "bg-slate-200 text-slate-600" } };

export function DamageHub({ isOwner }: { isOwner: boolean }) {
  const { toast } = useUi();
  const { data, error, loading, reload } = useApi<{ items: DamageDto[]; total: number }>(isOwner ? "/api/vehicle-damage" : null);

  if (!isOwner) return (
    <div className="mx-auto max-w-xl"><Card><EmptyState icon={<Car className="h-7 w-7" />} title="Vehicle owner feature" text="Enable vehicle owner features on your account to record pothole damage, estimate repair costs and keep a damage history."
      action={<Button onClick={async () => { try { await api("/api/me", { method: "PATCH", json: { becomeVehicleOwner: true } }); location.reload(); } catch (e) { toast("error", (e as Error).message); } }}>Enable vehicle owner features</Button>} /></Card></div>
  );
  const total = data?.items.reduce((s, d) => s + d.totals.total, 0) ?? 0;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Vehicle damage" subtitle="Your pothole damage history and estimated repair costs." actions={<Link href="/vehicle-damage/new"><Button icon={<PlusCircle className="h-4 w-4" />}>Report damage</Button></Link>} />
      {loading && !data ? <Spinner /> : error ? <ErrorBox message={error} retry={reload} /> : !data?.items.length ? (
        <Card><EmptyState icon={<FileWarning className="h-7 w-7" />} title="No damage reports yet" text="If a pothole damaged your vehicle, record it here with photos and a cost estimate." action={<Link href="/vehicle-damage/new"><Button>Report vehicle damage</Button></Link>} /></Card>
      ) : (
        <>
          <Card className="mb-4 flex items-center justify-between p-4"><div><div className="text-xs font-semibold text-slate-500">Total estimated loss ({data.total} report{data.total === 1 ? "" : "s"})</div><div className="text-2xl font-extrabold">{inr(total)}</div></div><span className="text-xs text-slate-400">Owner estimates, not verified</span></Card>
          <div className="space-y-3">{data.items.map((d) => (
            <Link key={d.id} href={`/vehicle-damage/${d.id}`} className="card flex gap-3 p-3 transition hover:-translate-y-0.5 hover:shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.images[0]?.url} alt="" className="h-20 w-20 shrink-0 rounded-xl bg-slate-100 object-cover" />
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-slate-500">{d.code}</span><span className={cx("rounded-full px-2 py-0.5 text-xs font-bold", DAMAGE_STATUS[d.status].c)}>{DAMAGE_STATUS[d.status].l}</span></div>
                <div className="font-bold">{d.vehicle.registration} · {d.vehicle.model}</div><div className="line-clamp-1 text-sm text-slate-500">{d.description}</div>
                <div className="mt-1 flex justify-between text-xs text-slate-500"><span>{fmtDate(d.incidentAt)}{d.pothole?.code ? ` · linked ${d.pothole.code}` : ""}</span><b className="text-navy">{inr(d.totals.total)} est.</b></div></div>
            </Link>))}</div>
        </>
      )}
    </div>
  );
}
