import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import {
  enqueueCommunicationMessage,
  type EnqueueRecipientInput,
} from "@/features/communication/engine";
import { hasCommunicationPermission } from "@/features/communication/permissions";
import type { ChannelKey } from "@/features/communication/privacy";

const composeSchema = z
  .object({
    subject: z.string().trim().min(2).max(240),
    bodyText: z.string().trim().min(2).max(10_000),
    category: z.string().trim().min(2).max(48).default("GENERAL"),
    channels: z
      .array(z.enum(["EMAIL", "WHATSAPP", "PUSH", "IN_APP", "SMS"]))
      .min(1)
      .max(5),
    fallbackChannels: z
      .array(z.enum(["EMAIL", "WHATSAPP", "PUSH", "IN_APP", "SMS"]))
      .max(5)
      .optional(),
    senderEmail: z.string().email().optional(),
    audienceType: z.enum([
      "SCHOOL",
      "CLASS",
      "SECTION",
      "TEACHERS",
      "NON_TEACHING_STAFF",
      "PARENTS",
      "STUDENTS",
      "TEST_SELF",
    ]),
    targetId: z.string().max(120).optional(),
    containsSensitive: z.boolean().optional().default(false),
    hasAuthenticatedLinkOnly: z.boolean().optional().default(false),
    scheduledAt: z.string().datetime().optional(),
    confirmBulk: z.boolean().optional().default(false),
    idempotencyKey: z.string().trim().min(6).max(200).optional(),
  })
  .strict();

export async function GET(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "VIEW_COMMUNICATIONS")) {
      throw new ApiError(403, "Communication access required.");
    }
    const statusFilter = new URL(request.url).searchParams.get("status");
    const messages = await prisma.communicationMessage.findMany({
      where: {
        schoolId: actor.schoolId,
        ...(statusFilter && statusFilter !== "ALL"
          ? { status: statusFilter as never }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        subject: true,
        category: true,
        eventType: true,
        status: true,
        channels: true,
        audienceSummary: true,
        privacyModeAtQueue: true,
        recipientCount: true,
        acceptedCount: true,
        deliveredCount: true,
        failedCount: true,
        suppressedCount: true,
        scheduledAt: true,
        isTest: true,
        createdAt: true,
      },
    });
    return ApiResponse.success({ messages });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "SEND_COMMUNICATIONS")) {
      throw new ApiError(403, "Permission required to send communications.");
    }

    const input = composeSchema.parse(await request.json());
    const isBulk = input.audienceType !== "TEST_SELF";
    if (isBulk && !hasCommunicationPermission(actor, "SEND_BULK_COMMUNICATIONS")) {
      throw new ApiError(403, "Permission required for bulk communications.");
    }
    if (isBulk && !input.confirmBulk) {
      throw new ApiError(
        400,
        "Please confirm bulk delivery after reviewing recipient preview.",
      );
    }

    let recipients: EnqueueRecipientInput[] = [];
    let audienceSummary = "Test message to current user";

    if (input.audienceType === "TEST_SELF") {
      recipients = [
        {
          userId: actor.userId,
          recipientRole: actor.role,
          displayName: actor.user.firstName || actor.user.email || "Admin",
          email: actor.user.email,
        },
      ];
    } else if (input.audienceType === "TEACHERS") {
      const members = await prisma.membership.findMany({
        where: { schoolId: actor.schoolId, isActive: true, role: "TEACHER" },
        include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
        take: 1000,
      });
      recipients = members.map((m) => ({
        userId: m.userId,
        recipientRole: m.role,
        displayName: [m.user.firstName, m.user.lastName].filter(Boolean).join(" ") || "Teacher",
        email: m.user.email,
      }));
      audienceSummary = `Teachers (${recipients.length})`;
    } else if (input.audienceType === "NON_TEACHING_STAFF") {
      const members = await prisma.membership.findMany({
        where: {
          schoolId: actor.schoolId,
          isActive: true,
          role: { in: ["SCHOOL_ADMIN", "ACCOUNTANT", "RECEPTIONIST"] },
        },
        include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
        take: 500,
      });
      recipients = members.map((m) => ({
        userId: m.userId,
        recipientRole: m.role,
        displayName: [m.user.firstName, m.user.lastName].filter(Boolean).join(" ") || "Staff",
        email: m.user.email,
      }));
      audienceSummary = `Non-teaching staff (${recipients.length})`;
    } else if (input.audienceType === "PARENTS") {
      const links = await prisma.parentStudentLink.findMany({
        where: { schoolId: actor.schoolId, active: true, student: { schoolId: actor.schoolId, status: "ACTIVE" } },
        include: {
          parentUser: { select: { id: true, email: true, firstName: true, lastName: true } },
          student: { select: { id: true, fatherPhone: true, motherPhone: true, guardianPhone: true } },
        },
        take: 5000,
      });
      recipients = links.map((link) => ({
        userId: link.parentUserId,
        studentId: link.studentId,
        recipientRole: "PARENT",
        displayName:
          [link.parentUser.firstName, link.parentUser.lastName].filter(Boolean).join(" ") || "Parent",
        email: link.parentUser.email,
        phone: link.student.fatherPhone || link.student.motherPhone || link.student.guardianPhone,
      }));
      audienceSummary = `Parents & guardians (${recipients.length} links)`;
    } else {
      const members = await prisma.membership.findMany({
        where: {
          schoolId: actor.schoolId,
          isActive: true,
          ...(input.audienceType === "STUDENTS" ? { role: "STUDENT" } : {}),
        },
        include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
        take: 5000,
      });
      recipients = members.map((m) => ({
        userId: m.userId,
        recipientRole: m.role,
        displayName: [m.user.firstName, m.user.lastName].filter(Boolean).join(" ") || "User",
        email: m.user.email,
      }));
      audienceSummary = `${input.audienceType} (${recipients.length})`;
    }

    const result = await enqueueCommunicationMessage({
      schoolId: actor.schoolId,
      idempotencyKey:
        input.idempotencyKey ??
        `manual:${actor.schoolId}:${actor.userId}:${Date.now()}`,
      category: input.category,
      subject: input.subject,
      bodyText: input.bodyText,
      channels: input.channels as ChannelKey[],
      fallbackChannels: input.fallbackChannels as ChannelKey[] | undefined,
      senderEmail: input.senderEmail ?? null,
      audienceSummary,
      containsSensitive: input.containsSensitive,
      hasAuthenticatedLinkOnly: input.hasAuthenticatedLinkOnly,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      isTest: input.audienceType === "TEST_SELF",
      createdByUserId: actor.userId,
      recipients,
    });

    return ApiResponse.success(
      result,
      result.duplicate
        ? "Message already queued (idempotency key matched)."
        : "Message queued for durable asynchronous delivery.",
      201,
    );
  });
}
