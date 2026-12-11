import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireSensitiveSession } from "@/lib/sensitive-session";
import { canManageSchoolPrivacy } from "./privacy-policy";
import { PRIVACY_ROLLOUT_STATES, PRODUCTION_PRIVACY_RELEASE_ENABLED, privacyRolloutDecision, type PrivacyReadiness } from "./privacy-rollout-core";

type Actor = { id: string; schoolId: string; userId: string; role: string; designation: string | null };

const transitionSchema = z.object({
  target: z.enum(PRIVACY_ROLLOUT_STATES),
  expectedVersion: z.number().int().positive(),
  reason: z.string().trim().min(10).max(1000),
  explicitActivation: z.boolean().default(false),
}).strict();

async function readiness(tx: Prisma.TransactionClient, schoolId: string): Promise<PrivacyReadiness> {
  const [vault, recoveryCount, deviceCount, policy, pendingRotations, unverifiedStudent, unverifiedModule] = await Promise.all([
    tx.schoolVault.findUnique({ where: { schoolId }, select: { status: true } }),
    tx.vaultRecoveryEnvelope.count({ where: { schoolId, keyVersion: { status: "ACTIVE" }, verifiedAt: { not: null }, proofCommitment: { not: null } } }),
    tx.vaultDevice.count({ where: { schoolId, status: "APPROVED", revokedAt: null } }),
    tx.schoolPrivacyPolicy.findUnique({ where: { schoolId }, select: { contactMigrationStatus: true, accountMigrationStatus: true } }),
    tx.vaultKeyVersion.count({ where: { schoolId, status: "PENDING" } }),
    tx.studentContactMigrationReview.count({ where: { schoolId, outcome: { not: "VERIFIED" } } }),
    tx.encryptedModuleContact.count({ where: { schoolId, verifiedAt: null } }),
  ]);
  return {
    vaultActive: vault?.status === "ACTIVE",
    recoveryVerified: recoveryCount >= 2,
    trustedDeviceReady: deviceCount >= 1,
    contactMigrationVerified: policy?.contactMigrationStatus === "VERIFIED",
    accountMigrationReady: policy?.accountMigrationStatus === "READY" || policy?.accountMigrationStatus === "VERIFIED",
    noPendingKeyRotation: pendingRotations === 0,
    encryptedCopiesReconciled: unverifiedStudent === 0 && unverifiedModule === 0,
    exposureAuditComplete: false,
    independentSecurityReviewVerified: false,
    backupRecoveryDrillVerified: false,
    productionSecretsRotated: false,
  };
}

export async function privacyRolloutSnapshot(actor: Actor) {
  if (!canManageSchoolPrivacy(actor)) throw new ApiError(403, "Only the designated Principal may manage privacy rollout.");
  return prisma.$transaction(async tx => {
    const [rollout, gates, events] = await Promise.all([
      tx.schoolPrivacyRollout.upsert({ where: { schoolId: actor.schoolId }, create: { schoolId: actor.schoolId }, update: {} }),
      readiness(tx, actor.schoolId),
      tx.privacyRolloutEvent.findMany({ where: { schoolId: actor.schoolId }, orderBy: { createdAt: "desc" }, take: 25 }),
    ]);
    return { rollout, readiness: gates, events, productionReleaseEnabled: PRODUCTION_PRIVACY_RELEASE_ENABLED };
  }, { isolationLevel: "RepeatableRead" });
}

export async function transitionPrivacyRollout(actor: Actor, value: unknown) {
  if (!canManageSchoolPrivacy(actor)) throw new ApiError(403, "Only the designated Principal may manage privacy rollout.");
  const input = transitionSchema.parse(value);
  const session = await requireSensitiveSession(actor);
  await prisma.$transaction(async tx => {
    const member = await tx.membership.findFirst({ where: { id: actor.id, schoolId: actor.schoolId, userId: actor.userId, isActive: true }, select: { role: true, designation: true } });
    if (!member || !canManageSchoolPrivacy(member)) throw new ApiError(403, "Principal authorization changed.");
    const current = await tx.schoolPrivacyRollout.upsert({ where: { schoolId: actor.schoolId }, create: { schoolId: actor.schoolId }, update: {} });
    if (current.version !== input.expectedVersion) throw new ApiError(409, "Rollout state changed. Refresh and retry.");
    const gates = await readiness(tx, actor.schoolId);
    const decision = privacyRolloutDecision({ current: current.state, target: input.target, readiness: gates, explicitActivation: input.explicitActivation });
    if (!decision.allowed) throw new ApiError(409, decision.blockers.length ? `Readiness gates incomplete: ${decision.blockers.join(", ")}.` : "This rollout transition is not allowed.");
    if (input.target === "APPROVED_PRIVACY_ACTIVATION" && !PRODUCTION_PRIVACY_RELEASE_ENABLED) throw new ApiError(409, "Production activation remains locked until the complete 7.3 security release gate is verified.");
    const now = new Date();
    const productionEnabled = input.target === "APPROVED_PRIVACY_ACTIVATION";
    const changed = await tx.schoolPrivacyRollout.updateMany({
      where: { schoolId: actor.schoolId, version: current.version, state: current.state },
      data: { state: input.target, version: { increment: 1 }, productionEnabled, lastReason: input.reason, authorizedByUserId: productionEnabled ? actor.userId : null, authorizedAt: productionEnabled ? now : null },
    });
    if (changed.count !== 1) throw new ApiError(409, "Rollout state changed. Refresh and retry.");
    await tx.privacyRolloutEvent.create({ data: { schoolId: actor.schoolId, actorMembershipId: actor.id, fromState: current.state, toState: input.target, expectedVersion: current.version, reason: input.reason, readinessSnapshot: gates, sessionFingerprint: session.sessionFingerprint! } });
  }, { isolationLevel: "Serializable" });
  return privacyRolloutSnapshot(actor);
}
