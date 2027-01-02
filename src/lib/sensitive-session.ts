import { auth, clerkClient } from "@clerk/nextjs/server";

import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  canBindRecentAuthentication,
  sensitiveSessionFingerprint,
} from "@/lib/sensitive-session-core";

import { evaluateAuthorization } from "@/lib/authorization/engine";

export { sensitiveSessionFingerprint } from "@/lib/sensitive-session-core";

type SensitiveActor = { schoolId: string; userId: string };
type AuthenticationDb = Pick<Prisma.TransactionClient, "authenticationEvent"> & {
  membership?: Pick<Prisma.TransactionClient["membership"], "findFirst">;
};

async function verifiedIdentity(actor: SensitiveActor) {
  const identity = await auth();
  if (!identity.userId || !identity.sessionId) {
    throw new ApiError(401, "The current authenticated session is required.");
  }
  const matches = Boolean(
    await prisma.user.findFirst({
      where: { id: actor.userId, clerkUserId: identity.userId },
      select: { id: true },
    }),
  );
  if (!matches)
    throw new ApiError(401, "The current authenticated session is required.");
  return {
    fingerprint: sensitiveSessionFingerprint(
      actor.schoolId,
      identity.sessionId,
    ),
    sessionId: identity.sessionId,
    clerkUserId: identity.userId,
  };
}

export async function requireSensitiveSession(
  actor: SensitiveActor,
  db: AuthenticationDb = prisma,
) {
  const { fingerprint } = await verifiedIdentity(actor);
  const membershipLookup = db.membership ?? prisma.membership;
  const [event, membership] = await Promise.all([
    db.authenticationEvent.findFirst({
      where: {
        schoolId: actor.schoolId,
        userId: actor.userId,
        sessionFingerprint: fingerprint,
        expiresAt: { gt: new Date() },
      },
      orderBy: { authenticatedAt: "desc" },
      select: {
        id: true,
        authenticatedAt: true,
        method: true,
        expiresAt: true,
        sessionFingerprint: true,
        authorizationVersion: true,
      },
    }),
    membershipLookup.findFirst({
      where: {
        schoolId: actor.schoolId,
        userId: actor.userId,
        isActive: true,
      },
      select: {
        id: true,
        schoolId: true,
        userId: true,
        role: true,
        designation: true,
        isActive: true,
        isPrivacyAuthority: true,
        authorizationVersion: true,
        customPermissionsEnabled: true,
        permissions: true,
      },
    }),
  ]);
  if (!event)
    throw new ApiError(
      401,
      "Sign in again before performing this sensitive operation.",
    );
  if (!membership) {
    throw new ApiError(403, "Active school membership required.");
  }
  if (event.authorizationVersion !== null) {
    const decision = evaluateAuthorization({
      actor: {
        userId: membership.userId,
        isUserActive: true,
        membershipId: membership.id,
        isMembershipActive: membership.isActive,
        schoolId: membership.schoolId,
        role: membership.role,
        designation: membership.designation,
        isPrivacyAuthority: membership.isPrivacyAuthority,
        authorizationVersion: membership.authorizationVersion,
        customPermissionsEnabled: membership.customPermissionsEnabled,
        permissions: membership.permissions,
        school: { routeAccessRestricted: false, allowedRoutes: [] },
      },
      resource: { schoolId: actor.schoolId },
      expectedAuthorizationVersion: event.authorizationVersion,
    });
    if (!decision.allowed) {
      throw new ApiError(
        decision.status,
        "Your authorization changed since this session was verified. Sign in again before performing this sensitive operation.",
      );
    }
  }
  return event;
}

// Web and native contact workflows can bind a fresh login. An old session must
// not claim another device's unbound login event for the same user. The Clerk
// session creation time is checked against the original proof, whose expiry is
// never extended. Missing provider evidence fails closed.
export async function establishSensitiveSession(actor: SensitiveActor) {
  const { fingerprint, sessionId, clerkUserId } = await verifiedIdentity(actor);
  const existing = await prisma.authenticationEvent.findFirst({
    where: {
      schoolId: actor.schoolId,
      userId: actor.userId,
      sessionFingerprint: fingerprint,
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });
  if (existing) return true;
  const candidate = await prisma.authenticationEvent.findFirst({
    where: {
      schoolId: actor.schoolId,
      userId: actor.userId,
      sessionFingerprint: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { authenticatedAt: "desc" },
    select: { id: true, authenticatedAt: true, expiresAt: true },
  });
  if (!candidate) return false;
  try {
    const session = await (await clerkClient()).sessions.getSession(sessionId);
    if (
      !canBindRecentAuthentication({
        clerkUserId,
        sessionUserId: session.userId,
        sessionStatus: session.status,
        sessionCreatedAt: session.createdAt,
        authenticatedAt: candidate.authenticatedAt.getTime(),
        expiresAt: candidate.expiresAt.getTime(),
        now: Date.now(),
      })
    )
      return false;
  } catch {
    return false;
  }
  const claimed = await prisma.authenticationEvent.updateMany({
    where: {
      id: candidate.id,
      schoolId: actor.schoolId,
      userId: actor.userId,
      sessionFingerprint: null,
      expiresAt: { gt: new Date() },
    },
    data: { sessionFingerprint: fingerprint },
  });
  return claimed.count === 1;
}
