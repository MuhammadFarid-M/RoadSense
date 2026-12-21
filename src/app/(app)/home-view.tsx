"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Camera, Car, CheckCircle2, ChevronRight, FileText, MapPin, PlusCircle, Siren, Crosshair } from "lucide-react";
import { Button, Card, EmptyState, Spinner, StatCard, useUi } from "@/components/ui";
import { ReportCard, placeOf, type PublicReport } from "@/components/ReportCard";
import { useAlerts } from "@/components/AlertsProvider";
import { api, getPosition } from "@/lib/client";
import { formatDistance } from "@/lib/geo";

type Stats = { total: number; high: number; medium: number; low: number; resolved: number; mine: number; nearby: { radiusM: number; total: number; high: number; medium: number; low: number } | null };

const ACTIONS = [
  { href: "/detect", title: "Detect Pothole", sub: "Scan a road photo", icon: Camera, color: "from-sky-500 to-brand" },
  { href: "/report", title: "Report Pothole", sub: "Alert the authorities", icon: PlusCircle, color: "from-brand to-navy" },
  { href: "/vehicle-damage", title: "Vehicle Damage", sub: "Log repair costs", icon: Car, color: "from-indigo-500 to-brand" },
  { href: "/my-reports", title: "My Reports", sub: "Track complaints", icon: FileText, color: "from-cyan-500 to-brand" },
];

