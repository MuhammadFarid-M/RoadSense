"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, CircleSlash, Save } from "lucide-react";
import { Button, Card, ErrorBox, Field, PageHeader, Spinner, useUi } from "@/components/ui";
import { api, useApi, useConfig } from "@/lib/client";

type S = { severity: { highMinCm: number; mediumMinCm: number }; duplicateRadiusM: number; proximityOptionsM: number[]; communityRepairedThreshold: number };

export function SettingsView() {
  const { toast } = useUi();
  const cfg = useConfig();
  const { data, error, loading, reload } = useApi<{ settings: S }>("/api/admin/settings");
  const [s, setS] = useState<{ high: string; med: string; dup: string; prox: string; rep: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setS({ high: String(data.settings.severity.highMinCm), med: String(data.settings.severity.mediumMinCm), dup: String(data.settings.duplicateRadiusM), prox: data.settings.proximityOptionsM.join(", "), rep: String(data.settings.communityRepairedThreshold) }); }, [data]);
  if (loading && !data) return <Spinner />;
  if (error || !s) return <ErrorBox message={error ?? "Failed"} retry={reload} />;
  const set = (k: keyof typeof s) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });

  async function save() {
    setBusy(true);
    try {
      const prox = s!.prox.split(",").map((x) => parseInt(x.trim(), 10)).filter((n) => n > 0);
      await api("/api/admin/settings", { method: "PATCH", json: { severity: { highMinCm: Number(s!.high), mediumMinCm: Number(s!.med) }, duplicateRadiusM: Number(s!.dup), proximityOptionsM: prox, communityRepairedThreshold: Number(s!.rep) } });
      toast("success", "Settings saved."); reload();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }
  const integ = cfg ? [["AI pothole detection (DETECTION_API_URL)", cfg.integrations.detection], ["Route planning (ROUTING_URL)", cfg.integrations.routing], ["Address search (GEOCODER_URL)", cfg.integrations.geocoding], ["Email notifications (SMTP_HOST)", cfg.integrations.email], ["Department webhook (DEPARTMENT_WEBHOOK_URL)", cfg.integrations.departmentWebhook]] as const : [];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="System configuration" />
      <Card className="space-y-4 p-5"><h2 className="font-bold">Severity thresholds (pothole depth)</h2>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="High if deeper than (cm)" hint="Default 10"><input className="input" type="number" min={1} step="0.5" value={s.high} onChange={set("high")} /></Field>
          <Field label="Medium from (cm)" hint="Default 5. Below this is Low."><input className="input" type="number" min={0.5} step="0.5" value={s.med} onChange={set("med")} /></Field></div>
        <p className="text-xs text-slate-500">Applied to AI detections that report depth, and shown to citizens as the severity guide. Existing reports keep their severity.</p></Card>
      <Card className="space-y-4 p-5"><h2 className="font-bold">Reports &amp; alerts</h2>
        <div className="grid gap-4 sm:grid-cols-3"><Field label="Duplicate radius (m)" hint="Reports closer than this trigger a duplicate warning."><input className="input" type="number" min={5} value={s.dup} onChange={set("dup")} /></Field>
          <Field label="Alert distance options (m)" hint="Comma separated."><input className="input" value={s.prox} onChange={set("prox")} /></Field>
          <Field label="'Repaired' votes to flag" hint="Officials are notified at this count."><input className="input" type="number" min={1} value={s.rep} onChange={set("rep")} /></Field></div>
        <Button loading={busy} onClick={save} icon={<Save className="h-4 w-4" />}>Save settings</Button></Card>
      <Card className="p-5"><h2 className="mb-3 font-bold">Integrations</h2><p className="mb-3 text-xs text-slate-500">Configured with environment variables on the server (see <code>.env.example</code>). Nothing is simulated when an integration is off.</p>
        <ul className="space-y-2 text-sm">{integ.map(([l, on]) => <li key={l} className="flex items-center gap-2">{on ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <CircleSlash className="h-4 w-4 text-slate-400" />}<span className="flex-1">{l}</span><b className={on ? "text-emerald-600" : "text-slate-400"}>{on ? "Connected" : "Not configured"}</b></li>)}</ul></Card>
    </div>
  );
}
