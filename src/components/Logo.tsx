export function Logo({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${light ? "text-white" : "text-navy"} ${className}`}>
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden><rect width="64" height="64" rx="14" fill={light ? "#fff" : "#0759A8"} /><path d="M32 12 18 52h6l8-24 8 24h6z" fill={light ? "#0759A8" : "#fff"} /><ellipse cx="32" cy="48" rx="11" ry="4" fill="#092C50" /></svg>
      <span className="text-xl">Road<span className={light ? "text-sky-200" : "text-brand"}>Sense</span></span>
    </span>
  );
}
