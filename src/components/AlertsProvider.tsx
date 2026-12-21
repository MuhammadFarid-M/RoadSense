"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client";

export type NearbyAlert = { id: string; code: string | null; severity: "HIGH" | "MEDIUM" | "LOW"; address: string; latitude: number; longitude: number; distanceM: number; alreadyAlerted: boolean };
type State = {
  enabled: boolean; radiusM: number; sound: boolean; position: { lat: number; lng: number } | null; error: string | null; active: NearbyAlert | null; nearby: NearbyAlert[];
  start: () => Promise<void>; stop: () => void; setRadius: (m: number) => void; setSound: (b: boolean) => void; dismiss: () => void;
};
const Ctx = createContext<State | null>(null);
export const useAlerts = () => { const c = useContext(Ctx); if (!c) throw new Error("AlertsProvider missing"); return c; };

const LS = { on: "rs_alerts_on", radius: "rs_alert_radius", sound: "rs_alert_sound" };

function beep(severity: string) {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const n = severity === "HIGH" ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = severity === "HIGH" ? 880 : 620; o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.28; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.start(t); o.stop(t + 0.25);
    }
  } catch { /* audio not available */ }
}

/**
 * Proximity alerts. GPS is only requested when the user switches alerts on (explicit permission).
 * The server tells us which potholes are nearby and which this user was already alerted about
 * (6 h de-dupe); the session also remembers locally so the same pothole never re-triggers.
 */
export function AlertsProvider({ children, defaults }: { children: ReactNode; defaults: { radiusM: number; sound: boolean } }) {
  const [enabled, setEnabled] = useState(false);
  const [radiusM, setRadiusState] = useState(defaults.radiusM);
  const [sound, setSoundState] = useState(defaults.sound);
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<NearbyAlert | null>(null);
  const [nearby, setNearby] = useState<NearbyAlert[]>([]);
  const watch = useRef<number | null>(null);
  const last = useRef<{ lat: number; lng: number; t: number } | null>(null);
  const seen = useRef<Set<string>>(new Set());
  const opts = useRef({ radiusM, sound });
  opts.current = { radiusM, sound };

  const check = useCallback(async (lat: number, lng: number) => {
    try {
      const { alerts } = await api<{ alerts: NearbyAlert[] }>(`/api/alerts?lat=${lat}&lng=${lng}&radius=${opts.current.radiusM}`);
      setNearby(alerts);
      const fresh = alerts.find((a) => !a.alreadyAlerted && !seen.current.has(a.id)); // already sorted: high severity first, then nearest
      if (!fresh) return;
      seen.current.add(fresh.id);
      setActive(fresh);
      api("/api/alerts", { method: "POST", json: { reportId: fresh.id, distanceM: fresh.distanceM } }).catch(() => {});
      const title = `${fresh.severity === "HIGH" ? "High" : fresh.severity === "MEDIUM" ? "Medium" : "Low"} severity pothole ahead`;
      if (opts.current.sound) {
        beep(fresh.severity);
        if ("speechSynthesis" in window && fresh.severity === "HIGH") speechSynthesis.speak(new SpeechSynthesisUtterance(`${title}. ${fresh.distanceM} metres.`));
      }
      if ("Notification" in window && Notification.permission === "granted") {
        const reg = await navigator.serviceWorker?.getRegistration();
        const body = `${fresh.distanceM} m · ${fresh.address}`;
        if (reg) reg.showNotification(`⚠ ${title}`, { body, tag: fresh.id, data: { url: "/map" } }); else new Notification(`⚠ ${title}`, { body });
      }
    } catch { /* transient network error: try again on the next position update */ }
  }, []);

  const onPos = useCallback((p: GeolocationPosition) => {
    const lat = p.coords.latitude, lng = p.coords.longitude;
    setPosition({ lat, lng }); setError(null);
    const l = last.current, now = Date.now();
    const moved = l ? Math.hypot((lat - l.lat) * 111000, (lng - l.lng) * 111000 * Math.cos(lat * Math.PI / 180)) : Infinity;
    if (!l || moved > 40 || now - l.t > 30000) { last.current = { lat, lng, t: now }; check(lat, lng); }
  }, [check]);

  const stop = useCallback(() => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null; setEnabled(false); setActive(null); localStorage.setItem(LS.on, "0");
  }, []);

  const start = useCallback(async () => {
    if (!navigator.geolocation) { setError("Your browser does not support GPS location."); return; }
    setError(null);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission().catch(() => {});
    watch.current = navigator.geolocation.watchPosition(onPos,
      (e) => { setError(e.code === 1 ? "Location permission denied. Allow location access in your browser to receive alerts." : "Unable to read your location."); if (e.code === 1) stop(); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    setEnabled(true); localStorage.setItem(LS.on, "1");
  }, [onPos, stop]);

  useEffect(() => {
    const r = Number(localStorage.getItem(LS.radius)); if (r) setRadiusState(r);
    const s = localStorage.getItem(LS.sound); if (s) setSoundState(s === "1");
    // Re-arm silently only if the permission was already granted (never prompts on load).
    if (localStorage.getItem(LS.on) === "1" && navigator.permissions) {
      navigator.permissions.query({ name: "geolocation" }).then((st) => { if (st.state === "granted") start(); });
    }
    return () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setRadius = (m: number) => { setRadiusState(m); localStorage.setItem(LS.radius, String(m)); last.current = null; seen.current.clear(); api("/api/me", { method: "PATCH", json: { alertRadiusM: m } }).catch(() => {}); };
  const setSound = (b: boolean) => { setSoundState(b); localStorage.setItem(LS.sound, b ? "1" : "0"); api("/api/me", { method: "PATCH", json: { alertSound: b } }).catch(() => {}); };

  return <Ctx.Provider value={{ enabled, radiusM, sound, position, error, active, nearby, start, stop, setRadius, setSound, dismiss: () => setActive(null) }}>{children}</Ctx.Provider>;
}
