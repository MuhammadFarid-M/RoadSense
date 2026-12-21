"use client";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";
import { useState } from "react";
import { MapView } from "./map/DynamicMap";
import { Button, useUi } from "./ui";
import { api, getPosition, useConfig } from "@/lib/client";

export type PickedLocation = { latitude: number; longitude: number; address: string; area: string; city: string };

/** GPS / address search / tap-on-map location input. GPS is only requested when the user presses the button. */
export function LocationPicker({ value, onChange, error }: { value: PickedLocation | null; onChange: (v: PickedLocation) => void; error?: string }) {
  const cfg = useConfig();
  const { toast } = useUi();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<"gps" | "search" | null>(null);
  const [results, setResults] = useState<{ lat: number; lng: number; address: string; area: string | null; city: string | null }[]>([]);
  const [fly, setFly] = useState<{ lat: number; lng: number; zoom?: number; nonce?: number } | null>(null);

  async function reverse(lat: number, lng: number, keep?: Partial<PickedLocation>) {
    let address = keep?.address ?? "", area = keep?.area ?? "", city = keep?.city ?? "";
    if (cfg?.integrations.geocoding && !address) {
      try {
        const r = await api<{ results: { address: string; area: string | null; city: string | null }[] }>(`/api/geocode?lat=${lat}&lng=${lng}`);
        if (r.results[0]) ({ address, area, city } = { address: r.results[0].address, area: r.results[0].area ?? "", city: r.results[0].city ?? "" });
      } catch { /* optional */ }
    }
    onChange({ latitude: lat, longitude: lng, address: address || value?.address || "", area, city });
  }

  async function useGps() {
    setBusy("gps");
    try {
      const p = await getPosition();
      setFly({ lat: p.lat, lng: p.lng, zoom: 17, nonce: Date.now() });
      await reverse(p.lat, p.lng, { address: "" });
      toast("success", `Location detected (±${Math.round(p.accuracy)} m).`);
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  }
  async function search() {
    if (q.trim().length < 2) return;
    setBusy("search");
    try { setResults((await api<{ results: typeof results }>(`/api/geocode?q=${encodeURIComponent(q)}`)).results); if (!results.length) toast("info", "Searching…"); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  }

  if (!cfg) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={useGps} loading={busy === "gps"} icon={<Crosshair className="h-4 w-4" />}>Use my GPS</Button>
        <div className="relative flex-1">
          <input className="input pr-10" placeholder={cfg.integrations.geocoding ? "Search address or landmark" : "Address (type it, then tap the map)"} value={q} onChange={(e) => { setQ(e.target.value); if (!cfg.integrations.geocoding) onChange({ ...(value ?? { latitude: cfg.map.lat, longitude: cfg.map.lng, area: "", city: "" }), address: e.target.value }); }}
            onKeyDown={(e) => { if (e.key === "Enter" && cfg.integrations.geocoding) { e.preventDefault(); search(); } }} aria-label="Address" />
          {cfg.integrations.geocoding && <button type="button" onClick={search} aria-label="Search address" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-brand hover:bg-brand-50">{busy === "search" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}</button>}
        </div>
      </div>
      {results.length > 0 && (
        <ul className="max-h-44 divide-y overflow-auto rounded-xl border border-slate-200 bg-white text-sm shadow-sm">
          {results.map((r, i) => (
            <li key={i}><button type="button" className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-brand-50" onClick={() => { setResults([]); setQ(r.address); setFly({ lat: r.lat, lng: r.lng, zoom: 17, nonce: Date.now() }); onChange({ latitude: r.lat, longitude: r.lng, address: r.address, area: r.area ?? "", city: r.city ?? "" }); }}><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{r.address}</button></li>
          ))}
        </ul>
      )}
      <div className="h-64 overflow-hidden rounded-2xl border border-slate-200 sm:h-72">
        <MapView config={cfg.map} pick={value ? { lat: value.latitude, lng: value.longitude } : null} fly={fly} onPick={(lat, lng) => reverse(lat, lng, { address: "" })} />
      </div>
      <p className="text-xs text-slate-500">{value ? <><MapPin className="mr-1 inline h-3.5 w-3.5 text-brand" />{value.address || "Pinned location"} · {value.latitude.toFixed(5)}, {value.longitude.toFixed(5)}</> : "Tap the map to drop a pin, or use GPS."}{!cfg.integrations.geocoding && " Address search is not configured, so type the address yourself."}</p>
      {error && <p role="alert" className="text-xs font-medium text-sev-high">{error}</p>}
    </div>
  );
}
