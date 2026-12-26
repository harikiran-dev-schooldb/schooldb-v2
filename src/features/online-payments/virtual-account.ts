export function normalizeAlnumUpper(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function buildVirtualAccountNumber(
  prefix: string,
  admissionNo: string,
): string {
  const cleanPrefix = normalizeAlnumUpper(prefix).slice(0, 12) || "SCHDB";
  const cleanAdm = normalizeAlnumUpper(admissionNo).slice(0, 20);
  return `${cleanPrefix}${cleanAdm}`;
}

export function buildVirtualUpiId(
  prefix: string,
  admissionNo: string,
  upiSuffix?: string | null,
): string | null {
  const suffix = (upiSuffix ?? "").trim().replace(/^@+/, "").toLowerCase();
  if (!suffix || !suffix.includes(".")) {
    // Allow bank handles like "icici", "yesbank", "okaxis" too
    if (!suffix || !/^[a-z0-9.-]{2,40}$/.test(suffix)) return null;
  }
  const cleanPrefix = normalizeAlnumUpper(prefix).toLowerCase().slice(0, 12) || "schdb";
  const cleanAdm = normalizeAlnumUpper(admissionNo).toLowerCase().slice(0, 20);
  return `${cleanPrefix}.${cleanAdm}@${suffix}`;
}

export type FifoInstallmentCandidate = {
  id: string;
  dueDate: Date;
  balanceAmount: number;
};

export function allocateVirtualCreditFifo(
  installments: FifoInstallmentCandidate[],
  creditAmount: number,
): {
  allocations: Array<{ installmentId: string; amount: number }>;
  unallocatedAmount: number;
} {
  let remaining = Math.round(creditAmount * 100) / 100;
  const sorted = [...installments].sort(
    (a, b) => a.dueDate.getTime() - b.dueDate.getTime(),
  );

  const allocations: Array<{ installmentId: string; amount: number }> = [];
  for (const inst of sorted) {
    if (remaining <= 0) break;
    if (inst.balanceAmount <= 0) continue;
    const take = Math.min(remaining, Math.round(inst.balanceAmount * 100) / 100);
    if (take > 0) {
      allocations.push({ installmentId: inst.id, amount: take });
      remaining = Math.round((remaining - take) * 100) / 100;
    }
  }

  return { allocations, unallocatedAmount: remaining };
}
