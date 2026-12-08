import { z } from "zod";
import { emailFallbackStatus, schoolDbEmailOtpEnabled } from "./auth-privacy-core";

import type { AuthenticationMethod, Prisma } from "@/generated/prisma/client";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  canManageSchoolPrivacy,
  effectivePrivacyPolicy,
  isAuthenticationMethodAvailable,
  platformGoogleSignInEnabled,
  platformMobileOtpEnabled,
} from "./privacy-policy-core";

export * from "./privacy-policy-core";

export const MANAGE_SCHOOL_PRIVACY = "MANAGE_SCHOOL_PRIVACY" as const;
export const RECENT_AUTHENTICATION_MS = 15 * 60 * 1000;

export const privacyPolicyUpdateSchema = z.object({
  mode: z.enum(["STANDARD", "SCHOOL_ENCRYPTED", "NO_COLLECTION"]),
  googleSignInEnabled: z.boolean(),
  // Retain the stored field for database compatibility while passkeys are not
  // offered on this Clerk instance. Older/newer clients may omit the field.
  passkeyEnabled: z.boolean().optional().default(false),
  emailOtpEnabled: z.boolean(),
  mobileOtpEnabled: z.boolean(),
  parentSelfRegistrationEnabled: z.boolean(),
});

export function assertAuthenticationMethodAvailable(
  policy: ReturnType<typeof effectivePrivacyPolicy>,
  method: AuthenticationMethod,
) {
  if (!isAuthenticationMethodAvailable(policy, method)) {
    const label = method === "MOBILE_OTP" ? "Mobile OTP" : method === "EMAIL_OTP" ? "Email OTP" : "Google sign-in";
    throw new ApiError(403, `${label} is disabled for this school.`);
  }
}

export async function getSchoolPrivacyPolicy(schoolId: string) {
  const policy = await prisma.schoolPrivacyPolicy.findUnique({ where: { schoolId } });
  return effectivePrivacyPolicy(policy);
}

export async function recordAuthenticationEvent(input: {
  schoolId: string;
  userId: string;
  method: AuthenticationMethod;
}) {
  const authenticatedAt = new Date();
  return prisma.authenticationEvent.create({
    data: {
      ...input,
      authenticatedAt,
      expiresAt: new Date(authenticatedAt.getTime() + RECENT_AUTHENTICATION_MS),
    },
    select: { id: true },
  });
}

export async function requireRecentAuthentication(actor: { schoolId: string; userId: string }) {
  const event = await prisma.authenticationEvent.findFirst({
    where: {
      schoolId: actor.schoolId,
      userId: actor.userId,
      expiresAt: { gt: new Date() },
    },
    orderBy: { authenticatedAt: "desc" },
    select: { authenticatedAt: true, method: true, expiresAt: true },
  });
  if (!event) {
    throw new ApiError(401, "Sign out and sign in again before changing privacy settings.");
  }
  return event;
}

export async function accountMigrationReadiness(schoolId: string, db: Pick<Prisma.TransactionClient, "membership"> = prisma) {
  const memberships = await db.membership.findMany({
    where: { schoolId, isActive: true },
    select: { id: true, role: true, loginEmail: true, loginEmailManaged: true, loginEmailVerifiedAt: true,
      user: { select: { firstName: true, lastName: true } } },
  });
  const assessed = memberships.map(member=>({member,status:emailFallbackStatus(member)}));
  const atRisk = assessed.filter(item=>item.status!=="VERIFIED_STAFF_EMAIL");
  const configured = schoolDbEmailOtpEnabled(process.env);
  return {
    activeAccountCount: memberships.length,
    mobileOnlyAccountCount: atRisk.length,
    readyToDisableMobileOtp: configured && atRisk.length === 0,
    emailOtpConfigured: configured,
    affectedAccounts: atRisk.slice(0,100).map(({member,status})=>({
      membershipId:member.id,role:member.role,status,
      name:[member.user.firstName,member.user.lastName].filter(Boolean).join(" ")||"SchoolDB user",
    })),
  };
}

