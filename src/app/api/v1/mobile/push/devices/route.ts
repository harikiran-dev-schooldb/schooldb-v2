import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireMembership } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";

const deviceSchema = z.object({
  installationId: z.string().trim().min(10).max(200),
  appVersion: z.string().trim().max(40).optional(),
  platform: z.enum(["ANDROID", "IOS"]).default("ANDROID"),
});

export async function POST(request: Request) {
  return apiHandler(async () => {
    const membership = await requireMembership();
    const input = await validateBody(request, deviceSchema);
    const device = await prisma.$transaction(async (tx) => {
      const registered = await tx.pushDevice.upsert({
      where: { installationId: input.installationId },
      create: {
        schoolId: membership.schoolId,
        userId: membership.userId,
        installationId: input.installationId,
        appVersion: input.appVersion,
        platform: input.platform,
      },
      update: {
        schoolId: membership.schoolId,
        userId: membership.userId,
        appVersion: input.appVersion,
        platform: input.platform,
        app: "SCHOOLDB",
        enabled: true,
        lastSeenAt: new Date(),
      },
      select: { id: true },
      });
      // Old Support builds stored the Firebase installation ID in fcmToken.
      // Deactivate only the same authenticated owner/school and installation.
      if (input.platform === "ANDROID") {
        await tx.pushDevice.updateMany({
          where: { app: "SCHOOL_SUPPORT", schoolId: membership.schoolId,
            userId: membership.userId, fcmToken: input.installationId },
          data: { enabled: false, fcmToken: null },
        });
      }
      return registered;
    });
    return ApiResponse.success(device, "Push notifications enabled.");
  });
}

export async function DELETE(request: Request) {
  return apiHandler(async () => {
    const membership = await requireMembership();
    const input = await validateBody(request, deviceSchema.pick({ installationId: true }));
    await prisma.pushDevice.updateMany({
      where: { installationId: input.installationId, userId: membership.userId },
      data: { enabled: false, lastSeenAt: new Date() },
    });
    return ApiResponse.success({ disabled: true }, "Push notifications disabled.");
  });
}
