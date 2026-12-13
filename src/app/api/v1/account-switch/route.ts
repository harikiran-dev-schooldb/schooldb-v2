import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";
import { z } from "zod";

import { normalizeIndianMobile, normalizeLoginEmail, resolveOtpAccounts, resolveEmailOtpAccounts } from "@/features/auth/otp";
import { createGoogleSwitchProof, readGoogleSwitchProof, switchDigest, GOOGLE_SWITCH_COOKIE } from "@/features/auth/google-switch-proof";
import { GOOGLE_COOKIE_OPTIONS, GOOGLE_ORIGIN, googleConfig } from "@/features/auth/google-login";
import { effectivePrivacyPolicy, isAuthenticationMethodAvailable } from "@/features/privacy/privacy-policy";
import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";

const switchSchema = z.object({ accountId: z.string().min(1).max(128) });
const bindSchema = z.object({ action: z.literal("bind-google"), proof: z.string().max(2500).optional() });
const expired = () => new ApiError(403, "Your verified Google switching access expired or changed. Sign in again.");
type Membership = Awaited<ReturnType<typeof requireMembership>>;

async function googleAllowed(schoolId: string) {
  const policy = await prisma.schoolPrivacyPolicy.findUnique({ where: { schoolId } });
  return isAuthenticationMethodAvailable(effectivePrivacyPolicy(policy), "GOOGLE");
}

async function availableAccounts() {
  const membership = await requireMembership();
  const { sessionId } = await auth();
  if (!sessionId) throw new ApiError(401, "Sign in again.");
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new ApiError(503, "Account switching is unavailable.");
  const grant = await prisma.googleAccountSwitchGrant.findUnique({
    where: { sessionHash: switchDigest(secret, "session", sessionId) },
  });
  if (grant) {
    if (grant.schoolId !== membership.schoolId || grant.userId !== membership.userId || membership.role !== "STUDENT" ||
      grant.expiresAt.getTime() <= Date.now() || !(await googleAllowed(membership.schoolId))) throw expired();
    const student = await prisma.student.findFirst({
      where: { schoolId: membership.schoolId, clerkId: membership.user.clerkUserId, status: "ACTIVE" },
      select: { email: true, fatherEmail: true, motherEmail: true },
    });
    const email = [student?.email, student?.fatherEmail, student?.motherEmail]
      .flatMap(value => { const normalized = normalizeLoginEmail(value ?? ""); return normalized ? [normalized] : []; })
      .find(value => switchDigest(secret, "email", value) === grant.emailHash);
    if (!email) throw expired();
    const accounts = (await resolveEmailOtpAccounts(membership.schoolId, email)).filter(account => account.role === "STUDENT");
    if (!accounts.some(account => account.id === membership.userId)) throw expired();
    return { membership, accounts, google: { email, expires: grant.expiresAt.getTime(), secret } };
  }

  // Existing mobile account-switch behavior is unchanged for legacy sessions.
  const phone = normalizeIndianMobile(membership.user.phone ?? "");
  if (!phone) throw new ApiError(403, "Sign in with your registered Google email or verified mobile number before switching accounts.");
  const accounts = await resolveOtpAccounts(membership.schoolId, phone);
  if (!accounts.some(account => account.id === membership.userId)) throw new ApiError(403, "This account is no longer available.");
  return { membership, accounts, google: null };
}

