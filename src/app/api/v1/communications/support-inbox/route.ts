import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasCommunicationPermission } from "@/features/communication/permissions";
import { ingestSupportEmail } from "@/features/communication/support-inbox";

const ingestSchema = z
  .object({
    provider: z
      .enum(["GOOGLE_GMAIL_API", "RESEND", "AWS_SES", "GOOGLE_SMTP_RELAY"])
      .default("GOOGLE_GMAIL_API"),
    externalThreadId: z.string().trim().min(3).max(200),
    rfcMessageId: z.string().trim().min(3).max(240),
    senderEmail: z.string().trim().email().max(254),
    senderName: z.string().trim().max(120).optional(),
    subject: z.string().trim().min(1).max(240),
    bodyText: z.string().trim().min(1).max(10_000),
  })
  .strict();

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "MANAGE_SUPPORT_INBOX")) {
      throw new ApiError(403, "Support inbox access required.");
    }

    const threads = await prisma.emailThread.findMany({
      where: { schoolId: actor.schoolId },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        provider: true,
        subject: true,
        senderEmailMask: true,
        supportTicketId: true,
        status: true,
        spamScore: true,
        needsReview: true,
        messageCount: true,
        lastInboundAt: true,
        lastOutboundAt: true,
      },
    });
    return ApiResponse.success({ threads });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "MANAGE_SUPPORT_INBOX")) {
      throw new ApiError(403, "Support inbox management permission required.");
    }

    const input = ingestSchema.parse(await request.json());
    const result = await ingestSupportEmail({
      schoolId: actor.schoolId,
      ...input,
    });
    return ApiResponse.success(result, "Inbound email processed.");
  });
}
