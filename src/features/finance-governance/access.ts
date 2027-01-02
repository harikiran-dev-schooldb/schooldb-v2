import type { Prisma } from "../../generated/prisma/client.ts";
import { ApiError } from "../../lib/errors.ts";
import { resolveEffectivePermissions } from "../../lib/authorization/engine.ts";
import { isRouteAllowed } from "../../lib/route-access.ts";
export type FinanceActor = { schoolId: string; userId: string };

export async function liveActor(tx: Prisma.TransactionClient, actor: FinanceActor, route?: string, module: "FEES" | "STAFF" | "ANY" = "FEES") {
  const member = await tx.membership.findFirst({
    where: { schoolId: actor.schoolId, userId: actor.userId, isActive: true },
    include: { school: true, user: true, permissionTemplate: true },
  });
  const effective = member ? resolveEffectivePermissions(member) : null;
  const permitted = (key: "FEES" | "STAFF") => effective?.modulePermissions.includes(`${key}:MANAGE`) && effective.actionPermissions.includes(`${key}:UPDATE`);
  const enabledRoute = member && (route ? isRouteAllowed(member.school, route) : (module === "STAFF" ? ["staff-operations"] : module === "ANY" ? ["fees/collection", "fees/payments", "expenses", "staff-operations"] : ["fees/collection", "fees/payments", "expenses"]).some(href => isRouteAllowed(member.school, href)));
  if (!member || !["SCHOOL_ADMIN", "ACCOUNTANT", "SUPER_ADMIN"].includes(member.role) || !enabledRoute || !(module === "ANY" ? permitted("FEES") || permitted("STAFF") : permitted(module))) throw new ApiError(403, "Financial management access required.");
  return member;
}

export async function audit(tx: Prisma.TransactionClient, actor: FinanceActor, role: string, action: string, entityId: string, metadata?: Prisma.InputJsonValue) {
  await tx.auditLog.create({ data: {
    schoolId: actor.schoolId, actorUserId: actor.userId, actorName: "School finance staff",
    actorRole: role, module: "FEES", action, entityType: action.endsWith("POLICY_UPDATED") ? "FINANCIAL_POLICY" : action === "EXPENSE_POLICY_POSTED" ? "EXPENSE" : action === "CONCESSION_APPLIED" ? "FEE_INSTALLMENT" : "FINANCIAL_APPROVAL", entityId,
    metadata,
    summary: `Financial governance: ${action.toLowerCase()}.`,
  } });
}

