export type FeeItemStructure = { feeCategoryId: string; frequency: string; amount: unknown; mandatory?: boolean };
export type FeeItemLinks = { installments: number; customInstallments: number; studentFees: number; studentFeeItems: number };
export function hasFeePlanFinancialLinks(items: { _count: FeeItemLinks }[]): boolean {
  return items.some(({ _count }) => Object.values(_count).some(count => count > 0));
}
export function sameFeePlanStructure(a: FeeItemStructure[], b: FeeItemStructure[]): boolean {
  const canonical = (items: FeeItemStructure[]) => items.map(item => JSON.stringify([
    item.feeCategoryId, item.frequency, Number(item.amount), item.mandatory ?? true,
  ])).sort();
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}
