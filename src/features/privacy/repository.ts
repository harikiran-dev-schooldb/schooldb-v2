import { prisma } from "@/lib/prisma";

const PRIVACY_AUDIT_ENTITY_TYPES = [
  "SCHOOL_PRIVACY_POLICY",
  "SCHOOL_VAULT",
  "VAULT_DEVICE",
  "VAULT_RECOVERY",
  "VAULT_KEY_ROTATION",
  "ENCRYPTED_STUDENT_CONTACT",
  "CONTACT_MIGRATION_COPY",
  "CONTACT_MIGRATION_REVIEW",
  "MODULE_CONTACT_COPY",
  "MODULE_CONTACT_REVIEW",
  "CONTACT_MIGRATION_PREFLIGHT",
  "CONTACT_BACKFILL",
  "ENCRYPTED_MODULE_CONTACT",
  "AUTHENTICATION_ATTEMPT",
];

export async function findPrivacySecurityAuditLogs(schoolId: string) {
  return prisma.auditLog.findMany({
    where: {
      schoolId,
      entityType: { in: PRIVACY_AUDIT_ENTITY_TYPES },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, actorName: true, summary: true, createdAt: true },
  });
}

export async function findParentRegistrationInvitationByTokenHash(tokenHash: string) {
  return prisma.parentRegistrationInvitation.findUnique({
    where: { tokenHash },
    select: {
      expiresAt: true,
      usedAt: true,
      revokedAt: true,
      school: { select: { name: true, privacyPolicy: true } },
    },
  });
}
