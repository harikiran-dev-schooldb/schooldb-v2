export const DEFAULT_ADMISSION_TERM_COUNT = 3;
export type ClassPlanning = { termFee?: number; termCount?: number; annualFees?: number; seatCapacity?: number; enforceCapacity?: boolean };
export type AdmissionPlanning = Record<string, ClassPlanning>;
export function annualFee(termFee: number | undefined, termCount = DEFAULT_ADMISSION_TERM_COUNT) {
  return termFee === undefined ? undefined : termFee * termCount;
}
export function seatBalance(capacity: number | undefined, admitted: number) { return capacity === undefined ? null : capacity - admitted; }
export function readPlanning(value: unknown): AdmissionPlanning {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: AdmissionPlanning = {};
  for (const [id, raw] of Object.entries(value)) {
    if (!/^c[a-z0-9]{8,}$/i.test(id) && !/^[a-zA-Z0-9_-]{1,80}$/.test(id)) continue;
    if (["__proto__","constructor","prototype"].includes(id)) continue;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const row: ClassPlanning = {};
    for (const key of ["termFee","seatCapacity"] as const) {
      const n = (raw as Record<string, unknown>)[key];
      if (typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= (key === "seatCapacity" ? 100000 : 100000000)) row[key] = n;
    }
    const termCount = (raw as Record<string, unknown>).termCount;
    if (typeof termCount === "number" && Number.isSafeInteger(termCount) && termCount >= 1 && termCount <= 12) row.termCount = termCount;
    else if (row.termFee !== undefined) row.termCount = DEFAULT_ADMISSION_TERM_COUNT;
    const yearlyFee = annualFee(row.termFee, row.termCount);
    if (yearlyFee !== undefined) row.annualFees = yearlyFee;
    if ((raw as Record<string, unknown>).enforceCapacity === true && row.seatCapacity !== undefined) row.enforceCapacity = true;
    result[id] = row;
  }
  return result;
}
