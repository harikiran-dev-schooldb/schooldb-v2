export const DEFAULT_ADMISSION_TERM_COUNT = 3;
export const MAX_ADMISSION_OTHER_FEES = 12;
export type AdmissionOtherFee = { label: string; amount: number };
export type ClassPlanning = {
  termFee?: number;
  termCount?: number;
  admissionFee?: number;
  otherFees?: AdmissionOtherFee[];
  annualFees?: number;
  seatCapacity?: number;
  enforceCapacity?: boolean;
};
export type AdmissionPlanning = Record<string, ClassPlanning>;

export function annualFee(termFee: number | undefined, termCount = DEFAULT_ADMISSION_TERM_COUNT) {
  return termFee === undefined ? undefined : termFee * termCount;
}

export function otherFeesTotal(otherFees: AdmissionOtherFee[] | undefined) {
  if (!otherFees?.length) return 0;
  return otherFees.reduce((sum, item) => sum + item.amount, 0);
}

export function firstYearTotal(plan: ClassPlanning | undefined) {
  if (!plan) return undefined;
  const tuition = annualFee(plan.termFee, plan.termCount);
  const admission = plan.admissionFee;
  const extras = plan.otherFees?.length ? otherFeesTotal(plan.otherFees) : undefined;
  if (tuition === undefined && admission === undefined && extras === undefined) return undefined;
  return (tuition ?? 0) + (admission ?? 0) + (extras ?? 0);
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
    for (const key of ["termFee","admissionFee","seatCapacity"] as const) {
      const n = (raw as Record<string, unknown>)[key];
      if (typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= (key === "seatCapacity" ? 100000 : 100000000)) row[key] = n;
    }
    const rawOthers = (raw as Record<string, unknown>).otherFees;
    if (Array.isArray(rawOthers)) {
      const parsedOthers: AdmissionOtherFee[] = [];
      for (const entry of rawOthers) {
        if (parsedOthers.length >= MAX_ADMISSION_OTHER_FEES) break;
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
        const label = typeof (entry as Record<string, unknown>).label === "string"
          ? ((entry as Record<string, unknown>).label as string).trim().slice(0, 60)
          : "";
        const amount = (entry as Record<string, unknown>).amount;
        if (!label) continue;
        if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0 || amount > 100000000) continue;
        parsedOthers.push({ label, amount });
      }
      if (parsedOthers.length > 0) row.otherFees = parsedOthers;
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