async function bindGoogle(request: NextRequest, body: z.infer<typeof bindSchema>, membership: Membership) {
  const config = googleConfig();
  const { sessionId } = await auth();
  const origin = request.headers.get("origin");
  // Browser callers use an HttpOnly cookie or a same-origin handoff; native
  // callers must authenticate using their Clerk bearer session.
  if (!config || !sessionId || (origin !== null && origin !== GOOGLE_ORIGIN) ||
    (origin === null && !request.headers.get("authorization")?.startsWith("Bearer "))) throw expired();
  const proof = readGoogleSwitchProof(body.proof ?? request.cookies.get(GOOGLE_SWITCH_COOKIE)?.value, config.signingSecret);
  if (!proof || proof.schoolSlug !== membership.school.slug || proof.userId !== membership.userId ||
    membership.role !== "STUDENT" || !(await googleAllowed(membership.schoolId))) throw expired();
  const accounts = await resolveEmailOtpAccounts(membership.schoolId, proof.email);
  if (!accounts.some(account => account.id === membership.userId && account.role === "STUDENT")) throw expired();
  const data = {
    schoolId: membership.schoolId, userId: membership.userId,
    sessionHash: switchDigest(config.signingSecret, "session", sessionId),
    emailHash: switchDigest(config.signingSecret, "email", proof.email),
    nonceHash: switchDigest(config.signingSecret, "nonce", proof.nonce),
    expiresAt: new Date(proof.grantExpires),
  };
  try {
    await prisma.googleAccountSwitchGrant.create({ data });
  } catch (error) {
    // Idempotent retry only in the SAME authenticated session. A proof cannot
    // be replayed into any other session, school or account.
    if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P2002") throw error;
    const existing = await prisma.googleAccountSwitchGrant.findUnique({ where: { nonceHash: data.nonceHash } });
    if (!existing || existing.sessionHash !== data.sessionHash || existing.schoolId !== data.schoolId ||
      existing.userId !== data.userId || existing.emailHash !== data.emailHash) throw expired();
  }
  const response = ApiResponse.success({ bound: true });
  response.cookies.set(GOOGLE_SWITCH_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET() {
  return apiHandler(async () => {
    const { membership, accounts } = await availableAccounts();
    const response = ApiResponse.success({
      accounts: accounts.map(account => ({
        id: account.id, clerkUserId: account.clerkUserId, role: account.role,
        name: account.name, detail: account.detail, current: account.id === membership.userId,
      })),
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  });
}

export async function POST(request: NextRequest) {
  return apiHandler(async () => {
    const body = await request.json();
    if (body?.action === "bind-google") {
      const parsed = bindSchema.safeParse(body);
      if (!parsed.success) throw expired();
      return bindGoogle(request, parsed.data, await requireMembership());
    }
    const parsed = switchSchema.safeParse(body);
    if (!parsed.success) throw new ApiError(400, "Choose an account to continue.");
    const { membership, accounts, google } = await availableAccounts();
    if (google) {
      const origin = request.headers.get("origin");
      if ((origin !== null && origin !== GOOGLE_ORIGIN) ||
        (origin === null && !request.headers.get("authorization")?.startsWith("Bearer "))) throw expired();
      const { sessionId } = await auth();
      if (!sessionId || !(await consumeRateLimit("google-account-switch", membership.schoolId + ":" + switchDigest(google.secret, "email", google.email), 30, 60_000)).allowed) {
        throw new ApiError(429, "Too many account switches. Try again shortly.");
      }
    }
    const account = accounts.find(item => item.id === parsed.data.accountId);
    if (!account) throw new ApiError(403, "You cannot switch to this account.");
    if (account.id === membership.userId) return ApiResponse.success({ current: true, token: null });

    const client = await clerkClient();
    const clerkUser = await client.users.getUser(account.clerkUserId);
    await client.users.updateUserMetadata(account.clerkUserId, {
      publicMetadata: { ...clerkUser.publicMetadata, schoolSlug: membership.school.slug, role: account.role },
    });
    const ticket = await client.signInTokens.createSignInToken({ userId: account.clerkUserId, expiresInSeconds: 60 });
    const switchProof = google ? createGoogleSwitchProof({
      schoolSlug: membership.school.slug, userId: account.id, email: google.email, grantExpires: google.expires,
    }, google.secret) : undefined;
    if (google) {
      await prisma.auditLog.create({ data: {
        schoolId: membership.schoolId, actorUserId: membership.userId,
        actorName: [membership.user.firstName, membership.user.lastName].filter(Boolean).join(" ") || "Student",
        actorRole: membership.role, module: "SYSTEM", action: "UPDATE",
        entityType: "GOOGLE_ACCOUNT_SWITCH", entityId: account.id,
        summary: "Student account switched using a session-bound verified Google email.",
      } }).catch(() => console.error("Google account switch audit write failed"));
    }
    const response = ApiResponse.success({ current: false, token: ticket.token, switchProof });
    response.headers.set("Cache-Control", "no-store");
    return response;
  });
}
