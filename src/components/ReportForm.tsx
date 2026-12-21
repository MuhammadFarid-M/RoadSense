"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Send } from "lucide-react";
import { Button, Card, Field, cx, useUi } from "./ui";
import { ImageUploader, type Picked } from "./ImageUploader";
import { LocationPicker, type PickedLocation } from "./LocationPicker";
import { ReportCard, type PublicReport } from "./ReportCard";
import { api, ApiClientError, toLocalInput, useConfig } from "@/lib/client";
import { SEVERITY_META } from "@/lib/severity";

export type DetectionPayload = { modelName: string; modelVersion?: string; imageWidth?: number; imageHeight?: number; count: number; maxConfidence: number | null; severity: "HIGH" | "MEDIUM" | "LOW" | null; detections: unknown[] };
type Sev = "HIGH" | "MEDIUM" | "LOW";
type Done = { report: PublicReport; notified: { officials: number; webhook: string } | null; department: string | null };

export function ReportForm({ initialFiles = [], initialSeverity, detection, initialLocation }: { initialFiles?: Picked[]; initialSeverity?: Sev | null; detection?: DetectionPayload; initialLocation?: PickedLocation | null }) {
  const cfg = useConfig();
  const { toast } = useUi();
  const [files, setFiles] = useState<Picked[]>(initialFiles);
  const [loc, setLoc] = useState<PickedLocation | null>(initialLocation ?? null);
  const [severity, setSeverity] = useState<Sev | "">(initialSeverity ?? "");
  const [description, setDescription] = useState("");
  const [when, setWhen] = useState("");
  const [notifyDepartment, setNotify] = useState(true);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [dups, setDups] = useState<PublicReport[] | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  useEffect(() => setWhen(toLocalInput()), []);
  useEffect(() => { if (initialFiles.length) setFiles(initialFiles); }, [initialFiles.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (initialSeverity) setSeverity(initialSeverity); }, [initialSeverity]);

  function validate() {
    const e: Record<string, string> = {};
    if (!files.length) e.photos = "Add at least one photograph.";
    if (!loc) e.location = "Choose the pothole's location (GPS, address or map).";
    if (!severity) e.severity = "Select a severity.";
    if (description.trim().length < 10) e.description = "Describe the pothole in at least 10 characters.";
    if (!when || isNaN(Date.parse(when))) e.when = "Enter the date and time.";
    else if (new Date(when).getTime() > Date.now() + 60000) e.when = "The date and time cannot be in the future.";
    setErrs(e);
    return !Object.keys(e).length;
  }

  async function submit(force = false) {
    if (!validate()) { toast("error", "Please fix the highlighted fields."); return; }
    setBusy(true); setDups(null);
    try {
      const fd = new FormData();
      fd.append("data", JSON.stringify({ latitude: loc!.latitude, longitude: loc!.longitude, address: loc!.address || null, area: loc!.area || null, city: loc!.city || null,
        severity, description, occurredAt: new Date(when).toISOString(), notifyDepartment, force, detection }));
      files.forEach((f) => fd.append("photos", f.file));
      setDone(await api<Done>("/api/reports", { method: "POST", form: fd }));
      toast("success", "Report submitted!");
    } catch (e) {
      const ce = e as ApiClientError;
      if (ce.status === 409 && ce.data?.duplicate) setDups(ce.data.duplicates as PublicReport[]);
      else { toast("error", ce.message); const d = ce.data?.details as Record<string, string[]> | undefined; if (d) setErrs(Object.fromEntries(Object.entries(d).map(([k, v]) => [k === "occurredAt" ? "when" : k, v[0]]))); }
    } finally { setBusy(false); }
  }
  async function confirmExisting(id: string) {
    try { await api(`/api/reports/${id}/vote`, { method: "POST", json: { type: "STILL_EXISTS", on: true } }); toast("success", "Thanks! Your confirmation was added to the existing report."); setDups(null); location.href = "/my-reports"; }
    catch (e) { toast("error", (e as Error).message); }
  }

  if (done) {
    const n = done.notified;
    return (
      <Card className="mx-auto max-w-lg space-y-4 p-6 text-center animate-fade-up">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600"><CheckCircle2 className="h-9 w-9" /></div>
        <h2 className="text-2xl font-extrabold">Report submitted</h2>
        <div><div className="text-xs font-semibold uppercase text-slate-500">Your report ID</div><div className="text-3xl font-extrabold text-brand">{done.report.code}</div><div className="text-sm text-slate-500">Status: Submitted</div></div>
        <p className="rounded-xl bg-brand-50 p-3 text-sm text-slate-700">
          {!n ? "This report is public on the map but the department was not formally notified." : n.officials ? `${done.department} officials were notified in the RoadSense dashboard.` : `No official accounts are linked to ${done.department} yet, so nobody was notified in-app.`}
          {n && (n.webhook === "sent" ? " It was also forwarded to the department's external system." : n.webhook === "failed" ? " Forwarding to the department's external system failed." : " No external department system is connected.")}
        </p>
        <div className="flex flex-wrap justify-center gap-2"><Link href={`/my-reports/${done.report.id}`}><Button>Track this report</Button></Link><Link href="/map"><Button variant="secondary">View on map</Button></Link><Button variant="ghost" onClick={() => location.reload()}>Report another</Button></div>
      </Card>
    );
  }

  const sevOptions: { v: Sev; hint: string }[] = [
    { v: "HIGH", hint: cfg ? `> ${cfg.severity.highMinCm} cm deep` : "" },
    { v: "MEDIUM", hint: cfg ? `${cfg.severity.mediumMinCm}–${cfg.severity.highMinCm} cm` : "" },
    { v: "LOW", hint: cfg ? `< ${cfg.severity.mediumMinCm} cm` : "" },
  ];

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(false); }} className="space-y-5" noValidate>
      <Card className="space-y-2 p-5"><h2 className="font-bold">Upload photos <span className="text-sev-high">*</span></h2>
        <ImageUploader files={files} onChange={setFiles} maxMb={cfg?.maxUploadMb ?? 8} error={errs.photos} capture /></Card>
      <Card className="space-y-2 p-5"><h2 className="font-bold">Location <span className="text-sev-high">*</span></h2><LocationPicker value={loc} onChange={setLoc} error={errs.location} /></Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-bold">Severity <span className="text-sev-high">*</span></h2>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Severity">
          {sevOptions.map(({ v, hint }) => (
            <button key={v} type="button" role="radio" aria-checked={severity === v} onClick={() => setSeverity(v)}
              className={cx("rounded-xl border-2 p-3 text-center transition", severity === v ? "text-white shadow-sm" : "border-slate-200 bg-white hover:border-slate-300")}
              style={severity === v ? { background: SEVERITY_META[v].color, borderColor: SEVERITY_META[v].color } : undefined}>
              <div className="font-extrabold">{SEVERITY_META[v].label}</div><div className={cx("text-xs", severity === v ? "text-white/90" : "text-slate-500")}>{hint}</div>
            </button>
          ))}
        </div>
        {detection?.severity && <p className="text-xs text-slate-500">Pre-filled from the AI detection result. You can change it.</p>}
        {errs.severity && <p role="alert" className="text-xs font-medium text-sev-high">{errs.severity}</p>}
      </Card>
      <Card className="space-y-4 p-5">
        <Field label="Description" error={errs.description} required hint="What does it look like? Which lane? Any danger?"><textarea className="input min-h-28" value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} /></Field>
        <Field label="Date and time" error={errs.when} required><input type="datetime-local" className="input" value={when} max={toLocalInput()} onChange={(e) => setWhen(e.target.value)} /></Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-brand-50 p-3 text-sm"><input type="checkbox" checked={notifyDepartment} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" />
          <span><b>Notify the concerned government department</b><br /><span className="text-slate-600">Routes this as a formal complaint to the department responsible for this area.</span></span></label>
      </Card>

      {dups && (
        <Card className="space-y-3 border-amber-300 bg-amber-50 p-5" role="alert">
          <div className="flex items-center gap-2 font-bold text-amber-800"><AlertTriangle className="h-5 w-5" />A similar report already exists nearby</div>
          <p className="text-sm text-amber-900">To avoid duplicates, confirm the existing report instead — or submit yours anyway if it&apos;s a different pothole.</p>
          {dups.map((d) => <div key={d.id} className="space-y-2"><ReportCard r={d} compact /><Button size="sm" variant="secondary" onClick={() => confirmExisting(d.id)}>It&apos;s the same — confirm this one</Button></div>)}
          <Button type="button" variant="secondary" onClick={() => submit(true)} loading={busy}>Submit mine anyway</Button>
        </Card>
      )}
      <Button type="submit" size="lg" className="w-full" loading={busy} icon={<Send className="h-5 w-5" />}>Submit report</Button>
    </form>
  );
}
