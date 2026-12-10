import { PrivacySecurityCenter } from "@/features/privacy/PrivacySecurityCenter";
import {
  accountMigrationReadiness,
  canManageSchoolPrivacy,
  canOwnSchoolVault,
  getSchoolPrivacyPolicy,
} from "@/features/privacy/privacy-policy";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { vaultSnapshot } from "@/features/privacy/vault.service";
import { moduleContactPreviewEnabled } from "@/features/privacy/module-contact-core";
import { contactMigrationPreviewEnabled } from "@/features/privacy/contact-migration-core";
import { establishSensitiveSession, requireSensitiveSession } from "@/lib/sensitive-session";
import { privacyRolloutSnapshot } from "@/features/privacy/privacy-rollout.service";

export default async function PrivacySecurityPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  if (!canManageSchoolPrivacy(actor)) {
    throw new ApiError(403, "Only the Principal can manage school privacy settings.");
  }
  await establishSensitiveSession(actor);
  const [policy, readiness, recentAuthentication, audit, vault, rollout] = await Promise.all([
    getSchoolPrivacyPolicy(actor.schoolId),
    accountMigrationReadiness(actor.schoolId),
    requireSensitiveSession(actor).catch(() => null),
    prisma.auditLog.findMany({
      where: { schoolId: actor.schoolId, entityType: { in: ["SCHOOL_PRIVACY_POLICY", "SCHOOL_VAULT", "VAULT_DEVICE", "VAULT_RECOVERY", "VAULT_KEY_ROTATION", "ENCRYPTED_STUDENT_CONTACT", "CONTACT_MIGRATION_COPY", "CONTACT_MIGRATION_REVIEW", "MODULE_CONTACT_COPY", "MODULE_CONTACT_REVIEW", "CONTACT_MIGRATION_PREFLIGHT", "AUTHENTICATION_ATTEMPT"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, actorName: true, summary: true, createdAt: true },
    }),
    vaultSnapshot(actor.schoolId, actor.userId),
    privacyRolloutSnapshot(actor),
  ]);
  return <PrivacySecurityCenter
    schoolSlug={schoolSlug}
    initialPolicy={policy}
    readiness={readiness}
    recentlyAuthenticated={Boolean(recentAuthentication)}
    audit={audit.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() }))}
    initialVault={vault}
    initialRollout={{ ...rollout, rollout: { ...rollout.rollout, updatedAt: rollout.rollout.updatedAt.toISOString() }, events: rollout.events.map(event => ({ ...event, createdAt: event.createdAt.toISOString() })) }}
    canRecordReview={canOwnSchoolVault(actor)}
    modulePreviewEnabled={canOwnSchoolVault(actor) && moduleContactPreviewEnabled(process.env)}
    migrationPreviewEnabled={canOwnSchoolVault(actor) && contactMigrationPreviewEnabled(process.env)}
  />;
}
