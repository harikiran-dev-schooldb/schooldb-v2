import { NextRequest, NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { GOOGLE_COOKIE_OPTIONS, GOOGLE_ORIGIN, GOOGLE_TICKET_COOKIE, googleConfig, ticketSchema, unseal } from "@/features/auth/google-login";
import { androidGoogleRedeem, redeemAndroidGoogleHandoff } from "@/features/auth/google-android-handoff";
import { effectivePrivacyPolicy, isAuthenticationMethodAvailable } from "@/features/privacy/privacy-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const config = googleConfig();
  if (!config || request.nextUrl.origin !== GOOGLE_ORIGIN) return NextResponse.json({ error: "Google sign-in unavailable." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (body?.client === "android") {
    if (request.headers.has("origin")) return NextResponse.json({ error: "Google sign-in unavailable." }, { status: 403 });
    const input = androidGoogleRedeem.safeParse(body);
    const headers = { "Cache-Control": "no-store" };
    const expired = () => NextResponse.json({ error: "Google sign-in expired. Try again." }, { status: 401, headers });
    if (!input.success) return expired();
    const handoff = redeemAndroidGoogleHandoff(input.data, config.signingSecret);
    if (!handoff) return expired();
    try {
      const membership = await prisma.membership.findFirst({
        where: { userId: handoff.userId, isActive: true, school: { slug: input.data.schoolSlug } },
        select: { role: true, user: { select: { clerkUserId: true } }, school: { select: { privacyPolicy: true } } },
      });
      if (!membership || !isAuthenticationMethodAvailable(effectivePrivacyPolicy(membership.school.privacyPolicy), "GOOGLE")) return expired();
      // Like mobile OTP, set the verified school context for the native session.
      const client = await clerkClient();
      await client.users.updateUserMetadata(membership.user.clerkUserId, {
        publicMetadata: { schoolSlug: input.data.schoolSlug, role: membership.role },
      });
      return NextResponse.json({ token: handoff.ticket }, { headers });
    } catch {
      return NextResponse.json({ error: "Google sign-in is temporarily unavailable." }, { status: 503, headers });
    }
  }
  if (request.headers.get("origin") !== GOOGLE_ORIGIN) return NextResponse.json({ error: "Google sign-in unavailable." }, { status: 403 });
  const ticket = ticketSchema.safeParse(unseal(request.cookies.get(GOOGLE_TICKET_COOKIE)?.value, config.signingSecret));
  const allowed = ticket.success && ticket.data.expires > Date.now() && ticket.data.schoolSlug === body?.schoolSlug && !(await auth()).userId;
  const response = allowed && ticket.success
    ? NextResponse.json({ token: ticket.data.ticket, role: ticket.data.role })
    : NextResponse.json({ error: "Google sign-in expired. Try again." }, { status: 401 });
  response.cookies.set(GOOGLE_TICKET_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
