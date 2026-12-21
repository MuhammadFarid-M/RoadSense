import { ApiError, route } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/storage";
import { audit } from "@/lib/audit";

/** Upload a repair quotation/invoice (JPG/PNG/WebP/PDF). The amount is what the owner types — it is not verified. */
export const POST = route(async (req, { params }) => {
  const me = await requireUser("VEHICLE_OWNER");
  const { id } = await params;
  const d = await db.vehicleDamageReport.findFirst({ where: { id, ownerId: me.id } });
  if (!d) throw new ApiError(404, "Damage report not found.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Attach a file.");
  const kind = form.get("kind") === "INVOICE" ? "INVOICE" : "QUOTATION";
  const amountRaw = form.get("amount");
  const amount = amountRaw ? Number(amountRaw) : null;
  if (amount != null && (!isFinite(amount) || amount < 0 || amount > 10_000_000)) throw new ApiError(400, "Enter a valid amount.");
  const saved = await saveUpload(file, { allowPdf: true });
  const est = await db.repairEstimate.create({ data: { damageId: id, kind, fileUrl: saved.url, fileName: saved.name, amount } });
  await audit(me.id, "damage.estimate_upload", "VehicleDamageReport", id, { kind }, req);
  return { estimate: est };
}, { limit: 20 });

export const DELETE = route(async (req, { params }) => {
  const me = await requireUser("VEHICLE_OWNER");
  const { id } = await params;
  const estId = new URL(req.url).searchParams.get("estimateId") ?? "";
  const r = await db.repairEstimate.deleteMany({ where: { id: estId, damageId: id, damage: { ownerId: me.id } } });
  if (!r.count) throw new ApiError(404, "Not found.");
  return { ok: true };
});
