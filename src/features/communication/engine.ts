import { readSchoolBrandColors, schoolBrandPalette } from "@/lib/school-brand-palette";
import { deliverAnnouncementPushDurably } from "@/features/notifications/push-queue";
import { queueAutomatedWhatsappAlert } from "@/features/whatsapp/service";
import { contactPrivacyEnforced } from "@/features/contact-access/enforcement";
import { prisma } from "@/lib/prisma";

import { getCommunicationFeatureFlags } from "./constants";
import {
  canSendVerifiedPaymentSuccess,
  hashDestination,
  maskDestinationForChannel,
  redactCommunicationLogPayload,
  resolveAllowedChannelsWithFallback,
  type ChannelKey,
  type PrivacyMode,
} from "./privacy";
import { sendEmailViaConfiguredProvider } from "./providers";
import { renderBrandedEmail } from "./templates";

const RETRY_DELAYS_MS = [2 * 60_000, 10 * 60_000, 30 * 60_000] as const;

export function currentPeriodMonth(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  })
    .format(date)
    .slice(0, 7);
}

async function getSchoolPrivacyState(schoolId: string): Promise<{
  mode: PrivacyMode;
  contactEnforced: boolean;
}> {
  const [policy, contactEnforced] = await Promise.all([
    prisma.schoolPrivacyPolicy.findUnique({
      where: { schoolId },
      select: { mode: true },
    }),
    contactPrivacyEnforced(schoolId),
  ]);
  return {
    mode: (policy?.mode as PrivacyMode | undefined) ?? "STANDARD",
    contactEnforced,
  };
}

export type EnqueueRecipientInput = {
  userId?: string;
  studentId?: string;
  recipientRole?: string;
  displayName: string;
  email?: string | null;
  phone?: string | null;
  language?: string;
};

export async function recordCommunicationEvent(input: {
  schoolId: string;
  academicYearId?: string | null;
  eventType: string;
  sourceType: string;
  sourceId: string;
  idempotencyKey: string;
  payload?: Record<string, unknown>;
  /** For payment success events, caller must pass verified gateway status. */
  paymentVerification?: {
    gatewayStatus: string | null | undefined;
    verified: boolean;
    paymentPosted?: boolean;
  };
}) {
  if (input.eventType === "FEE_PAYMENT_CONFIRMED") {
    const check = canSendVerifiedPaymentSuccess(
      input.paymentVerification ?? { gatewayStatus: null, verified: false },
    );
    if (!check.allowed) {
      return {
        recorded: false,
        blocked: true,
        reason: check.reason ?? "Payment verification failed.",
      };
    }
  }

  const sanitizedPayload = input.payload
    ? redactCommunicationLogPayload(input.payload)
    : undefined;

  try {
    const event = await prisma.communicationEvent.create({
      data: {
        schoolId: input.schoolId,
        academicYearId: input.academicYearId ?? null,
        eventType: input.eventType,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        idempotencyKey: input.idempotencyKey,
        payload: sanitizedPayload ? (sanitizedPayload as object) : undefined,
        status: "PENDING",
      },
    });
    return { recorded: true, duplicate: false, eventId: event.id };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      const existing = await prisma.communicationEvent.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { id: true },
      });
      return { recorded: false, duplicate: true, eventId: existing?.id ?? null };
    }
    throw error;
  }
}

