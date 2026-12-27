import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hashDestination, maskEmail } from "@/features/communication/privacy";
import {
  canAdvanceDeliveryStatus,
  mapEmailWebhookEventType,
  verifyHmacWebhookSignature,
  type DeliveryStatusValue,
} from "@/features/communication/webhook-security";

export async function POST(request: Request) {
  return apiHandler(async () => {
    const rawBody = await request.text();
    const signatureHeader =
      request.headers.get("x-communication-signature") ??
      request.headers.get("svix-signature");
    const timestampHeader =
      request.headers.get("x-communication-timestamp") ??
      request.headers.get("svix-timestamp");

    const verification = verifyHmacWebhookSignature({
      rawBody,
      secret: process.env.COMMUNICATION_EMAIL_WEBHOOK_SECRET,
      signatureHeader,
      timestampHeader,
    });
    if (!verification.valid) {
      throw new ApiError(401, verification.reason ?? "Invalid webhook signature.");
    }

    let payload: {
      type?: string;
      data?: {
        email_id?: string;
        to?: string[] | string;
        reason?: string;
      };
    };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      throw new ApiError(400, "Invalid webhook JSON body.");
    }

    const mapped = mapEmailWebhookEventType(payload.type ?? "");
    const providerMessageId =
      typeof payload.data?.email_id === "string" ? payload.data.email_id : null;
    if (!mapped.status || !providerMessageId) {
      return ApiResponse.success({ processed: false, ignored: true });
    }

    const attempt = await prisma.communicationDeliveryAttempt.findFirst({
      where: { providerMessageId },
      include: { recipient: true },
    });
    if (!attempt) {
      return ApiResponse.success({ processed: false, matched: false });
    }

    const now = new Date();
    const currentStatus = attempt.recipient.status as DeliveryStatusValue;
    const shouldAdvance = canAdvanceDeliveryStatus(currentStatus, mapped.status);

    await prisma.$transaction(async (tx) => {
      await tx.communicationDeliveryAttempt.update({
        where: { id: attempt.id },
        data: {
          webhookSyncedAt: now,
          ...(shouldAdvance ? { status: mapped.status! } : {}),
        },
      });

      if (shouldAdvance) {
        await tx.communicationRecipient.update({
          where: { id: attempt.recipientId },
          data: {
            status: mapped.status!,
            ...(mapped.status === "DELIVERED" ? { deliveredAt: now } : {}),
          },
        });
      }

      if (mapped.suppressReason) {
        const recipients = Array.isArray(payload.data?.to)
          ? payload.data.to
          : typeof payload.data?.to === "string"
            ? [payload.data.to]
            : [];
        for (const address of recipients) {
          const destHash = hashDestination(address);
          await tx.communicationSuppression.upsert({
            where: {
              schoolId_channel_destinationHash: {
                schoolId: attempt.schoolId,
                channel: "EMAIL",
                destinationHash: destHash,
              },
            },
            create: {
              schoolId: attempt.schoolId,
              channel: "EMAIL",
              destinationHash: destHash,
              destinationMask: maskEmail(address),
              reason: mapped.suppressReason,
              source: "EMAIL_WEBHOOK",
              notes: payload.data?.reason?.slice(0, 500) ?? null,
            },
            update: {
              active: true,
              reason: mapped.suppressReason,
            },
          });
        }
      }
    });

    return ApiResponse.success({
      processed: true,
      advanced: shouldAdvance,
      status: mapped.status,
      suppressed: Boolean(mapped.suppressReason),
    });
  });
}
