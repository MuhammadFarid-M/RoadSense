"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { Button, Card, Field, PageHeader, useUi } from "@/components/ui";
import { ImageUploader, type Picked } from "@/components/ImageUploader";
import { LocationPicker, type PickedLocation } from "@/components/LocationPicker";
import { CostEstimator, type CostRow } from "@/components/CostEstimator";
import { api, ApiClientError, toLocalInput, useApi, useConfig } from "@/lib/client";
import type { PublicReport } from "@/components/ReportCard";

export function NewDamage({ pothole }: { pothole?: string }) {
  const router = useRouter();
  const { toast } = useUi();
  const cfg = useConfig();
  const vehicles = useApi<{ vehicles: { id: string; registration: string; type: string; model: string }[] }>("/api/vehicles");
  const mine = useApi<{ items: PublicReport[] }>("/api/reports?scope=community&pageSize=50&includeResolved=true");
  const [reg, setReg] = useState("");
  const [vtype, setVtype] = useState("CAR");
  const [model, setModel] = useState("");
  const [when, setWhen] = useState("");
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const [code, setCode] = useState(pothole ?? "");
  const [desc, setDesc] = useState("");
  const [how, setHow] = useState("");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [rows, setRows] = useState<CostRow[]>([]);
  const [labour, setLabour] = useState(0);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setWhen(toLocalInput()), []);

  function pickVehicle(r: string) {
    setReg(r);
    const v = vehicles.data?.vehicles.find((x) => x.registration === r.toUpperCase());
    if (v) { setVtype(v.type); setModel(v.model); }
  }
  function validate() {
    const e: Record<string, string> = {};
    if (!/^[A-Za-z0-9 -]{4,15}$/.test(reg.trim())) e.reg = "Enter a valid registration number.";
    if (model.trim().length < 2) e.model = "Enter the vehicle model.";
    if (!when || new Date(when).getTime() > Date.now() + 60000) e.when = "Enter a valid incident date (not in the future).";
    if (!loc) e.loc = "Choose where it happened.";
    if (desc.trim().length < 10) e.desc = "Describe the damage (min 10 characters).";
    if (!photos.length) e.photos = "Upload at least one photograph of the damage.";
    if (!rows.length) e.rows = "Select at least one damaged component.";
    else if (rows.some((r) => r.component === "OTHER" && !r.otherLabel.trim())) e.rows = "Name the 'Other' component.";
    setErrs(e); return !Object.keys(e).length;
  }
  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) { toast("error", "Please fix the highlighted fields."); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("data", JSON.stringify({
        registration: reg.trim(), vehicleType: vtype, vehicleModel: model.trim(), incidentAt: new Date(when).toISOString(),
        latitude: loc!.latitude, longitude: loc!.longitude, address: loc!.address || null, area: loc!.area || null, city: loc!.city || null,
        potholeCode: code.trim() || null, description: desc, howItHappened: how || null, labourCost: labour,
        components: rows.map((r) => ({ component: r.component, otherLabel: r.otherLabel || null, action: r.action, repairCost: r.repairCost, replacementCost: r.replacementCost })),
      }));
      photos.forEach((p) => fd.append("photos", p.file));
      const r = await api<{ report: { id: string } }>("/api/vehicle-damage", { method: "POST", form: fd });
      toast("success", "Damage report saved."); router.push(`/vehicle-damage/${r.report.id}`);
    } catch (e) {
      const ce = e as ApiClientError; toast("error", ce.message);
      const d = ce.data?.details as Record<string, string[]> | undefined;
      if (d) setErrs(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v[0]])));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/vehicle-damage" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft className="h-4 w-4" />Vehicle damage</Link>
      <PageHeader title="Report vehicle damage" subtitle="Record what happened and estimate the repair cost." />
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Card className="grid gap-4 p-5 sm:grid-cols-3">
          <Field label="Registration number" error={errs.reg ?? errs.registration} required><input className="input uppercase" list="my-vehicles" value={reg} onChange={(e) => pickVehicle(e.target.value)} placeholder="TN45 AB 1234" maxLength={15} />
            <datalist id="my-vehicles">{vehicles.data?.vehicles.map((v) => <option key={v.id} value={v.registration}>{v.model}</option>)}</datalist></Field>
          <Field label="Vehicle type" required><select className="input" value={vtype} onChange={(e) => setVtype(e.target.value)}>{[["CAR", "Car"], ["BIKE", "Bike"], ["SCOOTER", "Scooter"], ["TRUCK", "Truck"], ["OTHER", "Other"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Model" error={errs.model ?? errs.vehicleModel} required><input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Maruti Swift" maxLength={80} /></Field>
        </Card>
        <Card className="space-y-4 p-5">
          <h2 className="font-bold">Incident</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date of incident" error={errs.when ?? errs.incidentAt} required><input type="datetime-local" className="input" value={when} max={toLocalInput()} onChange={(e) => setWhen(e.target.value)} /></Field>
            <Field label="Related pothole report (optional)" hint="Pick a report so authorities can link the two." error={errs.potholeCode}>
              <input className="input" list="pothole-codes" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="RS-2026-000124" />
              <datalist id="pothole-codes">{mine.data?.items.map((r) => <option key={r.id} value={r.code ?? ""}>{r.location.address ?? r.location.area}</option>)}</datalist></Field>
          </div>
          <div><div className="mb-1.5 text-sm font-semibold">Incident location <span className="text-sev-high">*</span></div><LocationPicker value={loc} onChange={setLoc} error={errs.loc} /></div>
          <Field label="Damage description" error={errs.desc ?? errs.description} required><textarea className="input min-h-24" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={2000} /></Field>
          <Field label="How did the pothole cause the damage?" hint="Optional, but helpful for the authorities."><textarea className="input min-h-20" value={how} onChange={(e) => setHow(e.target.value)} maxLength={2000} /></Field>
        </Card>
        <Card className="space-y-2 p-5"><h2 className="font-bold">Damage photographs <span className="text-sev-high">*</span></h2><ImageUploader files={photos} onChange={setPhotos} max={8} maxMb={cfg?.maxUploadMb ?? 8} error={errs.photos} /></Card>
        <Card className="space-y-3 p-5"><h2 className="font-bold">Damaged components &amp; cost estimate</h2><CostEstimator rows={rows} onRows={setRows} labour={labour} onLabour={setLabour} errors={errs.rows ?? errs.components} /></Card>
        <Button type="submit" size="lg" className="w-full" loading={busy} icon={<Send className="h-5 w-5" />}>Save damage report</Button>
      </form>
    </div>
  );
}
