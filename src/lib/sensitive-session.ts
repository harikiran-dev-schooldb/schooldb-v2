import { auth } from "@clerk/nextjs/server";

import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { sensitiveSessionFingerprint } from "@/lib/sensitive-session-core";

export { sensitiveSessionFingerprint } from "@/lib/sensitive-session-core";

type SensitiveActor = { schoolId: string; userId: string };
type AuthenticationDb = Pick<Prisma.TransactionClient, "authenticationEvent">;

async function verifiedIdentity(actor: SensitiveActor) {
  const identity = await auth();
  if (!identity.userId || !identity.sessionId) {
    throw new ApiError(401, "The current authenticated session is required.");
  }
  const matches = Boolean(await prisma.user.findFirst({ where: { id: actor.userId, clerkUserId: identity.userId }, select: { id: true } }));
  if (!matches) throw new ApiError(401, "The current authenticated session is required.");
  return { fingerprint: sensitiveSessionFingerprint(actor.schoolId, identity.sessionId) };
}

export async function requireSensitiveSession(actor: SensitiveActor, db: AuthenticationDb = prisma) {
  const { fingerprint } = await verifiedIdentity(actor);
  const event = await db.authenticationEvent.findFirst({
    where: { schoolId: actor.schoolId, userId: actor.userId, sessionFingerprint: fingerprint, expiresAt: { gt: new Date() } },
    orderBy: { authenticatedAt: "desc" },
    select: { id: true, authenticatedAt: true, method: true, expiresAt: true, sessionFingerprint: true },
  });
  if (!event) throw new ApiError(401, "Sign in again before performing this sensitive operation.");
  return event;
}

// Called only from an already authenticated school page immediately after a
// supported login. It claims one still-valid unbound event for this exact Clerk
// session; it never extends the original 15-minute expiry.
export async function establishSensitiveSession(actor: SensitiveActor) {
  const { fingerprint } = await verifiedIdentity(actor);
  const existing = await prisma.authenticationEvent.findFirst({
    where: { schoolId: actor.schoolId, userId: actor.userId, sessionFingerprint: fingerprint, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (existing) return true;
  const candidate = await prisma.authenticationEvent.findFirst({
    where: { schoolId: actor.schoolId, userId: actor.userId, sessionFingerprint: null, expiresAt: { gt: new Date() } },
    orderBy: { authenticatedAt: "desc" },
    select: { id: true },
  });
  if (!candidate) return false;
  const claimed = await prisma.authenticationEvent.updateMany({
    where: { id: candidate.id, schoolId: actor.schoolId, userId: actor.userId, sessionFingerprint: null, expiresAt: { gt: new Date() } },
    data: { sessionFingerprint: fingerprint },
  });
  return claimed.count === 1;
}
