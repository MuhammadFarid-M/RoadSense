export type ComponentCost = { action: string; repairCost: number; replacementCost: number };

/** Component cost = repair cost if the owner chose "repair", else replacement cost. */
export const componentCost = (c: ComponentCost) => (c.action === "REPLACE" ? c.replacementCost : c.repairCost);

export function damageTotals(components: ComponentCost[], labourCost: number) {
  const parts = components.reduce((s, c) => s + componentCost(c), 0);
  return { parts, labour: labourCost, total: parts + labourCost };
}

export const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
