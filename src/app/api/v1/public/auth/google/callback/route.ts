import { resolveUniversalGoogleAccounts } from "@/features/auth/universal-google-accounts";
import { UNIVERSAL_GOOGLE_COOKIE, UNIVERSAL_GOOGLE_TTL, sealUniversalGoogle } from "@/features/auth/universal-google-selection";
import { issueUniversalGoogleTicket } from "@/features/auth/universal-google-ticket";
import { createGoogleSwitchProof, GOOGLE_SWITCH_COOKIE } from "@/features/auth/google-switch-proof";
import { GOOGLE_SELECTION_COOKIE, GOOGLE_SELECTION_TTL_MS, googleAccountChoices, sealGoogleSelection } from "@/features/auth/google-account-selection";
import { NextRequest, NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { resolveEmailOtpAccounts } from "@/features/auth/otp";
import { uniqueGoogleAccount } from "@/features/auth/google-login-policy";
import { encryptAndroidGoogleHandoff } from "@/features/auth/google-android-handoff";
import { GOOGLE_COOKIE_OPTIONS, GOOGLE_ORIGIN, GOOGLE_STATE_COOKIE, GOOGLE_TICKET_COOKIE, exchangeGoogleCode, googleConfig, randomToken, seal, stateSchema, unseal } from "@/features/auth/google-login";
import { effectivePrivacyPolicy, isAuthenticationMethodAvailable, recordAuthenticationEvent } from "@/features/privacy/privacy-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const config = googleConfig();
  if (!config || request.nextUrl.origin !== GOOGLE_ORIGIN) return NextResponse.json({ error: "Google sign-in is unavailable." }, { status: 503 });
  const parsed = stateSchema.safeParse(unseal(request.cookies.get(GOOGLE_STATE_COOKIE)?.value, config.signingSecret));
  const state = parsed.success ? parsed.data : null;
  function finish(status: "ready" | "denied" | "ambiguous" | "cancelled" | "error", androidCode?: string) {
    const destination = new URL(state?.schoolSlug ? "/" + state.schoolSlug + "/login/google-complete" : "/login", GOOGLE_ORIGIN);
    if (state?.androidChallenge) {
      destination.searchParams.set("status", "android");
      destination.hash = new URLSearchParams({
        status, challenge: state.androidChallenge, ...(androidCode ? { code: androidCode } : {}),
      }).toString();
    } else if (state) {
      destination.searchParams.set("status", status);
    }
    const response = NextResponse.redirect(destination);
    response.cookies.set(GOOGLE_STATE_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
    if (!state?.androidChallenge) response.cookies.set(GOOGLE_TICKET_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
    response.cookies.set(GOOGLE_SWITCH_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
    response.cookies.set(UNIVERSAL_GOOGLE_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
    response.cookies.set(GOOGLE_SELECTION_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }
  if (!state || state.expires <= Date.now() || request.nextUrl.searchParams.get("state") !== state.state) return finish("denied");
  if (!state.androidChallenge && (await auth()).userId) return finish("cancelled");
  if (request.nextUrl.searchParams.has("error")) return finish("cancelled");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || code.length > 4096) return finish("denied");
  try {
    const email = await exchangeGoogleCode(code, state, config);
    if (!email) return finish("denied");
    if (!state.schoolSlug) {
      const accounts = await resolveUniversalGoogleAccounts(email);
      if (!accounts.length) return finish("denied");
      if (accounts.length === 1) {
        const issued = await issueUniversalGoogleTicket(accounts[0], email, state.androidChallenge, config.signingSecret);
        const response = finish("ready", issued.code);
        if (!state.androidChallenge) {
          response.headers.set("Location", GOOGLE_ORIGIN + "/" + issued.schoolSlug + "/login/google-complete?status=ready");
          response.cookies.set(GOOGLE_TICKET_COOKIE, seal({ schoolSlug: issued.schoolSlug, ticket: issued.ticket, role: issued.role, expires: issued.expires }, config.signingSecret), { ...GOOGLE_COOKIE_OPTIONS, maxAge: 60 });
          if (issued.switchProof) response.cookies.set(GOOGLE_SWITCH_COOKIE, issued.switchProof, { ...GOOGLE_COOKIE_OPTIONS, maxAge: 300 });
        }
        return response;
      }
      const proof = sealUniversalGoogle({
        email, candidates: accounts.map(({ schoolSlug, id, role }) => ({ schoolSlug, id, role })),
        nonce: randomToken(), expires: Date.now() + UNIVERSAL_GOOGLE_TTL, androidChallenge: state.androidChallenge,
      }, config.signingSecret);
      const response = finish("ready");
      response.headers.set("Location", GOOGLE_ORIGIN + "/login?status=choose");
      response.cookies.set(UNIVERSAL_GOOGLE_COOKIE, proof, { ...GOOGLE_COOKIE_OPTIONS, maxAge: UNIVERSAL_GOOGLE_TTL / 1000 });
      return response;
    }
    const school = await prisma.school.findUnique({ where: { slug: state.schoolSlug }, select: { id: true, privacyPolicy: true } });
    if (!school) return finish("denied");
    if (!isAuthenticationMethodAvailable(effectivePrivacyPolicy(school.privacyPolicy), "GOOGLE")) return finish("denied");
    const accounts = await resolveEmailOtpAccounts(school.id, email);
    const selected = uniqueGoogleAccount(accounts);
    if (!selected) {
      const choices = googleAccountChoices(accounts);
      if (!choices.length || choices.length > 20) return finish(accounts.length > 1 ? "ambiguous" : "denied");
      // The chooser lives in the same browser for both web and Android.
      // No ticket is issued until a specific eligible account is selected.
      const proof = sealGoogleSelection({
        schoolSlug: state.schoolSlug, email, candidates: choices.map(({ id, role }) => ({ id, role })),
        nonce: randomToken(), expires: Date.now() + GOOGLE_SELECTION_TTL_MS,
        androidChallenge: state.androidChallenge,
      }, config.signingSecret);
      const destination = new URL("/" + state.schoolSlug + "/login/google-complete?status=choose", GOOGLE_ORIGIN);
      const response = NextResponse.redirect(destination);
      response.cookies.set(GOOGLE_STATE_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
      response.cookies.set(GOOGLE_TICKET_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
      response.cookies.set(GOOGLE_SELECTION_COOKIE, proof, { ...GOOGLE_COOKIE_OPTIONS, maxAge: GOOGLE_SELECTION_TTL_MS / 1000 });
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    }
    // Use the existing identity only. No Clerk users or school memberships are created.
    const client = await clerkClient();
    const ticket = await client.signInTokens.createSignInToken({ userId: selected.clerkUserId, expiresInSeconds: 60 });
    await recordAuthenticationEvent({ schoolId: school.id, userId: selected.id, method: "GOOGLE" });
    const expires = Date.now() + 60000;
    const switchProof = selected.role === "STUDENT" ? createGoogleSwitchProof({ schoolSlug: state.schoolSlug, userId: selected.id, email }, config.signingSecret) : undefined;
    const response = state.androidChallenge
      ? finish("ready", encryptAndroidGoogleHandoff({ schoolSlug: state.schoolSlug, userId: selected.id, ticket: ticket.token, challenge: state.androidChallenge, expires, switchProof }, config.signingSecret))
      : finish("ready");
    if (!state.androidChallenge) {
      if (switchProof) response.cookies.set(GOOGLE_SWITCH_COOKIE, switchProof, { ...GOOGLE_COOKIE_OPTIONS, maxAge: 300 });
      response.cookies.set(GOOGLE_TICKET_COOKIE, seal({ schoolSlug: state.schoolSlug, ticket: ticket.token, role: selected.role, expires }, config.signingSecret), { ...GOOGLE_COOKIE_OPTIONS, maxAge: 60 });
    }
    await prisma.auditLog.create({ data: { schoolId: school.id, actorUserId: selected.id, actorName: selected.name, actorRole: selected.role, module: "SYSTEM", action: "UPDATE", entityType: "GOOGLE_SIGN_IN", entityId: selected.id, summary: "Google identity verified; Clerk sign-in ticket issued." } }).catch(() => console.error("Google sign-in audit write failed"));
    return response;
  } catch {
    console.error("Google sign-in callback failed");
    return finish("error");
  }
}
