// Date-only and money validation shared by the atomic fee-plan creation path.
export type CustomScheduleRow = {
  name: string; amount: number; dueDate: string; sequence: number;
  periodStart?: string; periodEnd?: string;
};

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isPositiveMoney(value: number): boolean {
  return Number.isFinite(value) && value > 0 && value <= 9999999999.99 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.0001;
}

export function customScheduleError(rows: CustomScheduleRow[], total: number, year?: {startDate: Date; endDate: Date}): string | null {
  if (!rows.length) return "Add at least one custom installment.";
  const sequences = new Set<number>();
  let cents = 0;
  for (const row of rows) {
    if (!row.name.trim() || !isPositiveMoney(row.amount)) return "Enter an installment name and a positive amount with at most two decimal places.";
    if (!Number.isInteger(row.sequence) || row.sequence < 1 || sequences.has(row.sequence)) return "Installment sequences must be positive and unique.";
    sequences.add(row.sequence);
    if (!isCalendarDate(row.dueDate)) return "Enter a valid due date.";
    if (Boolean(row.periodStart) !== Boolean(row.periodEnd)) return "Enter both period dates or neither.";
    if (row.periodStart && row.periodEnd && (!isCalendarDate(row.periodStart) || !isCalendarDate(row.periodEnd) || row.periodStart > row.periodEnd)) return "Enter a valid installment period.";
    if (year) {
      const start = year.startDate.toISOString().slice(0, 10);
      const end = year.endDate.toISOString().slice(0, 10);
      if ([row.dueDate, row.periodStart, row.periodEnd].some(date => date && (date < start || date > end))) return "Installment dates must be within the academic year.";
    }
    cents += Math.round(row.amount * 100);
  }
  if (!isPositiveMoney(total) || cents !== Math.round(total * 100)) return "Custom installment amounts must equal the fee item amount.";
  return null;
}
