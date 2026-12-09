import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { GOOGLE_COOKIE_OPTIONS, GOOGLE_ORIGIN, GOOGLE_TICKET_COOKIE, googleConfig, ticketSchema, unseal } from "@/features/auth/google-login";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const config = googleConfig();
  if (!config || request.nextUrl.origin !== GOOGLE_ORIGIN || request.headers.get("origin") !== GOOGLE_ORIGIN) return NextResponse.json({ error: "Google sign-in unavailable." }, { status: 403 });
  const ticket = ticketSchema.safeParse(unseal(request.cookies.get(GOOGLE_TICKET_COOKIE)?.value, config.signingSecret));
  const body = await request.json().catch(() => null);
  const allowed = ticket.success && ticket.data.expires > Date.now() && ticket.data.schoolSlug === body?.schoolSlug && !(await auth()).userId;
  const response = allowed && ticket.success
    ? NextResponse.json({ token: ticket.data.ticket, role: ticket.data.role })
    : NextResponse.json({ error: "Google sign-in expired. Try again." }, { status: 401 });
  response.cookies.set(GOOGLE_TICKET_COOKIE, "", { ...GOOGLE_COOKIE_OPTIONS, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