export async function updateSchoolPrivacyPolicy(
  actor: AuditActor,
  value: unknown,
) {
  if (!canManageSchoolPrivacy(actor)) {
    throw new ApiError(403, "Only the Principal can manage school privacy settings.");
  }
  await requireRecentAuthentication(actor);
  const input = privacyPolicyUpdateSchema.parse(value);
  return prisma.$transaction(async (tx) => {
  const current = effectivePrivacyPolicy(await tx.schoolPrivacyPolicy.findUnique({where:{schoolId:actor.schoolId}}));
  const readiness = await accountMigrationReadiness(actor.schoolId, tx);
  const membership = await tx.membership.findFirst({where:{schoolId:actor.schoolId,userId:actor.userId,isActive:true},select:{role:true,designation:true}});
  if (!membership || !canManageSchoolPrivacy(membership)) throw new ApiError(403, "Privacy permission changed.");

  const usableGoogle = input.googleSignInEnabled && platformGoogleSignInEnabled();
  const usableMobile = input.mobileOtpEnabled && input.mode === "STANDARD" && platformMobileOtpEnabled();
  const usableEmail = input.emailOtpEnabled && readiness.emailOtpConfigured;
  if (!usableGoogle && !usableEmail && !usableMobile) {
    throw new ApiError(400, "At least one authentication method must remain enabled.");
  }
  const reducingAccess = (current.mobileOtpAvailable && !usableMobile) || (current.emailOtpEnabled && !input.emailOtpEnabled) || (current.googleSignInEnabled && !input.googleSignInEnabled);
  if (reducingAccess && !usableMobile && (!input.emailOtpEnabled || !readiness.readyToDisableMobileOtp)) {
    throw new ApiError(409, "Keep mobile login available until email OTP is configured and every active account has a verified compatible email path.");
  }
  if (input.mode === "NO_COLLECTION") {
    throw new ApiError(
      409,
      "No-collection mode remains locked until all protected contact collection paths are removed.",
    );
  }
  // Until every plaintext write path and dependent login/communication flow is fenced,
  // even a zero-count initialization or client review cannot authorize a new cutover.
  if (input.mode === "SCHOOL_ENCRYPTED" && current.mode !== "SCHOOL_ENCRYPTED") {
    throw new ApiError(409, "Encrypted privacy cutover is not available until migration and compatibility verification are complete.");
  }
  if (input.mode === "SCHOOL_ENCRYPTED") {
    if (input.mobileOtpEnabled) throw new ApiError(400, "Mobile OTP must be disabled in school-encrypted mode.");
    const [vault, verifiedRecoveryCount, authorizedDeviceCount, storedPolicy] = await Promise.all([
      tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true } }),
      tx.vaultRecoveryEnvelope.count({ where: { schoolId: actor.schoolId, keyVersion: { status: "ACTIVE" }, verifiedAt: { not: null }, proofCommitment: { not: null } } }),
      tx.vaultDevice.count({ where: { schoolId: actor.schoolId, status: "APPROVED", revokedAt: null } }),
      tx.schoolPrivacyPolicy.findUnique({ where: { schoolId: actor.schoolId }, select: { contactMigrationStatus: true } }),
    ]);
    if (vault?.status !== "ACTIVE" || verifiedRecoveryCount < 2 || authorizedDeviceCount < 1 || storedPolicy?.contactMigrationStatus !== "VERIFIED") {
      throw new ApiError(409, "Activate the vault, verify two recovery arrangements, authorize a device, and complete contact migration first.");
    }
  }

    const policy = await tx.schoolPrivacyPolicy.upsert({
      where: { schoolId: actor.schoolId },
      create: { schoolId: actor.schoolId, ...input },
      update: input,
    });
    const changedFields = Object.keys(input).filter(
      (key) => current[key as keyof typeof input] !== input[key as keyof typeof input],
    );
    if (changedFields.length) {
      await writeAuditLog(tx as Pick<Prisma.TransactionClient, "auditLog">, {
        actor,
        module: "SYSTEM",
        action: "UPDATE",
        entityType: "SCHOOL_PRIVACY_POLICY",
        entityId: actor.schoolId,
        summary: "Updated school privacy and authentication policy.",
        metadata: { changedFields },
      });
    }
    return effectivePrivacyPolicy(policy);
  }, { isolationLevel: "Serializable" });
}
