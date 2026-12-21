import { z } from "zod";
import { ApiError, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { saveUpload } from "@/lib/storage";
import { getSettings } from "@/lib/settings";
import { classifyDepth, SEVERITY_META } from "@/lib/severity";
import type { Severity } from "@prisma/client";

/**
 * Pothole detection gateway. Forwards the image to the configured inference service
 * (see docs/DETECTION_API.md) and normalises the answer. When DETECTION_API_URL is not set it
 * returns mode:"demo" and performs NO detection — it never fabricates results.
 */
const modelResponse = z.object({
  model: z.object({ name: z.string().default("unknown"), version: z.string().optional() }).default({ name: "unknown" }),
  image: z.object({ width: z.number().positive(), height: z.number().positive() }),
  detections: z.array(z.object({
    bbox: z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() }),
    confidence: z.number().min(0).max(1),
    label: z.string().optional(),
    width_cm: z.number().nonnegative().optional(),
    length_cm: z.number().nonnegative().optional(),
    depth_cm: z.number().nonnegative().optional(),
    severity: z.string().optional(),
  })),
});

export const POST = route(async (req) => {
  await requireUser();
  const url = process.env.DETECTION_API_URL;
  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File)) throw new ApiError(400, "Attach an image in the 'image' field.");
  if (!url) {
    return { mode: "demo", configured: false, message: "Detection is in demo mode: no AI model is configured, so this image was NOT analysed. You can still report the pothole manually." };
  }
  const saved = await saveUpload(file); // validates type + size before it ever leaves the server
  const settings = await getSettings();

  let raw: unknown;
  try {
    const fd = new FormData();
    fd.append("image", file, file.name);
    const r = await fetch(url, {
      method: "POST", body: fd, signal: AbortSignal.timeout(30_000),
      headers: process.env.DETECTION_API_KEY ? { authorization: `Bearer ${process.env.DETECTION_API_KEY}` } : undefined,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    raw = await r.json();
  } catch (e) {
    throw new ApiError(502, `The detection service did not respond correctly (${(e as Error).message}). You can still report manually.`);
  }
  const parsed = modelResponse.safeParse(raw);
  if (!parsed.success) throw new ApiError(502, "The detection service returned an unexpected response format (see docs/DETECTION_API.md).");
  const { model, image, detections } = parsed.data;

  const items = detections.map((d) => {
    let severity: Severity | null = null;
    if (d.depth_cm != null) severity = classifyDepth(d.depth_cm, settings.severity);
    else if (d.severity && d.severity.toUpperCase() in SEVERITY_META) severity = d.severity.toUpperCase() as Severity;
    return {
      bbox: { x: d.bbox.x / image.width, y: d.bbox.y / image.height, w: d.bbox.width / image.width, h: d.bbox.height / image.height },
      confidence: d.confidence, label: d.label ?? "pothole",
      widthCm: d.width_cm ?? null, lengthCm: d.length_cm ?? null, depthCm: d.depth_cm ?? null, severity,
    };
  });
  const ranked = items.map((i) => i.severity).filter(Boolean) as Severity[];
  const severity = ranked.sort((a, b) => SEVERITY_META[b].rank - SEVERITY_META[a].rank)[0] ?? null;
  return {
    mode: "live", configured: true, detected: items.length > 0, count: items.length, severity,
    severityNote: severity ? undefined : items.length ? "The model did not report depth/severity. Please choose a severity yourself." : undefined,
    model, image, detections: items, imageUrl: saved.url,
  };
}, { limit: 30, bucket: "detect" });
