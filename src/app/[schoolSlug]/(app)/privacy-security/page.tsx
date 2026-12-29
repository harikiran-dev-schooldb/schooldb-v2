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
import { contactAccessPreviewEnabled } from "@/features/contact-access/preview";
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
    listPrivacySecurityAuditLogs(actor.schoolId),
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
    contactAccessEnabled={contactAccessPreviewEnabled(actor.schoolId)}
    modulePreviewEnabled={canOwnSchoolVault(actor) && moduleContactPreviewEnabled(process.env)}
    migrationPreviewEnabled={canOwnSchoolVault(actor) && contactMigrationPreviewEnabled(process.env)}
  />;
}
