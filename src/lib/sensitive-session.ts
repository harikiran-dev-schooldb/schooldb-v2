import { auth, clerkClient } from "@clerk/nextjs/server";

import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  canBindRecentAuthentication,
  sensitiveSessionFingerprint,
} from "@/lib/sensitive-session-core";

export { sensitiveSessionFingerprint } from "@/lib/sensitive-session-core";

type SensitiveActor = { schoolId: string; userId: string };
type AuthenticationDb = Pick<Prisma.TransactionClient, "authenticationEvent">;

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
  const event = await db.authenticationEvent.findFirst({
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
    },
  });
  if (!event)
    throw new ApiError(
      401,
      "Sign in again before performing this sensitive operation.",
    );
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
