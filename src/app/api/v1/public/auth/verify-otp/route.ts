import { managedStaffChallengeMatches, pendingStaffEmailMatches } from "@/features/auth/staff-email-policy";
import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";

import {
  emailHash,
  normalizeIndianMobile,
  normalizeLoginEmail,
  otpHash,
  OTP_MAX_ATTEMPTS,
  otpMatches,
  phoneHash,
} from "@/features/auth/otp";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { STAFF_EMAIL_ROLES } from "@/features/auth/staff-email.service";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { consumeRateLimit, requestIp } from "@/lib/rate-limit";
import { effectivePrivacyPolicy, isAuthenticationMethodAvailable, recordAuthenticationEvent } from "@/features/privacy/privacy-policy";
import { schoolDbEmailOtpEnabled } from "@/features/privacy/auth-privacy-core";

export const runtime = "nodejs";

const inputSchema = z.union([
  z.object({
    action: z.literal("VERIFY"),
    channel: z.literal("WHATSAPP").optional(),
    phone: z.string(),
    otp: z.string().regex(/^\d{6}$/),
    schoolSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal("VERIFY"),
    channel: z.literal("EMAIL"),
    email: z.string(),
    otp: z.string().regex(/^\d{6}$/),
    schoolSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal("SELECT"),
    challengeId: z.string().min(1),
    accountId: z.string().min(1),
    schoolSlug: z.string().min(1),
  }),
]);
const RATE_WINDOW_MS = Math.max(
  60_000,
  Number(process.env.OTP_RATE_LIMIT_WINDOW_MS) || 600_000,
);
const PHONE_LIMIT = Math.max(
  1,
  Number(process.env.OTP_VERIFY_PHONE_LIMIT) || 10,
);
const EMAIL_LIMIT = Math.max(
  1,
  Number(process.env.OTP_VERIFY_EMAIL_LIMIT) || 10,
);
const IP_LIMIT = Math.max(1, Number(process.env.OTP_VERIFY_IP_LIMIT) || 50);

function readCandidateIds(value: unknown) {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((item): item is string => typeof item === "string"),
        ),
      ]
    : [];
}

async function activeAccounts(schoolId: string, userIds: string[]) {
  return prisma.user.findMany({
    where: {
      id: { in: userIds },
      memberships: { some: { schoolId, isActive: true } },
    },
    select: {
      id: true,
      clerkUserId: true,
      firstName: true,
      lastName: true,
      phone: true,
      memberships: {
        where: { schoolId, isActive: true },
        select: { role: true, loginEmailManaged:true, loginEmail:true, loginEmailVerifiedAt:true },
        take: 1,
      },
    },
  });
}

type ActiveAccount = Awaited<ReturnType<typeof activeAccounts>>[number];

async function createSessionToken(
  account: ActiveAccount,
  schoolSlug: string,
  schoolId: string,
  method: "MOBILE_OTP" | "EMAIL_OTP" | "GOOGLE",
) {
  const membership = account.memberships[0];
  if (!membership) return null;
  const client = await clerkClient();
  let clerkUser;
  try {
    clerkUser = await client.users.getUser(account.clerkUserId);
  } catch (error) {
    const status =
      error && typeof error === "object" && "status" in error
        ? error.status
        : undefined;

    console.error("Clerk getUser failed", {
      clerkUserId: account.clerkUserId,
      schoolSlug,
      status,
      message: error instanceof Error ? error.message : String(error),
    });

    if (status === 404) {
      return null;
    }

    throw error;
  }
  await client.users.updateUserMetadata(account.clerkUserId, {
    publicMetadata: {
      ...clerkUser.publicMetadata,
      schoolSlug,
      role: membership.role,
    },
  });
  const token = (
    await client.signInTokens.createSignInToken({
      userId: account.clerkUserId,
      expiresInSeconds: 300,
    })
  ).token;
  await recordAuthenticationEvent({ schoolId, userId: account.id, method });
  return token;
}

async function consumeChallenge(
  challengeId: string,
  schoolId: string,
  createToken: () => Promise<string | null>,
  resetVerificationOnFailure = false,
) {
  const claimedAt = new Date();
  const claim = await prisma.otpChallenge.updateMany({
    where: {
      id: challengeId,
      schoolId,
      verifiedAt: { not: null },
      consumedAt: null,
      expiresAt: { gt: claimedAt },
    },
    data: { consumedAt: claimedAt },
  });
  if (claim.count !== 1) return null;

  try {
    const token = await createToken();
    if (!token) {
      await prisma.otpChallenge.updateMany({
        where: { id: challengeId, consumedAt: claimedAt },
        data: { consumedAt: null },
      });
      return null;
    }
    await prisma.otpChallenge.deleteMany({
      where: { id: challengeId, consumedAt: claimedAt },
    });
    return token;
  } catch (error) {
    await prisma.otpChallenge.updateMany({
      where: { id: challengeId, consumedAt: claimedAt },
      data: {
        consumedAt: null,
        ...(resetVerificationOnFailure ? { verifiedAt: null } : {}),
      },
    });
    throw error;
  }
}

