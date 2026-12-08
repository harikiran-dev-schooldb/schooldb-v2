"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { complianceAutomationSummary } from "./automation-service";

async function authorized(slug: string) {
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], slug);
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) ||
    !hasModuleAccess(actor, "REPORTS", "MANAGE") ||
    !isRouteAllowed(actor.school, "compliance") || !isMemberRouteAllowed(actor, "compliance") ||
    !isRouteAllowed(actor.school, "notification-inbox")) throw new Error("Compliance management access required.");
  return actor;
}

export async function loadComplianceAutomation(slug: string) {
  const actor = await authorized(slug);
  const [setting, report] = await Promise.all([
    prisma.schoolComplianceAutomationSetting.findUnique({ where: { schoolId: actor.schoolId }, select: { enabled: true, lastAttemptAt: true, lastSuccessAt: true } }),
    complianceAutomationSummary(actor.schoolId),
  ]);
  return { enabled: setting?.enabled ?? false, lastAttemptAt: setting?.lastAttemptAt?.toISOString() ?? null, lastSuccessAt: setting?.lastSuccessAt?.toISOString() ?? null, report };
}

export async function setComplianceAutomation(slug: string, enabled: boolean) {
  const actor = await authorized(slug);
  if (typeof enabled !== "boolean") throw new Error("Invalid reminder setting.");
  await prisma.$transaction(async tx => {
    await tx.schoolComplianceAutomationSetting.upsert({
      where: { schoolId: actor.schoolId }, create: { schoolId: actor.schoolId, enabled }, update: { enabled },
    });
    await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "COMPLIANCE_AUTOMATION", entityId: actor.schoolId,
      summary: enabled ? "Enabled administrator-only compliance digests." : "Disabled future compliance digests.", metadata: { enabled } });
  });
  revalidatePath(`/${slug}/compliance`);
  return { enabled };
}
