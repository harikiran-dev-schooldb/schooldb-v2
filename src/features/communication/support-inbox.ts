import { prisma } from "@/lib/prisma";

import { hashDestination, maskEmail } from "./privacy";
import {
  estimateInboundSpamScore,
  shouldIgnoreInboundEmail,
} from "./support-inbox-rules";

export { estimateInboundSpamScore, shouldIgnoreInboundEmail };

/**
 * Duplicate-safe inbound email ingestion linked to SchoolDB's existing
 * SupportTicket infrastructure.
 */
export async function ingestSupportEmail(input: {
  schoolId: string;
  provider: "GOOGLE_GMAIL_API" | "RESEND" | "AWS_SES" | "GOOGLE_SMTP_RELAY";
  externalThreadId: string;
  rfcMessageId: string;
  senderEmail: string;
  senderName?: string | null;
  subject: string;
  bodyText: string;
}) {
  const loopCheck = shouldIgnoreInboundEmail(input.senderEmail);
  if (loopCheck.ignore) {
    return { ingested: false, ignored: true, reason: loopCheck.reason };
  }

  const senderHash = hashDestination(input.senderEmail);
  const senderMask = maskEmail(input.senderEmail);
  const spamScore = estimateInboundSpamScore(input.subject, input.bodyText);

  // Dedupe exact thread + message ID.
  const existingThread = await prisma.emailThread.findUnique({
    where: {
      provider_externalThreadId: {
        provider: input.provider,
        externalThreadId: input.externalThreadId,
      },
    },
  });

  if (existingThread && existingThread.lastMessageId === input.rfcMessageId) {
    return {
      ingested: false,
      duplicate: true,
      threadId: existingThread.id,
      supportTicketId: existingThread.supportTicketId,
    };
  }

  // Match authorised user strictly inside the target tenant.
  const matchedUser = await prisma.membership.findFirst({
    where: {
      schoolId: input.schoolId,
      isActive: true,
      user: { email: { equals: input.senderEmail.trim(), mode: "insensitive" } },
    },
    select: { userId: true, role: true },
  });

  const needsReview = !matchedUser || spamScore >= 50;

  if (existingThread) {
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.emailThread.update({
        where: { id: existingThread.id },
        data: {
          lastMessageId: input.rfcMessageId,
          lastInboundAt: new Date(),
          messageCount: { increment: 1 },
          spamScore: Math.max(existingThread.spamScore, spamScore),
          needsReview: existingThread.needsReview || needsReview,
        },
      });
      if (existingThread.supportTicketId && matchedUser && spamScore < 70) {
        await tx.supportTicketMessage.create({
          data: {
            schoolId: input.schoolId,
            ticketId: existingThread.supportTicketId,
            authorId: matchedUser.userId,
            body: input.bodyText.slice(0, 8000),
            isInternal: false,
          },
        });
      }
      return next;
    });
    return {
      ingested: true,
      duplicate: false,
      threadId: updated.id,
      supportTicketId: updated.supportTicketId,
      needsReview: updated.needsReview,
    };
  }

  const created = await prisma.$transaction(async (tx) => {
    let supportTicketId: string | null = null;
    if (spamScore < 70) {
      const ticketNo = `EML-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
      const ticket = await tx.supportTicket.create({
        data: {
          schoolId: input.schoolId,
          ticketNo,
          subject: input.subject.slice(0, 200) || "Email support enquiry",
          description: input.bodyText.slice(0, 5000),
          type: "GENERAL",
          source: "EMAIL",
          status: "OPEN",
          priority: "NORMAL",
          parentName: input.senderName?.slice(0, 120) || senderMask,
          createdById: matchedUser?.userId ?? null,
        },
        select: { id: true },
      });
      supportTicketId = ticket.id;
    }

    const thread = await tx.emailThread.create({
      data: {
        schoolId: input.schoolId,
        provider: input.provider,
        externalThreadId: input.externalThreadId,
        lastMessageId: input.rfcMessageId,
        subject: input.subject.slice(0, 240) || "(No subject)",
        senderEmailHash: senderHash,
        senderEmailMask: senderMask,
        supportTicketId,
        status: spamScore >= 70 ? "SPAM_QUARANTINED" : "OPEN",
        spamScore,
        needsReview,
      },
    });

    await tx.communicationAuditLog.create({
      data: {
        schoolId: input.schoolId,
        action: spamScore >= 70 ? "INBOUND_EMAIL_QUARANTINED" : "INBOUND_EMAIL_INGESTED",
        entityType: "EmailThread",
        entityId: thread.id,
        summary: needsReview
          ? "Inbound email ingested for manual sender review."
          : "Inbound email linked to a support ticket.",
        metadata: { spamScore, hasSupportTicket: Boolean(supportTicketId) },
      },
    });

    return thread;
  });

  return {
    ingested: true,
    duplicate: false,
    threadId: created.id,
    supportTicketId: created.supportTicketId,
    needsReview: created.needsReview,
  };
}
