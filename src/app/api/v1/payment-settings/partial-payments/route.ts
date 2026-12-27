import { z } from "zod";

import { PERMISSIONS } from "@/lib/access-control";
import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requirePermission, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const partialPaymentSettingsSchema = z.object({
  schoolSlug: z.string().trim().min(1).max(120),
  allowPartialTermPayments: z.boolean(),
});

export async function GET(request: Request) {
  return apiHandler(async () => {
    const { searchParams } = new URL(request.url);
    const schoolSlug = searchParams.get("schoolSlug")?.trim() || undefined;
    const membership = await requirePermission(PERMISSIONS.FEE_READ, schoolSlug);
    const school = await prisma.school.findUnique({
      where: { id: membership.schoolId },
      select: { allowPartialTermPayments: true },
    });

    return ApiResponse.success({
      allowPartialTermPayments: Boolean(school?.allowPartialTermPayments),
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const input = partialPaymentSettingsSchema.parse(await request.json());
    const membership = await requireRole(
      ["SUPER_ADMIN", "SCHOOL_ADMIN"],
      input.schoolSlug,
    );

    const school = await prisma.school.update({
      where: { id: membership.schoolId },
      data: {
        allowPartialTermPayments: input.allowPartialTermPayments,
      },
      select: {
        allowPartialTermPayments: true,
      },
    });

    await recordAuditLog({
      actor: membership,
      module: "FEES",
      action: "UPDATE",
      entityType: "SCHOOL_PAYMENT_POLICY",
      entityId: membership.schoolId,
      summary: school.allowPartialTermPayments
        ? "Enabled partial term payments (remarks required)."
        : "Disabled partial term payments (full term balance required).",
      metadata: {
        allowPartialTermPayments: school.allowPartialTermPayments,
      },
    });

    return ApiResponse.success(
      school,
      school.allowPartialTermPayments
        ? "Partial term payments enabled. Remarks are required for partial payments."
        : "Partial term payments disabled. Full term balance is now required.",
    );
  });
}
