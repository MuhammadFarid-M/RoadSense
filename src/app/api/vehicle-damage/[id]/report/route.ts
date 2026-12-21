import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { ApiError, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { damageDto, damageInclude } from "@/lib/damage-dto";
import { componentCost, inr } from "@/lib/damage";
import { DAMAGE_COMPONENTS } from "@/lib/workflow";
import { UPLOAD_DIR, MIME_BY_EXT } from "@/lib/storage";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function dataUri(url: string) {
  try {
    if (/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(url)) {
      const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
      const type = r.headers.get("content-type") ?? "";
      if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(type)) return null;
      return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
    }
    const key = url.split("/").pop() ?? "";
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(key)) return null;
    return `data:${MIME_BY_EXT[key.split(".")[1]]};base64,${(await readFile(path.join(UPLOAD_DIR, key))).toString("base64")}`;
  } catch { return null; }
}

/** Self-contained, printable damage report (HTML with embedded photos). Use the browser's "Save as PDF" to get a PDF. */
export const GET = route(async (_req, { params }) => {
  const me = await requireUser("VEHICLE_OWNER");
  const row = await db.vehicleDamageReport.findFirst({ where: { id: (await params).id, ownerId: me.id }, include: damageInclude });
  if (!row) throw new ApiError(404, "Damage report not found.");
  const d = damageDto(row);
  const imgs = (await Promise.all(d.images.map((i) => dataUri(i.url)))).filter(Boolean);
  const label = (c: string) => DAMAGE_COMPONENTS.find((x) => x.value === c)?.label ?? c;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Damage report ${esc(d.code)}</title><style>
body{font:14px/1.5 system-ui,sans-serif;color:#092C50;max-width:820px;margin:24px auto;padding:0 20px}h1{color:#0759A8;margin:0}h2{border-bottom:2px solid #E6F1FC;padding-bottom:4px;margin-top:28px;color:#0759A8}
table{width:100%;border-collapse:collapse}td,th{padding:6px 8px;border-bottom:1px solid #e5edf5;text-align:left}th{background:#E6F1FC}td.n,th.n{text-align:right}
.note{background:#FFF7E0;border:1px solid #F5D77A;padding:10px 12px;border-radius:8px;margin-top:16px}.photos{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.photos img{width:100%;border-radius:6px}
tfoot td{font-weight:700}@media print{.noprint{display:none}}</style></head><body>
<button class="noprint" onclick="print()">Print / Save as PDF</button>
<h1>RoadSense — Vehicle Damage Report</h1><div>Report ${esc(d.code)} · generated ${new Date().toLocaleString("en-IN")}</div>
<h2>Vehicle</h2><table><tr><th>Registration</th><td>${esc(d.vehicle.registration)}</td><th>Type</th><td>${esc(d.vehicle.type)}</td><th>Model</th><td>${esc(d.vehicle.model)}</td></tr></table>
<h2>Incident</h2><table><tr><th>Date</th><td>${new Date(d.incidentAt).toLocaleString("en-IN")}</td><th>Location</th><td>${esc(d.location.address ?? d.location.area ?? `${d.location.latitude.toFixed(5)}, ${d.location.longitude.toFixed(5)}`)}</td></tr>
<tr><th>Related pothole report</th><td colspan="3">${d.pothole ? `${esc(d.pothole.code)} (${esc(d.pothole.severity)} severity, ${esc(d.pothole.status)})` : "Not linked"}</td></tr></table>
<p><b>Damage:</b> ${esc(d.description)}</p>${d.howItHappened ? `<p><b>How the pothole caused it:</b> ${esc(d.howItHappened)}</p>` : ""}
<h2>Estimated cost breakdown</h2><table><thead><tr><th>Component</th><th>Action</th><th class="n">Repair (est.)</th><th class="n">Replacement (est.)</th><th class="n">Counted</th></tr></thead><tbody>
${d.components.map((c) => `<tr><td>${esc(c.component === "OTHER" ? c.otherLabel : label(c.component))}</td><td>${c.action === "REPLACE" ? "Replace" : "Repair"}</td><td class="n">${inr(c.repairCost)}</td><td class="n">${inr(c.replacementCost)}</td><td class="n">${inr(componentCost(c))}</td></tr>`).join("")}
<tr><td colspan="4">Labour charges (est.)</td><td class="n">${inr(d.labourCost)}</td></tr></tbody>
<tfoot><tr><td colspan="4">Total estimated financial loss</td><td class="n">${inr(d.totals.total)}</td></tr></tfoot></table>
${d.estimates.length ? `<p>Attached quotations/invoices: ${d.estimates.map((e) => `${esc(e.kind.toLowerCase())} “${esc(e.fileName)}”${e.amount != null ? ` (owner-entered amount ${inr(e.amount)})` : ""}`).join("; ")}</p>` : ""}
<div class="note"><b>Important:</b> All amounts are estimates entered by the vehicle owner. They are not verified repair quotations and do not guarantee compensation from any authority.</div>
<h2>Damage photographs</h2><div class="photos">${imgs.map((u) => `<img src="${u}" alt="Damage photo">`).join("") || "No photographs."}</div>
</body></html>`;
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "content-disposition": `attachment; filename="${d.code}-damage-report.html"` } });
});
