"use client";
import { DAMAGE_COMPONENTS } from "@/lib/workflow";
import { componentCost, damageTotals, inr } from "@/lib/damage";
import { cx } from "./ui";

export type CostRow = { component: string; otherLabel: string; action: "REPAIR" | "REPLACE"; repairCost: number; replacementCost: number };

const num = (v: string) => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? Math.min(n, 10_000_000) : 0; };

/** Component picker + per-component cost inputs. Totals are computed live and always labelled as estimates. */
export function CostEstimator({ rows, onRows, labour, onLabour, errors }: { rows: CostRow[]; onRows: (r: CostRow[]) => void; labour: number; onLabour: (n: number) => void; errors?: string }) {
  const has = (c: string) => rows.some((r) => r.component === c);
  const toggle = (c: string) => onRows(has(c) ? rows.filter((r) => r.component !== c) : [...rows, { component: c, otherLabel: "", action: "REPAIR", repairCost: 0, replacementCost: 0 }]);
  const upd = (c: string, patch: Partial<CostRow>) => onRows(rows.map((r) => (r.component === c ? { ...r, ...patch } : r)));
  const t = damageTotals(rows, labour);
  const label = (v: string) => DAMAGE_COMPONENTS.find((d) => d.value === v)!.label;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Damaged components">
        {DAMAGE_COMPONENTS.map((c) => (
          <button type="button" key={c.value} aria-pressed={has(c.value)} onClick={() => toggle(c.value)}
            className={cx("rounded-full border-2 px-3.5 py-1.5 text-sm font-semibold transition", has(c.value) ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-600 hover:border-brand-200")}>{c.label}</button>
        ))}
      </div>
      {errors && <p role="alert" className="text-xs font-medium text-sev-high">{errors}</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="bg-brand-50"><tr><th className="th">Component</th><th className="th">Action</th><th className="th">Repair cost (est.)</th><th className="th">Replacement cost (est.)</th><th className="th text-right">Counted</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.component}>
                  <td className="td font-semibold">{label(r.component)}{r.component === "OTHER" && <input className="input mt-1 !py-1.5" placeholder="Which component?" value={r.otherLabel} maxLength={60} onChange={(e) => upd("OTHER", { otherLabel: e.target.value })} aria-label="Other component name" />}</td>
                  <td className="td"><select className="input !py-1.5" value={r.action} onChange={(e) => upd(r.component, { action: e.target.value as CostRow["action"] })} aria-label={`${label(r.component)} action`}><option value="REPAIR">Repair</option><option value="REPLACE">Replace</option></select></td>
                  <td className="td"><input className="input !py-1.5" type="number" min={0} step={50} inputMode="decimal" value={r.repairCost || ""} placeholder="₹ 0" onChange={(e) => upd(r.component, { repairCost: num(e.target.value) })} aria-label={`${label(r.component)} repair cost`} /></td>
                  <td className="td"><input className="input !py-1.5" type="number" min={0} step={50} inputMode="decimal" value={r.replacementCost || ""} placeholder="₹ 0" onChange={(e) => upd(r.component, { replacementCost: num(e.target.value) })} aria-label={`${label(r.component)} replacement cost`} /></td>
                  <td className="td text-right font-bold">{inr(componentCost(r))}</td>
                </tr>
              ))}
              <tr><td className="td font-semibold" colSpan={4}>Labour charges (est.)</td><td className="td"><input className="input !py-1.5 text-right" type="number" min={0} step={50} inputMode="decimal" value={labour || ""} placeholder="₹ 0" onChange={(e) => onLabour(num(e.target.value))} aria-label="Labour charges" /></td></tr>
            </tbody>
            <tfoot className="bg-navy text-white"><tr><td className="td font-bold" colSpan={4}>Total estimated cost</td><td className="td text-right text-base font-extrabold">{inr(t.total)}</td></tr></tfoot>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">These figures are <b>your own estimates</b>, not verified repair quotations, and do not guarantee compensation. You can attach real quotations or invoices after saving.</p>
    </div>
  );
}
