import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const onlineGatewaysSettingsSchema = z.object({
  schoolSlug: z.string().trim().min(1).max(120),
  cashfreeEnabled: z.boolean(),
  easebuzzEnabled: z.boolean(),
});

export async function POST(request: Request) {
  return apiHandler(async () => {
    const input = onlineGatewaysSettingsSchema.parse(await request.json());
    const membership = await requireRoleStrict(["SUPER_ADMIN"], input.schoolSlug);

    const school = await prisma.school.update({
      where: { id: membership.schoolId },
      data: {
        cashfreeEnabled: input.cashfreeEnabled,
        easebuzzEnabled: input.easebuzzEnabled,
      },
      select: {
        cashfreeEnabled: true,
        easebuzzEnabled: true,
      },
    });

    return ApiResponse.success(school, "Online payment gateway settings saved.");
  });
}
