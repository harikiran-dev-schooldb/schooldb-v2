import { resolveUniversalGoogleAccounts } from "@/features/auth/universal-google-accounts";
import { UNIVERSAL_GOOGLE_COOKIE, eligibleUniversalChoices, openUniversalGoogle } from "@/features/auth/universal-google-selection";
import { issueUniversalGoogleTicket } from "@/features/auth/universal-google-ticket";
import { createGoogleSwitchProof, GOOGLE_SWITCH_COOKIE } from "@/features/auth/google-switch-proof";
import { GOOGLE_SELECTION_COOKIE, eligibleGoogleAccountChoices, openGoogleSelection } from "@/features/auth/google-account-selection";
import { resolveEmailOtpAccounts } from "@/features/auth/otp";
import { consumeRateLimit } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { GOOGLE_COOKIE_OPTIONS, GOOGLE_ORIGIN, GOOGLE_TICKET_COOKIE, googleConfig, seal, ticketSchema, unseal } from "@/features/auth/google-login";
import { androidGoogleRedeem, encryptAndroidGoogleHandoff, redeemAndroidGoogleHandoff } from "@/features/auth/google-android-handoff";
import { effectivePrivacyPolicy, isAuthenticationMethodAvailable, recordAuthenticationEvent } from "@/features/privacy/privacy-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const config = googleConfig();
  if (!config || request.nextUrl.origin !== GOOGLE_ORIGIN) return NextResponse.json({ error: "Google sign-in unavailable." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (body?.action === "list-workspaces" || body?.action === "select-workspace") {
    const headers = { "Cache-Control": "no-store" };
    const expired = () => NextResponse.json({ error: "Google verification expired. Sign in again." }, { status: 401, headers });
    if (request.headers.get("origin") !== GOOGLE_ORIGIN) return expired();
    const proof = openUniversalGoogle(request.cookies.get(UNIVERSAL_GOOGLE_COOKIE)?.value, config.signingSecret);
    if (!proof || (!proof.androidChallenge && (await auth()).userId)) return expired();
    try {
      const choices = eligibleUniversalChoices(proof, await resolveUniversalGoogleAccounts(proof.email));
      if (!choices.length) return expired();
      if (body.action === "list-workspaces") return NextResponse.json({
        accounts: choices.map(({ id, name, detail, role, schoolSlug, schoolName }) => ({ id, name, detail, role, schoolSlug, schoolName })),
      }, { headers });
      const selected = choices.find(account => account.id === body.accountId && account.schoolSlug === body.schoolSlug);
      if (!selected || !(await consumeRateLimit("universal-google-selection", proof.nonce, 1, 600_000)).allowed) return expired();
      const issued = await issueUniversalGoogleTicket(selected, proof.email, proof.androidChallenge, config.signingSecret);
      const response = proof.androidChallenge
        ? NextResponse.json({ status: "android", challenge: proof.androidChallenge, code: issued.code }, { headers })
        : NextResponse.json({ status: "ready", schoolSlug: issued.schoolSlug }, { headers });
      response.cookies.set(UNIVERSAL_GOOGLE_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
      if (!proof.androidChallenge) {
        response.cookies.set(GOOGLE_TICKET_COOKIE, seal({ schoolSlug: issued.schoolSlug, ticket: issued.ticket, role: issued.role, expires: issued.expires }, config.signingSecret), { ...GOOGLE_COOKIE_OPTIONS, maxAge: 60 });
        if (issued.switchProof) response.cookies.set(GOOGLE_SWITCH_COOKIE, issued.switchProof, { ...GOOGLE_COOKIE_OPTIONS, maxAge: 300 });
      }
      return response;
    } catch {
      console.error("Universal Google workspace selection failed");
      return NextResponse.json({ error: "Unable to complete sign-in." }, { status: 503, headers });
    }
  }
  if (body?.action === "list-students" || body?.action === "select-student") {
    const headers = { "Cache-Control": "no-store" };
    const expired = () => NextResponse.json({ error: "Google verification expired. Start sign-in again." }, { status: 401, headers });
    if (request.headers.get("origin") !== GOOGLE_ORIGIN || typeof body.schoolSlug !== "string") return expired();
    const selection = openGoogleSelection(request.cookies.get(GOOGLE_SELECTION_COOKIE)?.value, body.schoolSlug, config.signingSecret);
    if (!selection || (!selection.androidChallenge && (await auth()).userId)) return expired();
    try {
      const school = await prisma.school.findUnique({ where: { slug: selection.schoolSlug }, select: { id: true, privacyPolicy: true } });
      if (!school || !isAuthenticationMethodAvailable(effectivePrivacyPolicy(school.privacyPolicy), "GOOGLE")) return expired();
      // Re-resolve from the verified email, not from a browser-submitted identity.
      const choices = eligibleGoogleAccountChoices(selection, await resolveEmailOtpAccounts(school.id, selection.email));
      if (!choices.length) return expired();
      if (body.action === "list-students") {
        return NextResponse.json({ accounts: choices.map(({ id, name, detail, role }) => ({ id, name, detail, role })), android: !!selection.androidChallenge }, { headers });
      }
      const selected = choices.find(account => account.id === body.accountId);
      if (!selected) return expired();
      // Atomic database-backed one-time use. Concurrent or replayed requests
      // cannot issue another sign-in ticket from this Google verification.
      if (!(await consumeRateLimit("google-student-selection", selection.nonce, 1, 10 * 60_000)).allowed) return expired();
      const client = await clerkClient();
      await client.users.updateUserMetadata(selected.clerkUserId, { publicMetadata: { schoolSlug: selection.schoolSlug, role: selected.role } });
      const ticket = await client.signInTokens.createSignInToken({ userId: selected.clerkUserId, expiresInSeconds: 60 });
      await recordAuthenticationEvent({ schoolId: school.id, userId: selected.id, method: "GOOGLE" });
      const expires = Date.now() + 60_000;
      const switchProof = selected.role === "STUDENT" ? createGoogleSwitchProof({ schoolSlug: selection.schoolSlug, userId: selected.id, email: selection.email }, config.signingSecret) : undefined;
      const response = selection.androidChallenge
        ? NextResponse.json({ status: "android", challenge: selection.androidChallenge, code: encryptAndroidGoogleHandoff({ schoolSlug: selection.schoolSlug, userId: selected.id, ticket: ticket.token, challenge: selection.androidChallenge, expires, switchProof }, config.signingSecret) }, { headers })
        : NextResponse.json({ status: "ready" }, { headers });
      if (!selection.androidChallenge) {
        if (switchProof) response.cookies.set(GOOGLE_SWITCH_COOKIE, switchProof, { ...GOOGLE_COOKIE_OPTIONS, maxAge: 300 });
        response.cookies.set(GOOGLE_TICKET_COOKIE, seal({ schoolSlug: selection.schoolSlug, ticket: ticket.token, role: selected.role, expires }, config.signingSecret), { ...GOOGLE_COOKIE_OPTIONS, maxAge: 60 });
      }
      response.cookies.set(GOOGLE_SELECTION_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
      await prisma.auditLog.create({ data: { schoolId: school.id, actorUserId: selected.id, actorName: selected.name, actorRole: selected.role, module: "SYSTEM", action: "UPDATE", entityType: "GOOGLE_SIGN_IN", entityId: selected.id, summary: "Verified Google email; registered account explicitly selected." } }).catch(() => console.error("Google sign-in audit write failed"));
      return response;
    } catch {
      console.error("Google account selection failed");
      return NextResponse.json({ error: "Google sign-in could not be completed. Start again." }, { status: 503, headers });
    }
  }
  if (body?.client === "android") {
    if (request.headers.has("origin")) return NextResponse.json({ error: "Google sign-in unavailable." }, { status: 403 });
    const input = androidGoogleRedeem.safeParse(body);
    const headers = { "Cache-Control": "no-store" };
    const expired = () => NextResponse.json({ error: "Google sign-in expired. Try again." }, { status: 401, headers });
    if (!input.success) return expired();
    const handoff = redeemAndroidGoogleHandoff(input.data, config.signingSecret);
    if (!handoff) return expired();
    const schoolSlug = handoff.schoolSlug ?? input.data.schoolSlug;
    if (!schoolSlug) return expired();
    try {
      const membership = await prisma.membership.findFirst({
        where: { userId: handoff.userId, isActive: true, school: { slug: schoolSlug } },
        select: { role: true, user: { select: { clerkUserId: true } }, school: { select: { privacyPolicy: true } } },
      });
      if (!membership || !isAuthenticationMethodAvailable(effectivePrivacyPolicy(membership.school.privacyPolicy), "GOOGLE")) return expired();
      // Like mobile OTP, set the verified school context for the native session.
      const client = await clerkClient();
      await client.users.updateUserMetadata(membership.user.clerkUserId, {
        publicMetadata: { schoolSlug, role: membership.role },
      });
      return NextResponse.json({ token: handoff.ticket, switchProof: handoff.switchProof, schoolSlug }, { headers });
    } catch {
      return NextResponse.json({ error: "Google sign-in is temporarily unavailable." }, { status: 503, headers });
    }
  }
  if (request.headers.get("origin") !== GOOGLE_ORIGIN) return NextResponse.json({ error: "Google sign-in unavailable." }, { status: 403 });
  const ticket = ticketSchema.safeParse(unseal(request.cookies.get(GOOGLE_TICKET_COOKIE)?.value, config.signingSecret));
  const allowed = ticket.success && ticket.data.expires > Date.now() && ticket.data.schoolSlug === body?.schoolSlug && !(await auth()).userId;
  const response = allowed && ticket.success
    ? NextResponse.json({ token: ticket.data.ticket, role: ticket.data.role, bindGoogleSwitch: !!request.cookies.get(GOOGLE_SWITCH_COOKIE)?.value })
    : NextResponse.json({ error: "Google sign-in expired. Try again." }, { status: 401 });
  response.cookies.set(GOOGLE_TICKET_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
