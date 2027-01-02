import { requireGranularAction, requireRoleStrict } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { EXPORT_POLICY } from "./export-core";
// When school policy requires independent review, direct file exports cannot
// bypass it. The existing queued report workflow owns the approval/worker path.
export async function requireSynchronousFinancialExport(schoolSlug?: string) {
  const actor = await requireRoleStrict(["SCHOOL_ADMIN", "SUPER_ADMIN"], schoolSlug);
  await requireGranularAction("FEES", "EXPORT", schoolSlug);
  const policy = await prisma.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: EXPORT_POLICY } } });
  if (policy?.enabled) throw new ApiError(403, "Independent financial export approval is required. Use the queued Reports export workflow.");
  return actor;
}
