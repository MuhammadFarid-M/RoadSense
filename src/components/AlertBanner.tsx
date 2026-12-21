"use client";
import Link from "next/link";
import { AlertTriangle, X } from "lucide-react";
import { useAlerts } from "./AlertsProvider";

/** Floating alert shown on every page while a new nearby pothole is detected. */
export function AlertBanner() {
  const { active, dismiss } = useAlerts();
  if (!active) return null;
  const high = active.severity === "HIGH";
  return (
    <div role="alert" className={`fixed inset-x-3 top-3 z-[2500] mx-auto flex max-w-xl items-start gap-3 rounded-2xl p-4 text-white shadow-soft animate-fade-up ${high ? "bg-sev-high" : active.severity === "MEDIUM" ? "bg-amber-500" : "bg-sev-low"}`}>
      <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="font-extrabold">⚠ {active.severity === "HIGH" ? "High" : active.severity === "MEDIUM" ? "Medium" : "Low"} severity pothole ahead</div>
        <div className="text-sm opacity-95">{active.distanceM} metres · {active.address}</div>
        <Link href="/map" onClick={dismiss} className="mt-1 inline-block text-sm font-semibold underline">View on map</Link>
      </div>
      <button onClick={dismiss} aria-label="Dismiss alert" className="rounded-lg p-1 hover:bg-white/20"><X className="h-5 w-5" /></button>
    </div>
  );
}
