// Pure helpers shared by the audit page and export.
export const SENSITIVE_AUDIT_ACTIONS = ["DELETE", "DB_DELETE", "VOID", "DISABLE", "REFUND_REQUESTED", "EXPORT", "CORRECT", "UNLOCK", "APPROVED", "REJECTED", "CANCELLED", "AUTHORIZATION_DENIED", "REFUND_CONFIRMED", "REFUND_DISPATCH_UNCERTAIN", "FINANCIAL_EXPORT_REQUESTED"] as const;

export function auditDateBoundary(value?: string, end = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const check = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== value) return undefined;
  return new Date(value + (end ? "T23:59:59.999+05:30" : "T00:00:00.000+05:30"));
}

export function auditToday(now = new Date()) {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

// Only explicitly reviewed business fields are visible; never dump arbitrary metadata.
export function auditChange(entityType: string, metadata: unknown) {
  if (entityType !== "ADMISSION_YEAR" || !metadata || typeof metadata !== "object") return null;
  const record = metadata as Record<string, unknown>;
  if (typeof record.before !== "boolean" || typeof record.after !== "boolean") return null;
  return { before: record.before ? "Enabled" : "Disabled", after: record.after ? "Enabled" : "Disabled" };
}
