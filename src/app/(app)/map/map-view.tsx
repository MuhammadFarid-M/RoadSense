"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Crosshair, Filter, Navigation, Route as RouteIcon, X } from "lucide-react";
import { MapView } from "@/components/map/DynamicMap";
import { Button, ErrorBox, Spinner, cx, useUi } from "@/components/ui";
import { ReportDetail } from "@/components/ReportDetail";
import type { PublicReport } from "@/components/ReportCard";
import { api, getPosition, useConfig } from "@/lib/client";
import { formatDistance } from "@/lib/geo";
import { SEVERITY_META } from "@/lib/severity";
import type { RoleName } from "@/lib/roles";

type Route = { index: number; distanceM: number; durationS: number; line: [number, number][]; knownPotholes: number; score: number };
type RouteRes = { routes: Route[]; recommended: number; hazards: { id: string; lat: number; lng: number }[]; disclaimer: string };
const SEVS = ["HIGH", "MEDIUM", "LOW"] as const;
const DISTANCES = [{ v: 0, l: "Any distance" }, { v: 1000, l: "1 km" }, { v: 3000, l: "3 km" }, { v: 5000, l: "5 km" }, { v: 10000, l: "10 km" }];

export function MapPageView({ role }: { role: RoleName }) {
  const cfg = useConfig();
  const { toast } = useUi();
  const [sev, setSev] = useState<string[]>([...SEVS]);
  const [dist, setDist] = useState(0);
  const [resolved, setResolved] = useState(false);
  const [user, setUser] = useState<{ lat: number; lng: number } | null>(null);
  const [fly, setFly] = useState<{ lat: number; lng: number; zoom?: number; nonce?: number } | null>(null);
  const [items, setItems] = useState<PublicReport[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [pts, setPts] = useState<{ from: { lat: number; lng: number } | null; to: { lat: number; lng: number } | null }>({ from: null, to: null });
  const [routeRes, setRouteRes] = useState<RouteRes | null>(null);
  const [routing, setRouting] = useState(false);
  const [pickStep, setPickStep] = useState<"from" | "to" | null>(null);
  const [locating, setLocating] = useState(false);
  const citizen = role === "CITIZEN" || role === "VEHICLE_OWNER";

  const query = useMemo(() => {
    const p = new URLSearchParams({ scope: "map", includeResolved: String(resolved) });
    if (dist && user) { p.set("lat", String(user.lat)); p.set("lng", String(user.lng)); p.set("radius", String(dist)); }
    return p.toString();
  }, [dist, user, resolved]);

  const load = useCallback(() => api<{ items: PublicReport[] }>(`/api/reports?${query}`).then((r) => { setItems(r.items); setError(""); }).catch((e) => setError(e.message)), [query]);
  useEffect(() => { load(); }, [load]);

  async function locate() {
    setLocating(true);
    try { const p = await getPosition(); setUser({ lat: p.lat, lng: p.lng }); setFly({ lat: p.lat, lng: p.lng, zoom: 16, nonce: Date.now() }); }
    catch (e) { toast("error", (e as Error).message); } finally { setLocating(false); }
  }
  async function planRoute() {
    if (!pts.from || !pts.to) return;
    setRouting(true); setRouteRes(null);
    try { setRouteRes(await api<RouteRes>("/api/route", { method: "POST", json: { from: pts.from, to: pts.to } })); }
    catch (e) { toast("error", (e as Error).message); } finally { setRouting(false); }
  }
  function onPick(lat: number, lng: number) {
    if (!pickStep) return;
    setPts((p) => ({ ...p, [pickStep]: { lat, lng } }));
    setPickStep(pickStep === "from" ? "to" : null); setRouteRes(null);
  }
  const best = routeRes?.routes.find((r) => r.index === routeRes.recommended);
  const mapReports = (items ?? []).filter((r) => sev.includes(r.severity));
  const lines = routeRes ? routeRes.routes.map((r) => ({ id: `r${r.index}`, line: r.line, color: r.index === routeRes.recommended ? "#059669" : "#64748B", weight: r.index === routeRes.recommended ? 7 : 5, dashed: r.index !== routeRes.recommended })) : [];
  const pickMarks = [pts.from && { id: "from", lat: pts.from.lat, lng: pts.from.lng }, pts.to && { id: "to", lat: pts.to.lat, lng: pts.to.lng }].filter(Boolean) as { id: string; lat: number; lng: number }[];

  if (!cfg) return <div className="h-[calc(100dvh-8rem)]"><Spinner /></div>;
  return (
    <div className="relative h-[calc(100dvh-8.5rem)] lg:h-screen">
      <MapView config={cfg.map} reports={mapReports} selectedId={selected} onSelect={(id) => { setSelected(id); setRouteOpen(false); }} user={user} fly={fly}
        onPick={pickStep ? onPick : undefined} routes={lines} fitLine={best?.line} hazardPoints={pickMarks} />

      <div className="pointer-events-none absolute inset-x-3 top-3 z-[1000] flex flex-wrap items-start gap-2 lg:right-auto lg:max-w-xl">
        <div className="pointer-events-auto flex w-full items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-soft backdrop-blur">
          <span className="pl-2 text-sm font-extrabold">Road map</span>
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand">{mapReports.length} potholes</span>
          <div className="flex-1" />
          <Button size="sm" variant={filtersOpen ? "primary" : "secondary"} onClick={() => setFiltersOpen((o) => !o)} icon={<Filter className="h-4 w-4" />}>Filters</Button>
          <Button size="sm" variant={routeOpen ? "primary" : "secondary"} onClick={() => { setRouteOpen((o) => !o); setSelected(null); }} icon={<RouteIcon className="h-4 w-4" />}>Route</Button>
        </div>
        {filtersOpen && (
          <div className="pointer-events-auto w-full rounded-2xl bg-white p-4 shadow-soft animate-fade-up">
            <div className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Severity</div>
            <div className="flex flex-wrap gap-2">
              {SEVS.map((s) => (
                <button key={s} aria-pressed={sev.includes(s)} onClick={() => setSev((c) => (c.includes(s) ? c.filter((x) => x !== s) : [...c, s]))}
                  className={cx("flex items-center gap-2 rounded-full border-2 px-3 py-1 text-sm font-semibold transition", sev.includes(s) ? "border-transparent text-white" : "border-slate-200 text-slate-500")} style={sev.includes(s) ? { background: SEVERITY_META[s].color } : undefined}>
                  <span className="h-2.5 w-2.5 rounded-full bg-white/80" style={!sev.includes(s) ? { background: SEVERITY_META[s].color } : undefined} />{SEVERITY_META[s].label}
                </button>
              ))}
            </div>
            <div className="mb-2 mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">Distance from me</div>
            <select className="input" value={dist} onChange={(e) => { const v = Number(e.target.value); setDist(v); if (v && !user) locate(); }} aria-label="Distance filter">
              {DISTANCES.map((d) => <option key={d.v} value={d.v}>{d.l}</option>)}
            </select>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={resolved} onChange={(e) => setResolved(e.target.checked)} className="h-4 w-4 accent-brand" />Include repaired potholes</label>
          </div>
        )}
        {routeOpen && (
          <div className="pointer-events-auto w-full space-y-3 rounded-2xl bg-white p-4 shadow-soft animate-fade-up">
            <div className="flex items-center justify-between"><div className="font-bold">Route with fewer known potholes</div><button onClick={() => { setRouteOpen(false); setPickStep(null); }} aria-label="Close route panel"><X className="h-4 w-4" /></button></div>
            {!cfg.integrations.routing ? (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Route planning isn&apos;t configured on this server. An administrator can enable it by setting <code>ROUTING_URL</code> to an OSRM-compatible service. Nothing is simulated.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant={pickStep === "from" ? "primary" : "secondary"} onClick={() => setPickStep("from")}>{pts.from ? "Start ✓" : "Pick start on map"}</Button>
                  <Button size="sm" variant="ghost" onClick={async () => { try { const p = await getPosition(); setPts((x) => ({ ...x, from: { lat: p.lat, lng: p.lng } })); setUser({ lat: p.lat, lng: p.lng }); } catch (e) { toast("error", (e as Error).message); } }}>Use my location</Button>
                  <Button size="sm" variant={pickStep === "to" ? "primary" : "secondary"} onClick={() => setPickStep("to")}>{pts.to ? "Destination ✓" : "Pick destination on map"}</Button>
                </div>
                {pickStep && <p className="text-xs font-semibold text-brand">Tap the map to set the {pickStep === "from" ? "start" : "destination"}.</p>}
                <Button className="w-full" disabled={!pts.from || !pts.to} loading={routing} onClick={planRoute} icon={<Navigation className="h-4 w-4" />}>Find route</Button>
                {routeRes && (
                  <div className="space-y-2 text-sm">
                    {routeRes.routes.map((r) => (
                      <div key={r.index} className={cx("rounded-xl border-2 p-2", r.index === routeRes.recommended ? "border-emerald-500 bg-emerald-50" : "border-slate-200")}>
                        <div className="font-bold">{r.index === routeRes.recommended ? "Suggested route" : `Alternative ${r.index + 1}`}</div>
                        <div className="text-slate-600">{formatDistance(r.distanceM)} · {Math.round(r.durationS / 60)} min · <b>{r.knownPotholes}</b> known reported pothole{r.knownPotholes === 1 ? "" : "s"} on path</div>
                      </div>
                    ))}
                    <p className="text-xs text-slate-500">{routeRes.disclaimer} This is not turn-by-turn navigation.</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="absolute bottom-6 right-3 z-[1000] flex flex-col gap-2 lg:bottom-6" style={{ marginBottom: "3.5rem" }}>
        <Button variant="secondary" onClick={locate} loading={locating} aria-label="Go to my location" className="h-11 w-11 !rounded-full !p-0 shadow-soft"><Crosshair className="h-5 w-5 text-brand" /></Button>
      </div>
      <div className="absolute bottom-6 left-3 z-[1000] rounded-xl bg-white/95 p-2 text-xs shadow-soft">
        {SEVS.map((s) => <div key={s} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: SEVERITY_META[s].color }} />{SEVERITY_META[s].label}</div>)}
      </div>
      {items === null && !error && <div className="absolute inset-0 z-[900] grid place-items-center bg-white/40"><Spinner label="Loading potholes…" /></div>}
      {error && <div className="absolute inset-x-3 top-20 z-[1100]"><ErrorBox message={error} retry={load} /></div>}
      {items && mapReports.length === 0 && !error && <div className="absolute inset-x-0 bottom-20 z-[900] mx-auto w-fit rounded-xl bg-white px-4 py-2 text-sm font-medium shadow-soft">No potholes match these filters.</div>}

      {selected && (
        <div className="absolute inset-x-0 bottom-0 z-[1200] max-h-[70%] overflow-y-auto rounded-t-3xl bg-white p-4 shadow-soft animate-fade-up lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[26rem] lg:rounded-none">
          <div className="mb-2 flex items-center justify-between"><h2 className="font-extrabold">Pothole details</h2>
            <button onClick={() => setSelected(null)} aria-label="Close details" className="rounded-lg p-1.5 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
          <ReportDetail key={selected} id={selected} canVote={citizen} onChanged={load} />
          {!citizen && <Link href={`/gov/complaints/${selected}`} className="mt-3 block"><Button variant="secondary" className="w-full">Open in complaint manager</Button></Link>}
        </div>
      )}
    </div>
  );
}
