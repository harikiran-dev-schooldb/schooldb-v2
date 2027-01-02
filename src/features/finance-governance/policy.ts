export const FINANCIAL_CONCESSION = "FINANCIAL_CONCESSION";

export function requiresFinancialApproval(role: string, enabled: boolean, amount: number, threshold: number) {
  // Accountants never inherit financial approval power from FEES:MANAGE.
  return role === "ACCOUNTANT" || (enabled && amount >= threshold);
}

export function canDecideFinancialRequest(actorRole: string, actorUserId: string, makerUserId: string) {
  return actorRole === "SCHOOL_ADMIN" && actorUserId !== makerUserId;
}

export const FINANCIAL_REFUND = "FINANCIAL_REFUND";
export const FINANCIAL_REVERSAL = "FINANCIAL_REVERSAL";
export const FINANCIAL_KINDS = [FINANCIAL_CONCESSION, FINANCIAL_REFUND, FINANCIAL_REVERSAL, "FINANCIAL_EXPENSE", "FINANCIAL_EXPENSE_VOID", "FINANCIAL_PAYROLL", "FINANCIAL_EXPORT"] as const;
