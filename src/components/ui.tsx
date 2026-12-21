"use client";
import clsx from "clsx";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Info, Loader2, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { ReportStatus, Severity } from "@prisma/client";
import { SEVERITY_META } from "@/lib/severity";
import { STATUS_LABELS } from "@/lib/workflow";

export const cx = clsx;

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" | "success"; size?: "sm" | "md" | "lg"; loading?: boolean; icon?: ReactNode };
export function Button({ variant = "primary", size = "md", loading, icon, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p} disabled={disabled || loading}
      className={cx("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55",
        size === "sm" && "px-3 py-1.5 text-xs", size === "md" && "px-4 py-2.5 text-sm", size === "lg" && "px-6 py-3.5 text-base",
        variant === "primary" && "bg-brand text-white shadow-sm hover:bg-brand-600",
        variant === "secondary" && "border border-slate-200 bg-white text-navy hover:bg-brand-50",
        variant === "danger" && "bg-sev-high text-white hover:bg-red-700", variant === "success" && "bg-emerald-600 text-white hover:bg-emerald-700",
        variant === "ghost" && "text-brand hover:bg-brand-50", className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}{children}
    </button>
  );
}

export const Card = ({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) => <div {...p} className={cx("card", className)}>{children}</div>;

export function Field({ label, error, hint, children, required }: { label: string; error?: string; hint?: string; children: ReactNode; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}{required && <span className="text-sev-high"> *</span>}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs font-medium text-sev-high">{error}</span>}
    </label>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin text-brand" />{label}</div>;
}
export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><div className="flex-1">{message}</div>
      {retry && <button onClick={retry} className="font-semibold underline">Retry</button>}
    </div>
  );
}
export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      {icon && <div className="mb-1 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand">{icon}</div>}
      <h3 className="text-base font-bold">{title}</h3>{text && <p className="max-w-sm text-sm text-slate-500">{text}</p>}{action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-extrabold">{title}</h1>{subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const m = SEVERITY_META[severity];
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold", m.bg, m.text, className)}><span className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.label}</span>;
}

const STATUS_STYLE: Record<ReportStatus, string> = {
  SUBMITTED: "bg-slate-100 text-slate-700", UNDER_REVIEW: "bg-indigo-100 text-indigo-700", VERIFIED: "bg-cyan-100 text-cyan-800",
  ASSIGNED: "bg-violet-100 text-violet-700", IN_PROGRESS: "bg-amber-100 text-amber-800", RESOLVED: "bg-emerald-100 text-emerald-700", REJECTED: "bg-rose-100 text-rose-700",
};
export const StatusBadge = ({ status }: { status: ReportStatus }) => <span className={cx("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold", STATUS_STYLE[status])}>{STATUS_LABELS[status]}</span>;

export function StatCard({ label, value, icon, tone = "brand", sub }: { label: string; value: ReactNode; icon?: ReactNode; tone?: "brand" | "red" | "amber" | "blue" | "green" | "slate"; sub?: string }) {
  const tones = { brand: "bg-brand-50 text-brand", red: "bg-red-50 text-sev-high", amber: "bg-amber-50 text-amber-600", blue: "bg-blue-50 text-sev-low", green: "bg-emerald-50 text-emerald-600", slate: "bg-slate-100 text-slate-600" };
  return (
    <Card className="flex items-center gap-3 p-4 animate-fade-up">
      {icon && <div className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-xl", tones[tone])}>{icon}</div>}
      <div className="min-w-0"><div className="text-2xl font-extrabold leading-tight">{value}</div><div className="text-xs font-medium leading-tight text-slate-500">{label}</div>{sub && <div className="text-[11px] text-slate-400">{sub}</div>}</div>
    </Card>
  );
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm">
      <span className="text-slate-500">Page {page} of {pages} · {total} total</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-end bg-navy/50 p-0 backdrop-blur-sm sm:place-items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className={cx("max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-soft animate-fade-up sm:rounded-3xl", wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Toasts + confirm dialog ---------- */
type Toast = { id: number; kind: "success" | "error" | "info"; text: string };
type Ctx = { toast: (kind: Toast["kind"], text: string) => void; confirm: (o: { title: string; text?: string; confirmLabel?: string; danger?: boolean }) => Promise<boolean> };
const UiCtx = createContext<Ctx | null>(null);
export const useUi = () => { const c = useContext(UiCtx); if (!c) throw new Error("UiProvider missing"); return c; };

export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<null | { title: string; text?: string; confirmLabel?: string; danger?: boolean }>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});
  const toast = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6500 : 4000);
  }, []);
  const confirm = useCallback((o: NonNullable<typeof dlg>) => new Promise<boolean>((res) => { resolver.current = res; setDlg(o); }), []);
  const close = (v: boolean) => { resolver.current(v); setDlg(null); };
  return (
    <UiCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[3000] flex flex-col items-center gap-2 px-3" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx("pointer-events-auto flex max-w-md items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-soft animate-fade-up",
            t.kind === "success" ? "bg-emerald-600" : t.kind === "error" ? "bg-sev-high" : "bg-navy")}>
            {t.kind === "success" ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : t.kind === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}{t.text}
          </div>
        ))}
      </div>
      <Modal open={!!dlg} onClose={() => close(false)} title={dlg?.title ?? ""}>
        {dlg?.text && <p className="mb-5 text-sm text-slate-600">{dlg.text}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
          <Button variant={dlg?.danger ? "danger" : "primary"} onClick={() => close(true)}>{dlg?.confirmLabel ?? "Confirm"}</Button></div>
      </Modal>
    </UiCtx.Provider>
  );
}
