"use client";
import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cx } from "./ui";
import { shrinkImage } from "@/lib/client";

export type Picked = { file: File; preview: string };

/** Multi-image picker with previews + remove. Validates type/size client-side (server re-validates by magic bytes). */
export function ImageUploader({ files, onChange, max = 6, maxMb = 8, error, accept = "image/jpeg,image/png,image/webp", capture }: {
  files: Picked[]; onChange: (f: Picked[]) => void; max?: number; maxMb?: number; error?: string; accept?: string; capture?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const live = useRef(files); live.current = files;
  useEffect(() => () => live.current.forEach((f) => URL.revokeObjectURL(f.preview)), []);

  async function add(list: FileList | null) {
    if (!list) return;
    setMsg("");
    const next = [...files];
    for (const f of Array.from(list)) {
      if (!accept.split(",").includes(f.type)) { setMsg(`"${f.name}" is not a supported image (JPG, PNG or WebP).`); continue; }
      if (f.size > maxMb * 1024 * 1024) { setMsg(`"${f.name}" is larger than ${maxMb} MB.`); continue; }
      if (next.length >= max) { setMsg(`You can add up to ${max} photos.`); break; }
      const small = await shrinkImage(f);
      next.push({ file: small, preview: URL.createObjectURL(small) });
    }
    onChange(next);
    if (ref.current) ref.current.value = "";
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {files.map((f, i) => (
          <div key={f.preview} className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.preview} alt={`Selected photo ${i + 1}`} className="h-full w-full object-cover" />
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => { URL.revokeObjectURL(f.preview); onChange(files.filter((_, j) => j !== i)); }}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-navy/80 text-white hover:bg-sev-high"><X className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        {files.length < max && (
          <button type="button" onClick={() => ref.current?.click()}
            className={cx("flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-xs font-semibold text-brand transition hover:bg-brand-50", error ? "border-sev-high" : "border-brand-200")}>
            <ImagePlus className="h-6 w-6" />Add photo
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept={accept} multiple capture={capture ? "environment" : undefined} className="hidden" onChange={(e) => add(e.target.files)} />
      {(msg || error) && <p role="alert" className="mt-2 text-xs font-medium text-sev-high">{msg || error}</p>}
    </div>
  );
}
