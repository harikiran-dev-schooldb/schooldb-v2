import { PrivacySecurityCenter } from "@/features/privacy/PrivacySecurityCenter";
import {
  accountMigrationReadiness,
  canManageSchoolPrivacy,
  canOwnSchoolVault,
  getSchoolPrivacyPolicy,
} from "@/features/privacy/privacy-policy";
import { requireMembership } from "@/lib/auth";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { ContactAccessWorkspace } from "@/features/contact-access/ContactAccessWorkspace";
import { isContactRequester } from "@/features/contact-access/policy";
import { listPrivacySecurityAuditLogs } from "@/features/privacy/service";
import { vaultSnapshot } from "@/features/privacy/vault.service";
import { moduleContactPreviewEnabled } from "@/features/privacy/module-contact-core";
import { contactMigrationPreviewEnabled } from "@/features/privacy/contact-migration-core";
import { contactBackfillEnabled } from "@/features/privacy/contact-backfill-core";
import { contactAccessWorkspaceEnabled } from "@/features/contact-access/preview";
import { prisma } from "@/lib/prisma";
import { establishSensitiveSession, requireSensitiveSession } from "@/lib/sensitive-session";
import { privacyRolloutSnapshot } from "@/features/privacy/privacy-rollout.service";
import { serverContactHealth } from "@/features/privacy/server-contact-health";

export default async function PrivacySecurityPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  if (!canManageSchoolPrivacy(actor)) {
    return <PageContainer><PageHeader title="Privacy & Security" description="School privacy settings and Vault operations are managed by the designated Principal." />
      {isContactRequester(actor) ? <ContactAccessWorkspace /> : <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Contact your Principal for school privacy settings. This account cannot manage the Contact Vault.</p>}
    </PageContainer>;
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
    key={`${actor.schoolId}:${actor.id}`}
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
    contactBackfillEnabled={canOwnSchoolVault(actor) && contactBackfillEnabled(process.env, actor.schoolId)}
    serverContactStorage={await serverContactHealth()}
  />;
}
