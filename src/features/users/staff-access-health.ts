import { normalizeIndianMobile, normalizeLoginEmail } from "../auth/otp-identifiers.ts";

export type StaffAccessRecord = {
  role: string;
  isActive: boolean;
  phone: string;
  email: string;
  emailStatus: string;
};

function validEmail(value: string) {
  const email = normalizeLoginEmail(value);
  return Boolean(email && !email.endsWith("@schooldb.example.com"));
}

/** School-scoped, read-only contact readiness; never a live provider health check. */
export function summarizeStaffAccess(records: readonly StaffAccessRecord[]) {
  const totals = {
    active: 0,
    disabled: 0,
    mobilePresent: 0,
    emailRegistered: 0,
    emailConfirmed: 0,
    emailFirstUse: 0,
    missingMobile: 0,
    missingEmail: 0,
    missingBoth: 0,
  };
  const roles = new Map<string, { role: string; active: number; missingMobile: number; missingEmail: number; missingBoth: number }>();

  for (const record of records) {
    if (!record.isActive) {
      totals.disabled++;
      continue;
    }
    const mobile = Boolean(normalizeIndianMobile(record.phone));
    const email = validEmail(record.email) && record.emailStatus !== "NOT_REGISTERED";
    totals.active++;
    if (mobile) totals.mobilePresent++; else totals.missingMobile++;
    if (email) totals.emailRegistered++; else totals.missingEmail++;
    if (email && record.emailStatus === "VERIFIED") totals.emailConfirmed++;
    if (email && record.emailStatus === "PENDING") totals.emailFirstUse++;
    if (!mobile && !email) totals.missingBoth++;

    const row = roles.get(record.role) ?? {
      role: record.role, active: 0, missingMobile: 0, missingEmail: 0, missingBoth: 0,
    };
    row.active++;
    if (!mobile) row.missingMobile++;
    if (!email) row.missingEmail++;
    if (!mobile && !email) row.missingBoth++;
    roles.set(record.role, row);
  }

  return {
    ...totals,
    mobileCoverage: totals.active ? Math.round(totals.mobilePresent * 100 / totals.active) : null,
    emailCoverage: totals.active ? Math.round(totals.emailRegistered * 100 / totals.active) : null,
    roles: [...roles.values()].sort((a, b) => b.missingBoth - a.missingBoth || a.role.localeCompare(b.role)),
  };
}
