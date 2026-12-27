import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasCommunicationPermission } from "@/features/communication/permissions";
import {
  hashDestination,
  maskDestinationForChannel,
  type ChannelKey,
} from "@/features/communication/privacy";

const addSuppressionSchema = z
  .object({
    channel: z.enum(["EMAIL", "WHATSAPP", "PUSH", "IN_APP", "SMS"]),
    destination: z.string().trim().min(3).max(254),
    reason: z.enum([
      "HARD_BOUNCE",
      "SOFT_BOUNCE",
      "COMPLAINT",
      "UNSUBSCRIBED",
      "MANUAL_BLOCK",
      "PRIVACY_POLICY",
    ]),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "VIEW_COMMUNICATIONS")) {
      throw new ApiError(403, "Communication access required.");
    }
    const suppressions = await prisma.communicationSuppression.findMany({
      where: { OR: [{ schoolId: actor.schoolId }, { schoolId: null }] },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        channel: true,
        destinationMask: true,
        reason: true,
        source: true,
        notes: true,
        active: true,
        updatedAt: true,
      },
    });
    return ApiResponse.success({ suppressions });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (
      !hasCommunicationPermission(actor, "MANAGE_COMMUNICATION_PRIVACY") &&
      !hasCommunicationPermission(actor, "MANAGE_COMMUNICATION_PROVIDERS") &&
      !["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)
    ) {
      throw new ApiError(403, "Administrator permission required.");
    }

    const input = addSuppressionSchema.parse(await request.json());
    const destHash = hashDestination(input.destination);
    const destMask = maskDestinationForChannel(
      input.channel as ChannelKey,
      input.destination,
    );

    const record = await prisma.communicationSuppression.upsert({
      where: {
        schoolId_channel_destinationHash: {
          schoolId: actor.schoolId,
          channel: input.channel,
          destinationHash: destHash,
        },
      },
      create: {
        schoolId: actor.schoolId,
        channel: input.channel,
        destinationHash: destHash,
        destinationMask: destMask,
        reason: input.reason,
        source: "ADMIN_MANUAL",
        notes: input.notes ?? null,
        createdByUserId: actor.userId,
        active: true,
      },
      update: {
        reason: input.reason,
        notes: input.notes ?? null,
        active: true,
      },
      select: {
        id: true,
        channel: true,
        destinationMask: true,
        reason: true,
        active: true,
        updatedAt: true,
      },
    });

    return ApiResponse.success({ suppression: record }, "Suppression entry saved.", 201);
  });
}
