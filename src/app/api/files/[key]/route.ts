import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { readUpload } from "@/lib/storage";

// Uploaded images are public-by-URL (unguessable UUID names), like most community-report platforms.
export const GET = route(async (_req, { params }) => {
  const { key } = await params;
  const f = await readUpload(key);
  return new NextResponse(new Uint8Array(f.data), {
    headers: { "content-type": f.mime, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" },
  });
}, { limit: 1000 });
