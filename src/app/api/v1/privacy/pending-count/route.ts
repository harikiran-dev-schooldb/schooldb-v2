import { NextRequest, NextResponse } from "next/server";

import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy";
import { requireMembership } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const schoolSlug = request.nextUrl.searchParams.get("schoolSlug") ?? undefined;
    const actor = await requireMembership(schoolSlug);
    if (!canManageSchoolPrivacy(actor)) {
      return NextResponse.json({ count: 0 }, { headers: { "Cache-Control": "no-store" } });
    }
    const now = new Date();
    const [access, reveals, changes] = await Promise.all([
      prisma.contactAccessRequest.count({ where: { schoolId: actor.schoolId, status: "PENDING" } }).catch(() => 0),
      prisma.contactRevealRequest.count({ where: { schoolId: actor.schoolId, status: "PENDING", expiresAt: { gt: now } } }).catch(() => 0),
      prisma.contactChangeRequest.count({ where: { schoolId: actor.schoolId, status: "PENDING" } }).catch(() => 0),
    ]);
    return NextResponse.json(
      { count: access + reveals + changes },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ count: 0 }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
}
