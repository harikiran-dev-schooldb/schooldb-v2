import { UNIVERSAL_GOOGLE_COOKIE } from "@/features/auth/universal-google-selection";
import { GOOGLE_SWITCH_COOKIE } from "@/features/auth/google-switch-proof";
import { GOOGLE_SELECTION_COOKIE } from "@/features/auth/google-account-selection";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, requestIp } from "@/lib/rate-limit";
import { GOOGLE_CALLBACK, GOOGLE_COOKIE_OPTIONS, GOOGLE_ORIGIN, GOOGLE_STATE_COOKIE, GOOGLE_TICKET_COOKIE, challengeFor, googleConfig, randomToken, seal, stateSchema } from "@/features/auth/google-login";
import { effectivePrivacyPolicy, isAuthenticationMethodAvailable } from "@/features/privacy/privacy-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const config = googleConfig();
  if (!config || request.nextUrl.origin !== GOOGLE_ORIGIN) return NextResponse.json({ error: "Google sign-in is unavailable." }, { status: 503 });
  const slug = request.nextUrl.searchParams.get("schoolSlug") ?? "";
  const androidChallenge = request.nextUrl.searchParams.get("androidChallenge") ?? undefined;
  const state = stateSchema.safeParse({ schoolSlug: slug, state: randomToken(), nonce: randomToken(), verifier: randomToken(), expires: Date.now() + 600000, androidChallenge });
  if (!state.success) return NextResponse.json({ error: "Invalid school." }, { status: 400 });
  const school = slug ? await prisma.school.findUnique({ where: { slug }, select: { id: true, privacyPolicy: true } }) : null;
  if (slug && !school) return NextResponse.json({ error: "Invalid school." }, { status: 404 });
  if (school && !isAuthenticationMethodAvailable(effectivePrivacyPolicy(school.privacyPolicy), "GOOGLE")) {
    return NextResponse.json({ error: "Google sign-in is disabled for this school." }, { status: 403 });
  }
  if (!state.data.androidChallenge && (await auth()).userId) return NextResponse.redirect(GOOGLE_ORIGIN + (slug ? "/" + slug : "/login"));
  const ip = requestIp(request);
  if (ip && !(await consumeRateLimit("google-start:" + (school?.id ?? "universal"), ip, 20, 600000)).allowed) return NextResponse.json({ error: "Try again later." }, { status: 429 });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: GOOGLE_CALLBACK, response_type: "code", scope: "openid email", prompt: "select_account", state: state.data.state, nonce: state.data.nonce, code_challenge: challengeFor(state.data.verifier), code_challenge_method: "S256" }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set(GOOGLE_STATE_COOKIE, seal(state.data, config.signingSecret), { ...GOOGLE_COOKIE_OPTIONS, maxAge: 600 });
  if (!state.data.androidChallenge) response.cookies.set(GOOGLE_TICKET_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(UNIVERSAL_GOOGLE_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(GOOGLE_SWITCH_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(GOOGLE_SELECTION_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
