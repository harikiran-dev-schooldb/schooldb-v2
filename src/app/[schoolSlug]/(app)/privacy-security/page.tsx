import { PrivacySecurityCenter } from "@/features/privacy/PrivacySecurityCenter";
import {
  accountMigrationReadiness,
  canManageSchoolPrivacy,
  canOwnSchoolVault,
  getSchoolPrivacyPolicy,
} from "@/features/privacy/privacy-policy";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { listPrivacySecurityAuditLogs } from "@/features/privacy/service";
import { vaultSnapshot } from "@/features/privacy/vault.service";
import { moduleContactPreviewEnabled } from "@/features/privacy/module-contact-core";
import { contactMigrationPreviewEnabled } from "@/features/privacy/contact-migration-core";
import { contactAccessWorkspaceEnabled } from "@/features/contact-access/preview";
import { prisma } from "@/lib/prisma";
import { establishSensitiveSession, requireSensitiveSession } from "@/lib/sensitive-session";
import { privacyRolloutSnapshot } from "@/features/privacy/privacy-rollout.service";

export default async function PrivacySecurityPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  if (!canManageSchoolPrivacy(actor)) {
    throw new ApiError(403, "Only the Principal can manage school privacy settings.");
  }
  await establishSensitiveSession(actor);
  const now = new Date();
  const [policy, readiness, recentAuthentication, audit, vault, rollout, accessCount, revealCount, changeCount] = await Promise.all([
    getSchoolPrivacyPolicy(actor.schoolId),
    accountMigrationReadiness(actor.schoolId),
    requireSensitiveSession(actor).catch(() => null),
    listPrivacySecurityAuditLogs(actor.schoolId),
    vaultSnapshot(actor.schoolId, actor.userId),
    privacyRolloutSnapshot(actor),
    prisma.contactAccessRequest.count({ where: { schoolId: actor.schoolId, status: "PENDING" } }).catch(() => 0),
    prisma.contactRevealRequest.count({ where: { schoolId: actor.schoolId, status: "PENDING", expiresAt: { gt: now } } }).catch(() => 0),
    prisma.contactChangeRequest.count({ where: { schoolId: actor.schoolId, status: "PENDING" } }).catch(() => 0),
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
    contactAccessEnabled={contactAccessWorkspaceEnabled(actor.schoolId)}
    pendingCounts={{ access: accessCount, reveals: revealCount, changes: changeCount }}
    modulePreviewEnabled={canOwnSchoolVault(actor) && moduleContactPreviewEnabled(process.env)}
    migrationPreviewEnabled={canOwnSchoolVault(actor) && contactMigrationPreviewEnabled(process.env)}
  />;
}
