import { ApiError } from "./errors";
import { auditDeniedActor, markAuditDenialRecorded } from "./audit-context";
import { sanitizeAuditMetadata, sanitizeAuditText } from "./audit-sanitization";
import { auditCorrelationId } from "./audit-context";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";

export const AUDIT_MODULES = [
  "STUDENTS",
  "STUDENT_RECORDS",
  "ADMISSIONS",
  "STAFF",
  "ATTENDANCE",
  "FEES",
  "ACADEMICS",
  "HOMEWORK",
  "LMS",
  "COMMUNICATION",
  "SYSTEM",
  "OPERATIONS",
  "GOVERNANCE",
  "SUPPORT",
] as const;

export const AUDIT_ACTIONS = [
  "CREATE",
  "UPDATE",
  "PUBLISH",
  "ARCHIVE",
  "DELETE",
  "ENABLE",
  "DISABLE",
  "COLLECT",
  "VOID",
  "REFUND_REQUESTED",
  "LOCK",
  "UNLOCK",
  "CORRECT",
  "IMPORT",
  "EXPORT",
  "SEND",
  "SESSION_OBSERVED",
  "SIGN_OUT_REQUESTED",
  "OTP_VERIFICATION_FAILED",
  "DB_INSERT",
  "DB_UPDATE",
  "DB_DELETE",
  "AUTHORIZATION_DENIED",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
  "REFUND_CONFIRMED",
  "REFUND_DISPATCH_UNCERTAIN",
] as const;

export type AuditModule = (typeof AUDIT_MODULES)[number];
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditActor = {
  schoolId: string;
  userId: string;
  role: string;
  designation?: string | null;
  user: {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  };
};

type AuditInput = {
  actor: AuditActor;
  module: AuditModule;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue;
  approvalRef?: string;
  outcome?: "SUCCESS" | "DENIED" | "UNCERTAIN";
};

function actorDisplayName(actor: AuditActor) {
  const name = [actor.user.firstName, actor.user.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || actor.designation || actor.user.email || "SchoolDB user";
}

export function writeAuditLog(db: Pick<Prisma.TransactionClient, "auditLog">, input: AuditInput) {
  return db.auditLog.create({
    data: {
      schoolId: input.actor.schoolId,
      actorUserId: input.actor.userId,
      actorName: actorDisplayName(input.actor),
      actorRole: input.actor.role,
      actorDesignation: input.actor.designation,
      approvalRef: input.approvalRef,
      outcome: input.outcome ?? "SUCCESS",
      correlationId: auditCorrelationId(),
      module: input.module,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId || null,
      summary: sanitizeAuditText(input.summary),
      ...(input.metadata === undefined ? {} : { metadata: sanitizeAuditMetadata(input.metadata) as Prisma.InputJsonValue }),
    },
    select: { id: true },
  });
}

/**
 * Audit logging must never turn a completed business operation into a failed
 * response. Database failures are reported to server logs for monitoring.
 */
export async function recordAuditLog(input: AuditInput) {
  try {
    await writeAuditLog(prisma, input);
  } catch {
    console.error("AUDIT LOG WRITE FAILED", {
      schoolId: input.actor.schoolId,
      module: input.module,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
    });
  }
}

export async function recordKnownAuthorizationDenial(error: unknown) {
  const actor = error instanceof ApiError && error.status === 403 ? auditDeniedActor() : undefined;
  if (!actor) return;
  await recordAuditLog({ actor, module: "SYSTEM", action: "AUTHORIZATION_DENIED", entityType: "AUTHORIZATION", summary: "Authenticated server operation denied.", outcome: "DENIED" });
  markAuditDenialRecorded();
}