function rateLimited(retryAfterSeconds: number) {
  return Response.json(
    { error: "Too many verification attempts. Please wait and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

export async function POST(request: Request) {
  try {
    const parsed = inputSchema.safeParse(await request.json());
    if (!parsed.success)
      return Response.json(
        { error: "The verification request is incomplete." },
        { status: 400 },
      );

    const school = await prisma.school.findUnique({
      where: { slug: parsed.data.schoolSlug },
      select: { id: true, privacyPolicy: true },
    });
    if (!school)
      return Response.json({ error: "School not found." }, { status: 404 });
    const privacyPolicy = effectivePrivacyPolicy(school.privacyPolicy);

    const ip = requestIp(request);
    if (ip) {
      const limit = await consumeRateLimit(
        `otp-verify-ip:${school.id}`,
        ip,
        IP_LIMIT,
        RATE_WINDOW_MS,
      );
      if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);
    }

    if (parsed.data.action === "SELECT") {
      const challenge = await prisma.otpChallenge.findFirst({
        where: {
          id: parsed.data.challengeId,
          schoolId: school.id,
          verifiedAt: { not: null },
          consumedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, candidateUserIds: true, phoneHash:true, method: true },
      });
      const candidateIds = readCandidateIds(challenge?.candidateUserIds);
      if (!challenge || !candidateIds.includes(parsed.data.accountId)) {
        return Response.json(
          { error: "Account selection expired. Request a new code." },
          { status: 401 },
        );
      }
      if (!isAuthenticationMethodAvailable(privacyPolicy, challenge.method)) {
        await prisma.otpChallenge.deleteMany({ where: { id: challenge.id } });
        return Response.json({ error: "This authentication method is disabled for this school." }, { status: 403 });
      }
      const account = (
        await activeAccounts(school.id, [parsed.data.accountId])
      )[0];
      if (!account || !account.memberships[0] || !managedStaffChallengeMatches(school.id,challenge.phoneHash,account.memberships[0],account.phone)) {
        await prisma.otpChallenge.deleteMany({ where: { id: challenge.id } });
        return Response.json(
          { error: "This account is no longer active." },
          { status: 403 },
        );
      }
      // A verified challenge authorizes exactly one account selection.
      const token = await consumeChallenge(challenge.id, school.id, () =>
        createSessionToken(account, parsed.data.schoolSlug, school.id, challenge.method),
      );
      return token
        ? Response.json({
            success: true,
            token,
            role: account.memberships[0].role,
          })
        : Response.json(
            {
              error:
                "This account is no longer available. Contact the school administrator.",
            },
            { status: 403 },
          );
    }

    const email =
      "email" in parsed.data
        ? normalizeLoginEmail(parsed.data.email)
        : null;
    const phone =
      "phone" in parsed.data
        ? normalizeIndianMobile(parsed.data.phone)
        : null;
    if (!email && !phone)
      return Response.json(
        { error: "Enter valid sign-in details." },
        { status: 400 },
      );
    const requestedMethod = email ? "EMAIL_OTP" : "MOBILE_OTP";
    if (!isAuthenticationMethodAvailable(privacyPolicy, requestedMethod)) {
      return Response.json({ error: "This authentication method is disabled for this school." }, { status: 403 });
    }
    if (email && !schoolDbEmailOtpEnabled(process.env)) {
      return Response.json({ error: "SchoolDB email OTP is not enabled." }, { status: 503 });
    }
    const identifier = email ? `email:${email}` : phone!;
    const otp = parsed.data.otp;
    const globalLimit = await consumeRateLimit("otp-verify-global", identifier, 30, RATE_WINDOW_MS);
    if (!globalLimit.allowed) return rateLimited(globalLimit.retryAfterSeconds);
    const identifierLimit = await consumeRateLimit(
      email
        ? `otp-verify-email:${school.id}`
        : `otp-verify-phone:${school.id}`,
      email ?? phone!,
      email ? EMAIL_LIMIT : PHONE_LIMIT,
      RATE_WINDOW_MS,
    );
    if (!identifierLimit.allowed)
      return rateLimited(identifierLimit.retryAfterSeconds);

    const hashedIdentifier = email
      ? emailHash(school.id, email)
      : phoneHash(school.id, phone!);
    const verification = await runSerializableTransaction(async (tx) => {
      const challenge = await tx.otpChallenge.findUnique({
        where: {
          schoolId_phoneHash: {
            schoolId: school.id,
            phoneHash: hashedIdentifier,
          },
        },
        select: {
          id: true,
          codeHash: true,
          expiresAt: true,
          verifiedAt: true,
          consumedAt: true,
          attempts: true,
          candidateUserIds: true,
          method: true,
        },
      });
      if (
        !challenge ||
        challenge.expiresAt <= new Date() ||
        challenge.verifiedAt ||
        challenge.consumedAt ||
        challenge.attempts >= OTP_MAX_ATTEMPTS
      ) {
        if (challenge)
          await tx.otpChallenge.deleteMany({
            where: { id: challenge.id, verifiedAt: null },
          });
        return { ok: false as const, exhausted: true };
      }
      if (
        !otpMatches(
          challenge.codeHash,
          otpHash(school.id, identifier, otp),
        )
      ) {
        const attempts = challenge.attempts + 1;
        if (attempts >= OTP_MAX_ATTEMPTS)
          await tx.otpChallenge.delete({ where: { id: challenge.id } });
        else
          await tx.otpChallenge.update({
            where: { id: challenge.id },
            data: { attempts: { increment: 1 } },
          });
        return { ok: false as const, exhausted: attempts >= OTP_MAX_ATTEMPTS };
      }
      const verifiedAt = new Date();
      // The login OTP itself proves mailbox ownership. Only the original
      // challenge candidates with a still-current, active registration can
      // be marked verified. This is atomic with successful OTP verification.
      if (email) {
        const pending = await tx.membership.findMany({
          where: {
            schoolId: school.id,
            userId: { in: readCandidateIds(challenge.candidateUserIds) },
            isActive: true,
            role: { in: [...STAFF_EMAIL_ROLES] },
            loginEmailManaged: true,
            loginEmail: email,
            loginEmailVerifiedAt: null,
          },
          include: { user: { select: { firstName: true, lastName: true, email: true } } },
        });
        for (const membership of pending) {
          if (!pendingStaffEmailMatches(school.id, hashedIdentifier, membership)) continue;
          const changed = await tx.membership.updateMany({
            where: {
              id: membership.id,
              schoolId: school.id,
              isActive: true,
              role: { in: [...STAFF_EMAIL_ROLES] },
              loginEmailManaged: true,
              loginEmail: email,
              loginEmailVerifiedAt: null,
            },
            data: { loginEmailVerifiedAt: verifiedAt },
          });
          if (changed.count !== 1) continue;
          await writeAuditLog(tx, {
            actor: {
              schoolId: school.id,
              userId: membership.userId,
              role: membership.role,
              designation: membership.designation,
              user: membership.user,
            },
            module: "STAFF",
            action: "ENABLE",
            entityType: "STAFF_LOGIN_EMAIL",
            entityId: membership.id,
            summary: "Registered staff email ownership confirmed by login OTP.",
            metadata: { before: "PENDING", after: "VERIFIED", method: "LOGIN_OTP" },
          });
        }
      }
      await tx.otpChallenge.update({
        where: { id: challenge.id },
        data: { verifiedAt },
      });
      return { ok: true as const, challenge };
    });

    if (!verification.ok) {
      // Unverified identity must never be attributed to an individual staff account.
      try {
        await prisma.auditLog.create({ data: {
          schoolId: school.id,
          actorName: "Unverified sign-in",
          actorRole: "UNVERIFIED",
          module: "SYSTEM",
          action: "OTP_VERIFICATION_FAILED",
          entityType: "AUTHENTICATION_ATTEMPT",
          summary: "OTP verification rejected.",
        } });
      } catch (error) {
        console.error("OTP AUDIT WRITE FAILED", { schoolId: school.id, error });
      }
      return Response.json(
        {
          error: verification.exhausted
            ? "Too many attempts. Request a new code."
            : "Invalid or expired code.",
        },
        { status: 401 },
      );
    }

    const { challenge } = verification;
    const accounts = (
      await activeAccounts(
        school.id,
        readCandidateIds(challenge.candidateUserIds),
      )
    ).filter((account) => Boolean(account.memberships[0]) && managedStaffChallengeMatches(school.id,hashedIdentifier,account.memberships[0],account.phone));
    if (accounts.length === 0) {
      await prisma.otpChallenge.delete({ where: { id: challenge.id } });
      return Response.json(
        { error: "This account is no longer active." },
        { status: 403 },
      );
    }
    if (accounts.length === 1) {
      const token = await consumeChallenge(
        challenge.id,
        school.id,
        () => createSessionToken(accounts[0], parsed.data.schoolSlug, school.id, challenge.method),
        true,
      );
      return token
        ? Response.json({
            success: true,
            token,
            role: accounts[0].memberships[0].role,
          })
        : Response.json(
            { error: "This account is no longer active." },
            { status: 403 },
          );
    }

    return Response.json({
      success: true,
      requiresAccountSelection: true,
      challengeId: challenge.id,
      accounts: accounts.map((account) => ({
        id: account.id,
        role: account.memberships[0].role,
        name:
          [account.firstName, account.lastName].filter(Boolean).join(" ") ||
          "SchoolDB user",
      })),
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR", error);
    return Response.json(
      { error: "Unable to verify the code right now." },
      { status: 500 },
    );
  }
}
