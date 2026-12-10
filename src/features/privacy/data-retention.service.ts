import { z } from "zod";

import { requireTenant } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireSensitiveSession } from "@/lib/sensitive-session";
import { canOwnSchoolVault } from "./privacy-policy-core";

const defaults = {
  studentRecordDays: 3650,
  supportTicketDays: 1095,
  notificationDays: 365,
  operationalLogDays: 365,
  securityAuditDays: 2555,
  legalHoldEnabled: true,
  automaticDeletionEnabled: false,
} as const;

const policySchema = z.object({
  studentRecordDays: z.number().int().min(365).max(36500),
  supportTicketDays: z.number().int().min(90).max(36500),
  notificationDays: z.number().int().min(30).max(3650),
  operationalLogDays: z.number().int().min(30).max(3650),
  securityAuditDays: z.number().int().min(365).max(36500),
  legalHoldEnabled: z.boolean(),
}).strict();

function before(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60_000);
}

async function actor() {
  const member = await requireTenant();
  if (!canOwnSchoolVault(member)) throw new ApiError(403, "Only the designated Principal may manage retention policy.");
  return member;
}

export async function dataRetentionSnapshot() {
  const member = await actor();
  const stored = await prisma.schoolDataRetentionPolicy.findUnique({ where: { schoolId: member.schoolId } });
  const policy = stored ?? { schoolId: member.schoolId, ...defaults, updatedByUserId: null, createdAt: null, updatedAt: null };
  const [closedSupportTickets, deliveredNotifications, operationalAuditEvents, securityAuditEvents] = await Promise.all([
    prisma.supportTicket.count({ where: { schoolId: member.schoolId, status: "CLOSED", updatedAt: { lt: before(policy.supportTicketDays) } } }),
    prisma.pushDeliveryReport.count({ where: { schoolId: member.schoolId, createdAt: { lt: before(policy.notificationDays) } } }),
    prisma.auditLog.count({ where: { schoolId: member.schoolId, createdAt: { lt: before(policy.operationalLogDays) }, entityType: { notIn: ["SCHOOL_PRIVACY_POLICY", "SCHOOL_VAULT", "VAULT_DEVICE", "VAULT_RECOVERY", "VAULT_KEY_ROTATION", "EMERGENCY_STAFF_ACCESS"] } } }),
    prisma.auditLog.count({ where: { schoolId: member.schoolId, createdAt: { lt: before(policy.securityAuditDays) }, entityType: { in: ["SCHOOL_PRIVACY_POLICY", "SCHOOL_VAULT", "VAULT_DEVICE", "VAULT_RECOVERY", "VAULT_KEY_ROTATION", "EMERGENCY_STAFF_ACCESS"] } } }),
  ]);
  return {
    policy,
    candidates: { closedSupportTickets, deliveredNotifications, operationalAuditEvents, securityAuditEvents },
    enforcement: "REVIEW_ONLY" as const,
    notice: "Candidate counts are a dry run. SchoolDB does not automatically delete these records.",
  };
}

export async function updateDataRetentionPolicy(value: unknown) {
  const input = policySchema.parse(value);
  const member = await actor();
  await requireSensitiveSession(member);
  return prisma.$transaction(async (tx) => {
    const policy = await tx.schoolDataRetentionPolicy.upsert({
      where: { schoolId: member.schoolId },
      create: { schoolId: member.schoolId, ...input, automaticDeletionEnabled: false, updatedByUserId: member.userId },
      update: { ...input, automaticDeletionEnabled: false, updatedByUserId: member.userId },
    });
    await writeAuditLog(tx, {
      actor: member,
      module: "SYSTEM",
      action: "UPDATE",
      entityType: "DATA_RETENTION_POLICY",
      entityId: member.schoolId,
      summary: "Updated the school data-retention review policy.",
      metadata: { ...input, automaticDeletionEnabled: false },
    });
    return policy;
  });
}