export async function enqueueCommunicationMessage(input: {
  schoolId: string;
  academicYearId?: string | null;
  idempotencyKey: string;
  category: string;
  eventType?: string | null;
  sourceType?: string | null;
  sourceId?: string | null;
  templateId?: string | null;
  subject: string;
  bodyText: string;
  channels: ChannelKey[];
  fallbackChannels?: ChannelKey[];
  senderEmail?: string | null;
  audienceSummary: string;
  audienceFilter?: Record<string, unknown>;
  containsSensitive?: boolean;
  hasAuthenticatedLinkOnly?: boolean;
  scheduledAt?: Date | null;
  requiresApproval?: boolean;
  isTest?: boolean;
  createdByUserId: string;
  recipients: EnqueueRecipientInput[];
}) {
  const existing = await prisma.communicationMessage.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true, status: true, recipientCount: true, suppressedCount: true },
  });
  if (existing) {
    return { duplicate: true, message: existing };
  }

  const flags = getCommunicationFeatureFlags();
  const privacy = await getSchoolPrivacyState(input.schoolId);
  const channelResolution = resolveAllowedChannelsWithFallback({
    privacyMode: privacy.mode,
    preferredChannels: input.channels,
    fallbackChannels: input.fallbackChannels,
    containsSensitiveStudentData: input.containsSensitive ?? false,
    hasAuthenticatedLinkOnly: input.hasAuthenticatedLinkOnly ?? false,
    contactPrivacyEnforced: privacy.contactEnforced,
    smsEnabled: flags.smsEnabled,
  });

  const periodMonth = currentPeriodMonth();
  const quota = await prisma.communicationQuota.findUnique({
    where: { schoolId: input.schoolId },
  });
  const usageRows = await prisma.communicationUsage.findMany({
    where: { schoolId: input.schoolId, periodMonth },
  });
  const usedEmail = usageRows.find((r) => r.channel === "EMAIL")?.sentCount ?? 0;
  const usedWhatsapp = usageRows.find((r) => r.channel === "WHATSAPP")?.sentCount ?? 0;

  // Deduplicate recipients per resolved primary channel.
  const primaryChannel = channelResolution.allowed[0] ?? "IN_APP";
  const deduped = new Map<string, EnqueueRecipientInput & { destHash: string; destMask: string }>();
  for (const recipient of input.recipients) {
    const rawDest =
      primaryChannel === "EMAIL"
        ? recipient.email
        : primaryChannel === "WHATSAPP" || primaryChannel === "SMS"
          ? recipient.phone
          : recipient.userId ?? recipient.studentId;
    if (!rawDest) continue;
    const destHash = hashDestination(rawDest);
    if (deduped.has(destHash)) continue;
    deduped.set(destHash, {
      ...recipient,
      destHash,
      destMask: maskDestinationForChannel(primaryChannel, rawDest),
    });
  }

  const hashes = [...deduped.keys()];
  const suppressions =
    hashes.length > 0
      ? await prisma.communicationSuppression.findMany({
          where: {
            active: true,
            channel: primaryChannel,
            destinationHash: { in: hashes },
            OR: [{ schoolId: input.schoolId }, { schoolId: null }],
          },
          select: { destinationHash: true },
        })
      : [];
  const suppressedHashes = new Set(suppressions.map((s) => s.destinationHash));

  const quotaExceeded =
    (primaryChannel === "EMAIL" &&
      quota &&
      quota.monthlyEmailLimit > 0 &&
      usedEmail + deduped.size > quota.monthlyEmailLimit) ||
    (primaryChannel === "WHATSAPP" &&
      quota &&
      quota.monthlyWhatsappLimit > 0 &&
      usedWhatsapp + deduped.size > quota.monthlyWhatsappLimit);

  if (quotaExceeded && !input.isTest) {
    throw new Error(`Monthly ${primaryChannel} quota exceeded for this school.`);
  }

  const status = input.requiresApproval
    ? "PENDING_APPROVAL"
    : channelResolution.allowed.length === 0
      ? "SUPPRESSED"
      : input.scheduledAt && input.scheduledAt > new Date()
        ? "SCHEDULED"
        : "QUEUED";

  const recipientRows = [...deduped.values()].map((recipient) => {
    const isSuppressed =
      suppressedHashes.has(recipient.destHash) ||
      channelResolution.allowed.length === 0;
    return {
      schoolId: input.schoolId,
      userId: recipient.userId ?? null,
      studentId: recipient.studentId ?? null,
      recipientRole: recipient.recipientRole ?? null,
      displayName: recipient.displayName.slice(0, 160),
      destinationMasked: recipient.destMask,
      destinationHash: recipient.destHash,
      preferredChannel: input.channels[0] ?? primaryChannel,
      resolvedChannel: primaryChannel,
      language: recipient.language ?? "en",
      status: isSuppressed ? ("SUPPRESSED" as const) : ("QUEUED" as const),
      nextAttemptAt: input.scheduledAt ?? new Date(),
      lastError: isSuppressed
        ? channelResolution.allowed.length === 0
          ? channelResolution.blocked.map((b) => b.reason).join("; ").slice(0, 500)
          : "Recipient is on the suppression list."
        : null,
    };
  });

  const suppressedCount = recipientRows.filter((r) => r.status === "SUPPRESSED").length;

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.communicationMessage.create({
      data: {
        schoolId: input.schoolId,
        academicYearId: input.academicYearId ?? null,
        idempotencyKey: input.idempotencyKey,
        category: input.category,
        eventType: input.eventType ?? null,
        sourceType: input.sourceType ?? null,
        sourceId: input.sourceId ?? null,
        templateId: input.templateId ?? null,
        subject: input.subject.slice(0, 240),
        bodyPreview: input.bodyText.slice(0, 500),
        bodyText: input.containsSensitive ? null : input.bodyText,
        channels: channelResolution.allowed,
        fallbackChannels: input.fallbackChannels ?? [],
        senderEmail: input.senderEmail ?? null,
        audienceSummary: input.audienceSummary.slice(0, 240),
        audienceFilter: input.audienceFilter ? (input.audienceFilter as object) : undefined,
        privacyModeAtQueue: privacy.mode,
        containsSensitive: input.containsSensitive ?? false,
        status,
        scheduledAt: input.scheduledAt ?? null,
        requiresApproval: input.requiresApproval ?? false,
        recipientCount: recipientRows.length,
        suppressedCount,
        isTest: input.isTest ?? false,
        createdByUserId: input.createdByUserId,
      },
    });

    if (recipientRows.length > 0) {
      await tx.communicationRecipient.createMany({
        data: recipientRows.map((row) => ({ ...row, messageId: created.id })),
      });
    }

    await tx.communicationAuditLog.create({
      data: {
        schoolId: input.schoolId,
        actorUserId: input.createdByUserId,
        action: input.isTest ? "TEST_MESSAGE_QUEUED" : "MESSAGE_QUEUED",
        entityType: "CommunicationMessage",
        entityId: created.id,
        summary: `Queued ${recipientRows.length} recipient(s) via ${channelResolution.allowed.join(", ") || "NONE (blocked by privacy)"}.`,
        metadata: {
          privacyMode: privacy.mode,
          blockedChannels: channelResolution.blocked,
          suppressedCount,
        },
      },
    });

    return created;
  });

  return {
    duplicate: false,
    message,
    blockedChannels: channelResolution.blocked,
  };
}

