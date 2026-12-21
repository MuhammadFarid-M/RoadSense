"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, FlaskConical, ImagePlus, ScanSearch, SwitchCamera, Upload, X } from "lucide-react";
import { Button, Card, PageHeader, SeverityBadge, cx, useUi } from "@/components/ui";
import { LocationPicker, type PickedLocation } from "@/components/LocationPicker";
import { ReportForm, type DetectionPayload } from "@/components/ReportForm";
import type { Picked } from "@/components/ImageUploader";
import { api, shrinkImage, useConfig } from "@/lib/client";

type Det = { bbox: { x: number; y: number; w: number; h: number }; confidence: number; label: string; widthCm: number | null; lengthCm: number | null; depthCm: number | null; severity: "HIGH" | "MEDIUM" | "LOW" | null };
type Result =
  | { mode: "demo"; configured: false; message: string }
  | { mode: "live"; detected: boolean; count: number; severity: "HIGH" | "MEDIUM" | "LOW" | null; severityNote?: string; model: { name: string; version?: string }; image: { width: number; height: number }; detections: Det[] };

export function DetectView() {
  const cfg = useConfig();
  const { toast } = useUi();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [camOn, setCamOn] = useState(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [report, setReport] = useState(false);

  const stopCam = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCamOn(false); };
  useEffect(() => stopCam, []);
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.preview); }, [picked]);

  async function startCam(mode = facing) {
    stopCam();
    if (!navigator.mediaDevices?.getUserMedia) { toast("error", "Camera access isn't available here (it needs HTTPS or localhost). Upload a photo instead."); return; }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: mode, width: { ideal: 1920 } }, audio: false });
      setCamOn(true);
      requestAnimationFrame(() => { if (video.current) { video.current.srcObject = stream.current; video.current.play().catch(() => {}); } });
    } catch (e) {
      toast("error", (e as DOMException).name === "NotAllowedError" ? "Camera permission was denied. Allow it in your browser, or upload a photo." : "No camera could be opened. Upload a photo instead.");
    }
  }
  function capture() {
    const v = video.current; if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) choose(new File([b], `capture-${Date.now()}.jpg`, { type: "image/jpeg" })); stopCam(); }, "image/jpeg", 0.9);
  }
  async function choose(original: File) {
    const f = await shrinkImage(original);
    if (!["image/jpeg", "image/png", "image/webp"].includes(original.type) && !["image/jpeg", "image/png", "image/webp"].includes(f.type)) { toast("error", "Please choose a JPG, PNG or WebP image."); return; }
    if (f.size > (cfg?.maxUploadMb ?? 8) * 1024 * 1024) { toast("error", `Image is larger than ${cfg?.maxUploadMb ?? 8} MB.`); return; }
    setPicked({ file: f, preview: URL.createObjectURL(f) }); setResult(null); setReport(false);
  }
  async function analyse() {
    if (!picked) return;
    setBusy(true); setResult(null);
    try { const fd = new FormData(); fd.append("image", picked.file); setResult(await api<Result>("/api/detect", { method: "POST", form: fd })); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }

  const live = result?.mode === "live" ? result : null;
  const payload: DetectionPayload | undefined = live ? { modelName: live.model.name, modelVersion: live.model.version, imageWidth: live.image.width, imageHeight: live.image.height, count: live.count,
    maxConfidence: live.detections.length ? Math.max(...live.detections.map((d) => d.confidence)) : null, severity: live.severity, detections: live.detections } : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Detect pothole" subtitle="Capture or upload a road photo and run it through the detection model." />
      {cfg && !cfg.integrations.detection && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="status">
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" /><div><b>Demo mode — no AI model is connected.</b> Images are <u>not</u> analysed and no detections will be shown. You can still capture a photo and report the pothole manually. An administrator can connect a YOLO service via <code>DETECTION_API_URL</code>.</div>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-navy">
            {camOn ? <video ref={video} playsInline muted className="h-full w-full object-cover" />
              : picked ? (
                <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={picked.preview} alt="Selected road photo" className="h-full w-full object-contain" />
                  {live?.detections.map((d, i) => (
                    <div key={i} className="absolute border-[3px] border-red-500" style={{ left: `${d.bbox.x * 100}%`, top: `${d.bbox.y * 100}%`, width: `${d.bbox.w * 100}%`, height: `${d.bbox.h * 100}%` }}>
                      <span className="absolute -top-6 left-[-3px] rounded bg-red-500 px-1.5 py-0.5 text-[11px] font-bold text-white">{d.label} {(d.confidence * 100).toFixed(0)}%</span></div>
                  ))}</>
              ) : <div className="grid h-full place-items-center text-center text-sky-200"><div><ImagePlus className="mx-auto mb-2 h-10 w-10" /><p className="text-sm">Capture or upload a road photo</p></div></div>}
            {picked && !camOn && <button onClick={() => { setPicked(null); setResult(null); setReport(false); }} aria-label="Remove photo" className="absolute right-2 top-2 rounded-full bg-navy/80 p-1.5 text-white hover:bg-sev-high"><X className="h-4 w-4" /></button>}
          </div>
          <div className="flex flex-wrap gap-2">
            {camOn ? (<><Button onClick={capture} icon={<Camera className="h-4 w-4" />}>Capture photo</Button>
              <Button variant="secondary" onClick={() => { const m = facing === "environment" ? "user" : "environment"; setFacing(m); startCam(m); }} icon={<SwitchCamera className="h-4 w-4" />}>Flip</Button>
              <Button variant="ghost" onClick={stopCam}>Cancel</Button></>) : (<>
              <Button onClick={() => startCam()} icon={<Camera className="h-4 w-4" />}>Use camera</Button>
              <Button variant="secondary" onClick={() => fileInput.current?.click()} icon={<Upload className="h-4 w-4" />}>Upload image</Button></>)}
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { if (e.target.files?.[0]) choose(e.target.files[0]); e.target.value = ""; }} />
          </div>
          <Button size="lg" className="w-full" disabled={!picked} loading={busy} onClick={analyse} icon={<ScanSearch className="h-5 w-5" />}>{cfg && !cfg.integrations.detection ? "Check (demo mode)" : "Detect potholes"}</Button>
        </Card>

        <div className="space-y-5">
          <Card className="space-y-2 p-5"><h2 className="font-bold">Where is this?</h2><LocationPicker value={loc} onChange={setLoc} /></Card>
          <Card className="p-5" aria-live="polite">
            <h2 className="mb-3 font-bold">Detection result</h2>
            {!result && <p className="text-sm text-slate-500">Results will appear here after analysis.</p>}
            {result?.mode === "demo" && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{result.message}</p>}
            {live && (
              <div className="space-y-3">
                <div className={cx("rounded-xl p-3 font-bold", live.detected ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700")}>{live.detected ? `${live.count} pothole${live.count > 1 ? "s" : ""} detected` : "No pothole detected in this image"}</div>
                {live.detected && <div className="flex items-center gap-2 text-sm">Overall severity: {live.severity ? <SeverityBadge severity={live.severity} /> : <span className="font-semibold text-slate-500">not reported by model</span>}</div>}
                {live.severityNote && <p className="text-xs text-slate-500">{live.severityNote}</p>}
                <ul className="space-y-2">{live.detections.map((d, i) => (
                  <li key={i} className="rounded-xl border border-slate-200 p-3 text-sm"><div className="flex items-center justify-between"><b>#{i + 1} {d.label}</b><span className="font-bold text-brand">{(d.confidence * 100).toFixed(1)}% confidence</span></div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 text-xs text-slate-500">
                      {d.severity && <SeverityBadge severity={d.severity} />}
                      {d.widthCm != null && <span>Width ≈ {d.widthCm} cm</span>}{d.lengthCm != null && <span>Length ≈ {d.lengthCm} cm</span>}{d.depthCm != null && <span>Depth ≈ {d.depthCm} cm</span>}
                      {d.widthCm == null && d.depthCm == null && <span>Dimensions not provided by model</span>}</div></li>))}</ul>
                <p className="text-xs text-slate-500">Model: {live.model.name}{live.model.version ? ` v${live.model.version}` : ""} · {loc ? `Location ${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}` : "No location set yet"}</p>
              </div>
            )}
            {result && picked && !report && <Button className="mt-4 w-full" variant={live?.detected ? "primary" : "secondary"} onClick={() => setReport(true)}>Submit as a public report</Button>}
          </Card>
        </div>
      </div>
      {report && picked && <div className="mx-auto mt-6 max-w-2xl"><h2 className="mb-3 text-xl font-extrabold">Submit report</h2><ReportForm initialFiles={[picked]} initialSeverity={live?.severity ?? null} detection={payload} initialLocation={loc} /></div>}
    </div>
  );
}
