import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";
import { ApiError } from "./api";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
export const MAX_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 8) * 1024 * 1024;

const IMAGE_TYPES = {
  jpg: { mime: "image/jpeg", test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { mime: "image/png", test: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  webp: { mime: "image/webp", test: (b: Buffer) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
} as const;
const PDF = { mime: "application/pdf", test: (b: Buffer) => b.subarray(0, 5).toString() === "%PDF-" };

export const MIME_BY_EXT: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

async function checkFile(file: File, allowPdf: boolean) {
  if (file.size === 0) throw new ApiError(400, `"${file.name}" is empty.`);
  if (file.size > MAX_BYTES) throw new ApiError(413, `"${file.name}" is larger than ${MAX_BYTES / 1024 / 1024} MB.`);
  const buf = Buffer.from(await file.arrayBuffer());
  let ext: string | null = null;
  for (const [e, t] of Object.entries(IMAGE_TYPES)) if (t.test(buf)) ext = e;
  if (!ext && allowPdf && PDF.test(buf)) ext = "pdf";
  if (!ext) throw new ApiError(415, `"${file.name}" is not a supported file. Allowed: JPG, PNG, WebP${allowPdf ? ", PDF" : ""}.`);
  return { buf, ext };
}

/** Validates size and content (magic bytes; never trusts client MIME/extension) without storing. */
export async function validateImage(file: File) { await checkFile(file, false); }

/**
 * Validates, then stores the file. With BLOB_READ_WRITE_TOKEN set (e.g. on Vercel) it goes to Vercel Blob
 * (public, unguessable URL); otherwise to local disk (UPLOAD_DIR) and is served by /api/files/<key>.
 */
export async function saveUpload(file: File, opts: { allowPdf?: boolean } = {}): Promise<{ url: string; name: string }> {
  const { buf, ext } = await checkFile(file, !!opts.allowPdf);
  const key = `${randomUUID()}.${ext}`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`roadsense/${key}`, buf, { access: "public", contentType: MIME_BY_EXT[ext], addRandomSuffix: false });
    return { url: blob.url, name: file.name.slice(0, 120) };
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, key), buf);
  return { url: `/api/files/${key}`, name: file.name.slice(0, 120) };
}

export async function readUpload(key: string) {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(key)) throw new ApiError(404, "Not found");
  try {
    return { data: await readFile(path.join(UPLOAD_DIR, key)), mime: MIME_BY_EXT[key.split(".")[1]] };
  } catch {
    throw new ApiError(404, "Not found");
  }
}

export function filesFrom(form: FormData, field: string, max: number): File[] {
  const files = form.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > max) throw new ApiError(400, `You can upload at most ${max} files.`);
  return files;
}