async function bumpUsage(
  schoolId: string,
  channel: ChannelKey,
  delta: { sent?: number; accepted?: number; delivered?: number; failed?: number; costMicros?: bigint },
) {
  const periodMonth = currentPeriodMonth();
  await prisma.communicationUsage.upsert({
    where: { schoolId_periodMonth_channel: { schoolId, periodMonth, channel } },
    create: {
      schoolId,
      periodMonth,
      channel,
      sentCount: delta.sent ?? 0,
      acceptedCount: delta.accepted ?? 0,
      deliveredCount: delta.delivered ?? 0,
      failedCount: delta.failed ?? 0,
      costMicros: delta.costMicros ?? BigInt(0),
    },
    update: {
      sentCount: { increment: delta.sent ?? 0 },
      acceptedCount: { increment: delta.accepted ?? 0 },
      deliveredCount: { increment: delta.delivered ?? 0 },
      failedCount: { increment: delta.failed ?? 0 },
      costMicros: { increment: delta.costMicros ?? BigInt(0) },
    },
  });
}

/**
 * Durable batch processor intended for /api/cron/communications.
 * - Atomically claims queued recipients.
 * - Never blindly retries ambiguous provider outcomes.
 * - Enforces suppression & privacy again right before dispatch.
 */
export async function processQueuedCommunications(limit = 50) {
  const now = new Date();
  const candidates = await prisma.communicationRecipient.findMany({
    where: {
      status: "QUEUED",
      ambiguousOutcome: false,
      requiresManualCheck: false,
      nextAttemptAt: { lte: now },
      message: { status: { in: ["QUEUED", "SCHEDULED", "PROCESSING"] } },
    },
    include: {
      message: { include: { school: { select: { name: true, logo: true, administrationProfile: { select: { profile: true } } } } } },
    },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
  });

  let processed = 0;
  let accepted = 0;
  let failed = 0;
  let deadLetter = 0;
  let suppressed = 0;

  for (const recipient of candidates) {
    const claimed = await prisma.communicationRecipient.updateMany({
      where: {
        id: recipient.id,
        status: "QUEUED",
        attempts: recipient.attempts,
        ambiguousOutcome: false,
      },
      data: {
        status: "PROCESSING",
        attempts: { increment: 1 },
      },
    });
    if (claimed.count !== 1) continue;
    processed += 1;

    const attemptNumber = recipient.attempts + 1;
    const msg = recipient.message;
    const channel = recipient.resolvedChannel as ChannelKey;

    try {
      // Re-check live privacy policy right before dispatch.
      const privacy = await getSchoolPrivacyState(recipient.schoolId);
      const allowed = resolveAllowedChannelsWithFallback({
        privacyMode: privacy.mode,
        preferredChannels: [channel],
        containsSensitiveStudentData: msg.containsSensitive,
        contactPrivacyEnforced: privacy.contactEnforced,
        smsEnabled: getCommunicationFeatureFlags().smsEnabled,
      });

      if (allowed.allowed.length === 0) {
        suppressed += 1;
        await prisma.communicationRecipient.update({
          where: { id: recipient.id },
          data: {
            status: "SUPPRESSED",
            lastError: allowed.blocked.map((b) => b.reason).join("; ").slice(0, 500),
          },
        });
        continue;
      }

      // Re-check suppression list right before dispatch.
      if (recipient.destinationHash) {
        const hit = await prisma.communicationSuppression.findFirst({
          where: {
            active: true,
            channel,
            destinationHash: recipient.destinationHash,
            OR: [{ schoolId: recipient.schoolId }, { schoolId: null }],
          },
          select: { id: true },
        });
        if (hit) {
          suppressed += 1;
          await prisma.communicationRecipient.update({
            where: { id: recipient.id },
            data: { status: "SUPPRESSED", lastError: "Suppressed before delivery." },
          });
          continue;
        }
      }

      if (channel === "IN_APP" || channel === "PUSH") {
        const dedupeKey = `comm:${msg.id}:${recipient.id}`;
        const announcement = await prisma.announcement.upsert({
          where: { dedupeKey },
          update: {},
          create: {
            schoolId: recipient.schoolId,
            title: msg.subject ?? "School notification",
            body: msg.bodyText ?? msg.bodyPreview ?? "Open SchoolDB to view this update.",
            category: msg.category,
            priority: "NORMAL",
            targetType: recipient.studentId ? "STUDENT" : recipient.userId ? "ADMIN" : "SCHOOL",
            targetId: recipient.studentId ?? recipient.userId ?? null,
            targetLabel: recipient.displayName ?? "School community",
            sourceType: "COMMUNICATION_CENTRE",
            sourceId: msg.id,
            dedupeKey,
            createdBy: msg.createdByUserId,
            publishedAt: now,
          },
        });
        if (channel === "PUSH") {
          await deliverAnnouncementPushDurably(announcement);
        }
        accepted += 1;
        await prisma.$transaction([
          prisma.communicationDeliveryAttempt.create({
            data: {
              schoolId: recipient.schoolId,
              messageId: msg.id,
              recipientId: recipient.id,
              attemptNumber,
              channel,
              provider: channel === "PUSH" ? "FIREBASE_FCM" : "IN_APP",
              providerMessageId: announcement.id,
              status: channel === "IN_APP" ? "DELIVERED" : "ACCEPTED",
            },
          }),
          prisma.communicationRecipient.update({
            where: { id: recipient.id },
            data: {
              status: channel === "IN_APP" ? "DELIVERED" : "ACCEPTED",
              acceptedAt: now,
              ...(channel === "IN_APP" ? { deliveredAt: now } : {}),
            },
          }),
        ]);
        await bumpUsage(recipient.schoolId, channel, {
          sent: 1,
          accepted: 1,
          delivered: channel === "IN_APP" ? 1 : 0,
        });
      } else if (channel === "WHATSAPP") {
        if (!recipient.studentId) {
          throw new Error("WhatsApp delivery requires a student reference.");
        }
        const cat = msg.category.toUpperCase();
        const whatsappSourceType =
          cat === "ATTENDANCE"
            ? "ATTENDANCE"
            : cat === "FEES"
              ? "FEE_DUE"
              : cat === "ACADEMICS" || cat === "RESULT"
                ? "RESULT"
                : cat === "BIRTHDAY"
                  ? "BIRTHDAY"
                  : cat === "PROMOTION"
                    ? "PROMOTION"
                    : null;
        if (!whatsappSourceType) {
          throw new Error(
            `No approved Meta WhatsApp template is mapped for category "${msg.category}".`,
          );
        }
        const queued = await queueAutomatedWhatsappAlert({
          schoolId: recipient.schoolId,
          automationKey: `comm:${msg.id}:${recipient.id}`,
          sourceType: whatsappSourceType,
          sourceId: msg.id,
          title: msg.subject ?? "School update",
          message: msg.bodyText ?? msg.bodyPreview ?? "Open SchoolDB to view this message.",
          studentIds: [recipient.studentId],
          targetLabel: recipient.displayName ?? "Student",
        });
        if (!queued) {
          throw new Error("WhatsApp automation is disabled or its template is unconfigured.");
        }
        accepted += 1;
        await prisma.$transaction([
          prisma.communicationDeliveryAttempt.create({
            data: {
              schoolId: recipient.schoolId,
              messageId: msg.id,
              recipientId: recipient.id,
              attemptNumber,
              channel: "WHATSAPP",
              provider: "META_WHATSAPP",
              status: "ACCEPTED",
            },
          }),
          prisma.communicationRecipient.update({
            where: { id: recipient.id },
            data: { status: "ACCEPTED", acceptedAt: now },
          }),
        ]);
        await bumpUsage(recipient.schoolId, "WHATSAPP", { sent: 1, accepted: 1 });
      } else if (channel === "EMAIL") {
        const user = recipient.userId
          ? await prisma.user.findUnique({
              where: { id: recipient.userId },
              select: { email: true },
            })
          : null;
        if (!user?.email) {
          throw new Error("Authorised recipient email not found; cannot send.");
        }
        const from =
          msg.senderEmail ||
          process.env.COMMUNICATION_EMAIL_FROM ||
          process.env.AUTH_EMAIL_FROM;
        if (!from) {
          throw new Error("Sender email identity is not configured.");
        }
        const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");
        const resolvedLogoUrl = msg.school.logo
          ? /^https?:\/\//i.test(msg.school.logo)
            ? msg.school.logo
            : baseUrl && msg.school.logo.startsWith("/")
              ? `${baseUrl}${msg.school.logo}`
              : null
          : null;
        const rendered = renderBrandedEmail({
          schoolName: msg.school.name,
          schoolLogoUrl: resolvedLogoUrl,
          accentColor: schoolBrandPalette(readSchoolBrandColors(msg.school.administrationProfile?.profile).accentColor ?? readSchoolBrandColors(msg.school.administrationProfile?.profile).primaryColor ?? "#2345C8").light,
          language: (recipient.language === "te" || recipient.language === "hi"
            ? recipient.language
            : "en"),
          subject: msg.subject ?? "School notification",
          headerText: msg.subject ?? msg.school.name,
          bodyText: msg.bodyText ?? msg.bodyPreview ?? "Sign in to SchoolDB to view this update.",
          variables: { schoolName: msg.school.name },
        });
        const sendResult = await sendEmailViaConfiguredProvider({
          from,
          to: user.email,
          subject: rendered.subject,
          text: rendered.text,
          html: rendered.html,
          idempotencyKey: `${msg.idempotencyKey}:${recipient.id}`,
        });
        if (sendResult.ok) {
          accepted += 1;
          await prisma.$transaction([
            prisma.communicationDeliveryAttempt.create({
              data: {
                schoolId: recipient.schoolId,
                messageId: msg.id,
                recipientId: recipient.id,
                attemptNumber,
                channel: "EMAIL",
                provider: sendResult.provider,
                providerMessageId: sendResult.providerMessageId,
                status: "ACCEPTED",
                costMicros: sendResult.costMicros,
              },
            }),
            prisma.communicationRecipient.update({
              where: { id: recipient.id },
              data: { status: "ACCEPTED", acceptedAt: now },
            }),
          ]);
          await bumpUsage(recipient.schoolId, "EMAIL", {
            sent: 1,
            accepted: 1,
            costMicros: BigInt(sendResult.costMicros),
          });
        } else {
          const exhausted =
            sendResult.ambiguousOutcome ||
            !sendResult.retryable ||
            attemptNumber >= recipient.maxAttempts;
          if (exhausted) deadLetter += 1;
          else failed += 1;
          await prisma.$transaction([
            prisma.communicationDeliveryAttempt.create({
              data: {
                schoolId: recipient.schoolId,
                messageId: msg.id,
                recipientId: recipient.id,
                attemptNumber,
                channel: "EMAIL",
                provider: sendResult.provider,
                status: sendResult.ambiguousOutcome
                  ? "FAILED"
                  : exhausted
                    ? "DEAD_LETTER"
                    : "FAILED",
                ambiguousOutcome: sendResult.ambiguousOutcome,
                httpStatus: sendResult.httpStatus ?? null,
                errorCode: sendResult.errorCode,
                errorSummary: sendResult.errorSummary.slice(0, 500),
              },
            }),
            prisma.communicationRecipient.update({
              where: { id: recipient.id },
              data: {
                status: sendResult.ambiguousOutcome
                  ? "FAILED"
                  : exhausted
                    ? "DEAD_LETTER"
                    : "QUEUED",
                ambiguousOutcome: sendResult.ambiguousOutcome,
                requiresManualCheck: sendResult.ambiguousOutcome,
                lastError: sendResult.errorSummary.slice(0, 500),
                nextAttemptAt: new Date(
                  now.getTime() +
                    RETRY_DELAYS_MS[
                      Math.min(attemptNumber - 1, RETRY_DELAYS_MS.length - 1)
                    ],
                ),
              },
            }),
          ]);
          await bumpUsage(recipient.schoolId, "EMAIL", { sent: 1, failed: 1 });
        }
      } else {
        suppressed += 1;
        await prisma.communicationRecipient.update({
          where: { id: recipient.id },
          data: { status: "SKIPPED", lastError: "SMS channel is disabled." },
        });
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Delivery failed.";
      const exhausted = attemptNumber >= recipient.maxAttempts;
      if (exhausted) deadLetter += 1;
      else failed += 1;
      await prisma.$transaction([
        prisma.communicationDeliveryAttempt.create({
          data: {
            schoolId: recipient.schoolId,
            messageId: msg.id,
            recipientId: recipient.id,
            attemptNumber,
            channel,
            provider:
              channel === "EMAIL"
                ? "RESEND"
                : channel === "WHATSAPP"
                  ? "META_WHATSAPP"
                  : channel === "PUSH"
                    ? "FIREBASE_FCM"
                    : "IN_APP",
            status: exhausted ? "DEAD_LETTER" : "FAILED",
            errorSummary: errorMsg.slice(0, 500),
          },
        }),
        prisma.communicationRecipient.update({
          where: { id: recipient.id },
          data: {
            status: exhausted ? "DEAD_LETTER" : "QUEUED",
            lastError: errorMsg.slice(0, 500),
            nextAttemptAt: new Date(
              now.getTime() +
                RETRY_DELAYS_MS[
                  Math.min(attemptNumber - 1, RETRY_DELAYS_MS.length - 1)
                ],
            ),
          },
        }),
      ]);
      await bumpUsage(recipient.schoolId, channel, { sent: 1, failed: 1 });
    }
  }

  // Reconcile parent message counters cleanly.
  const touchedMessageIds = [...new Set(candidates.map((c) => c.messageId))];
  for (const messageId of touchedMessageIds) {
    const groups = await prisma.communicationRecipient.groupBy({
      by: ["status"],
      where: { messageId },
      _count: true,
    });
    const count = (s: string) => groups.find((g) => g.status === s)?._count ?? 0;
    const acceptedCnt = count("ACCEPTED") + count("DELIVERED");
    const deliveredCnt = count("DELIVERED");
    const failedCnt = count("FAILED") + count("DEAD_LETTER") + count("BOUNCED") + count("COMPLAINED");
    const suppressedCnt = count("SUPPRESSED") + count("SKIPPED");
    const pendingCnt = count("QUEUED") + count("PROCESSING");
    const status = pendingCnt
      ? "PROCESSING"
      : count("DEAD_LETTER") > 0 && acceptedCnt === 0
        ? "DEAD_LETTER"
        : failedCnt > 0 && acceptedCnt > 0
          ? "PARTIAL"
          : failedCnt > 0
            ? "FAILED"
            : deliveredCnt > 0 && deliveredCnt === acceptedCnt
              ? "DELIVERED"
              : acceptedCnt > 0
                ? "SENT"
                : "SUPPRESSED";
    await prisma.communicationMessage.update({
      where: { id: messageId },
      data: {
        acceptedCount: acceptedCnt,
        deliveredCount: deliveredCnt,
        failedCount: failedCnt,
        suppressedCount: suppressedCnt,
        status,
      },
    });
  }

  return {
    selected: candidates.length,
    processed,
    accepted,
    failed,
    deadLetter,
    suppressed,
  };
}