export function HomeView({ name }: { name: string }) {
  const { toast } = useUi();
  const al = useAlerts();
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<PublicReport[] | null>(null);
  const [err, setErr] = useState("");
  const here = al.position ?? pos;

  useEffect(() => { api<{ items: PublicReport[] }>("/api/reports?scope=community&pageSize=5").then((r) => setRecent(r.items)).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { api<Stats>(`/api/stats${here ? `?lat=${here.lat}&lng=${here.lng}` : ""}`).then(setStats).catch((e) => setErr(e.message)); }, [here?.lat, here?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  async function locate() {
    try { const p = await getPosition(); setPos({ lat: p.lat, lng: p.lng }); } catch (e) { toast("error", (e as Error).message); }
  }
  const top = al.nearby.find((a) => a.severity === "HIGH") ?? al.nearby[0];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative -mx-4 -mt-4 overflow-hidden bg-navy px-5 pb-16 pt-6 text-white sm:-mx-6 sm:-mt-6 sm:px-8 lg:mx-0 lg:mt-0 lg:rounded-3xl lg:pb-20 lg:pt-10">
        <div className="absolute inset-0 bg-cover bg-center opacity-80" style={{ backgroundImage: "url(/hero-road.svg)" }} />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/90 via-navy/50 to-transparent" />
        <div className="relative max-w-2xl animate-fade-up">
          <p className="text-sm text-sky-200">Welcome back, <b>{name.split(" ")[0]}</b> 👋</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">Pothole Detection &amp; Road Damage Monitoring</h1>
          <p className="mt-3 text-sm text-sky-100 sm:text-base">Detect. Report. Track. Make roads safer.</p>
        </div>
      </section>

      {/* Action cards (overlap hero) */}
      <section className="relative z-10 -mt-14 grid grid-cols-2 gap-3 sm:gap-4 lg:-mt-16 lg:grid-cols-4" aria-label="Quick actions">
        {ACTIONS.map((a, i) => (
          <Link key={a.href} href={a.href} className="card group flex flex-col gap-3 p-4 transition hover:-translate-y-1 hover:shadow-soft animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${a.color} text-white shadow-sm`}><a.icon className="h-6 w-6" /></span>
            <div><div className="font-bold">{a.title}</div><div className="text-xs text-slate-500">{a.sub}</div></div>
            <ChevronRight className="ml-auto h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand" />
          </Link>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Real-time alert */}
          <section aria-label="Real-time alert">
            {!al.enabled ? (
              <Card className="flex flex-wrap items-center gap-4 p-5">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-red-50 text-sev-high"><Siren className="h-6 w-6" /></span>
                <div className="min-w-[14rem] flex-1"><div className="font-bold">Real-time pothole alerts are off</div><p className="text-sm text-slate-500">Turn them on to be warned about potholes near your live location. Your browser will ask for location permission.</p></div>
                <Button onClick={al.start} className="w-full sm:w-auto" icon={<Crosshair className="h-4 w-4" />}>Turn on alerts</Button>
              </Card>
            ) : top ? (
              <div className={`rounded-2xl p-5 text-white shadow-soft ${top.severity === "HIGH" ? "bg-gradient-to-r from-red-600 to-red-500 animate-pulseRing" : top.severity === "MEDIUM" ? "bg-gradient-to-r from-amber-500 to-amber-400" : "bg-gradient-to-r from-sev-low to-sky-500"}`}>
                <div className="flex items-start gap-3"><AlertTriangle className="mt-1 h-7 w-7 shrink-0" />
                  <div><div className="text-xl font-extrabold">Pothole Ahead!</div>
                    <p className="text-sm font-medium opacity-95">{top.severity === "HIGH" ? "High" : top.severity === "MEDIUM" ? "Medium" : "Low"} severity pothole {formatDistance(top.distanceM)} away.</p>
                    <p className="mt-1 flex items-center gap-1 text-sm"><MapPin className="h-4 w-4" />Location: {top.address}</p>
                    <Link href="/map" className="mt-2 inline-block text-sm font-bold underline">Show on map</Link></div></div>
              </div>
            ) : (
              <Card className="flex items-center gap-4 border-emerald-200 bg-emerald-50 p-5">
                <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                <div><div className="font-bold text-emerald-800">No known potholes within {al.radiusM} m</div><p className="text-sm text-emerald-700">{al.position ? "Live alerts are on. Only reported potholes are known — drive carefully." : "Waiting for your location…"}</p></div>
              </Card>
            )}
            {al.error && <p role="alert" className="mt-2 text-sm font-medium text-sev-high">{al.error}</p>}
          </section>

          {/* Stats */}
          <section aria-label="Statistics">
            <h2 className="mb-3 text-lg font-bold">Road damage statistics</h2>
            {stats ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Total reports" value={stats.total} icon={<FileText className="h-5 w-5" />} />
                <StatCard label="High severity" value={stats.high} tone="red" icon={<AlertTriangle className="h-5 w-5" />} sub="open" />
                <StatCard label="Medium severity" value={stats.medium} tone="amber" icon={<AlertTriangle className="h-5 w-5" />} sub="open" />
                <StatCard label="Low severity" value={stats.low} tone="blue" icon={<AlertTriangle className="h-5 w-5" />} sub="open" />
              </div>
            ) : err ? null : <Spinner />}
          </section>

          {/* Recent reports */}
          <section aria-label="Recent reports">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Recent pothole reports</h2><Link href="/community" className="text-sm font-semibold text-brand">See all</Link></div>
            {recent === null ? <Spinner /> : recent.length === 0 ? <Card><EmptyState title="No reports yet" text="Be the first to report a pothole in your area." action={<Link href="/report"><Button>Report a pothole</Button></Link>} /></Card> : (
              <div className="space-y-3">{recent.map((r) => <ReportCard key={r.id} r={r} href={`/community?focus=${r.id}`} />)}</div>
            )}
          </section>
        </div>

        {/* Nearby summary */}
        <aside className="space-y-6">
          <Card className="p-5" aria-label="Nearby road condition">
            <h2 className="text-lg font-bold">Nearby road condition</h2>
            {stats?.nearby ? (
              <div className="mt-3">
                <p className="text-sm text-slate-500">Open reports within {formatDistance(stats.nearby.radiusM)} of you</p>
                <div className="mt-2 text-4xl font-extrabold">{stats.nearby.total}</div>
                <div className="mt-3 space-y-2 text-sm">
                  {[["High", stats.nearby.high, "bg-sev-high"], ["Medium", stats.nearby.medium, "bg-sev-medium"], ["Low", stats.nearby.low, "bg-sev-low"]].map(([l, n, c]) => (
                    <div key={l as string} className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${c}`} /><span className="flex-1">{l} severity</span><b>{n as number}</b></div>
                  ))}
                </div>
                <Link href="/map"><Button variant="secondary" className="mt-4 w-full">Open map</Button></Link>
              </div>
            ) : (
              <div className="mt-3 text-sm text-slate-500"><p>Share your location to see a summary of road conditions around you.</p><Button className="mt-3 w-full" variant="secondary" onClick={locate} icon={<Crosshair className="h-4 w-4" />}>Use my location</Button></div>
            )}
          </Card>
          {stats && <Card className="p-5"><h2 className="text-lg font-bold">Your activity</h2><div className="mt-2 grid grid-cols-2 gap-3 text-center"><div className="rounded-xl bg-brand-50 p-3"><div className="text-2xl font-extrabold">{stats.mine}</div><div className="text-xs text-slate-500">Your reports</div></div><div className="rounded-xl bg-emerald-50 p-3"><div className="text-2xl font-extrabold text-emerald-700">{stats.resolved}</div><div className="text-xs text-slate-500">Roads repaired</div></div></div></Card>}
          {top && al.enabled && <p className="px-1 text-xs text-slate-400">Nearest: {placeOf({ location: { address: top.address, area: null, city: null, latitude: top.latitude, longitude: top.longitude } } as PublicReport)}</p>}
        </aside>
      </div>
    </div>
  );
}
