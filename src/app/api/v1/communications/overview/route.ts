import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { getCommunicationAnalytics } from "@/features/communication/analytics";
import {
  AUTOMATION_EVENT_CATALOG,
  DNS_VERIFICATION_RECORDS,
  OFFICIAL_SENDER_IDENTITIES,
  getCommunicationFeatureFlags,
} from "@/features/communication/constants";
import {
  hasCommunicationPermission,
  listCommunicationPermissions,
} from "@/features/communication/permissions";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "VIEW_COMMUNICATIONS")) {
      throw new ApiError(403, "Communication access required.");
    }

    const [analytics, privacyPolicy, integrations, recentMessages, recentThreads, templatesCount, rulesCount] =
      await Promise.all([
        getCommunicationAnalytics(actor.schoolId),
        prisma.schoolPrivacyPolicy.findUnique({
          where: { schoolId: actor.schoolId },
          select: { mode: true },
        }),
        prisma.emailIntegration.findMany({
          where: { OR: [{ schoolId: actor.schoolId }, { schoolId: null }] },
          select: {
            id: true,
            provider: true,
            integrationType: true,
            mailboxEmail: true,
            displayName: true,
            aliases: true,
            enabled: true,
            healthStatus: true,
            lastSyncAt: true,
          },
        }),
        prisma.communicationMessage.findMany({
          where: { schoolId: actor.schoolId },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            subject: true,
            category: true,
            status: true,
            channels: true,
            audienceSummary: true,
            recipientCount: true,
            acceptedCount: true,
            deliveredCount: true,
            failedCount: true,
            suppressedCount: true,
            scheduledAt: true,
            isTest: true,
            createdAt: true,
          },
        }),
        prisma.emailThread.findMany({
          where: { schoolId: actor.schoolId },
          orderBy: { updatedAt: "desc" },
          take: 10,
          select: {
            id: true,
            subject: true,
            senderEmailMask: true,
            supportTicketId: true,
            status: true,
            spamScore: true,
            needsReview: true,
            messageCount: true,
            lastInboundAt: true,
          },
        }),
        prisma.communicationTemplate.count({
          where: { OR: [{ schoolId: actor.schoolId }, { schoolId: null }] },
        }),
        prisma.automationRule.count({ where: { schoolId: actor.schoolId } }),
      ]);

    return ApiResponse.success({
      permissions: listCommunicationPermissions(actor),
      privacyMode: privacyPolicy?.mode ?? "STANDARD",
      featureFlags: getCommunicationFeatureFlags(),
      senderIdentities: OFFICIAL_SENDER_IDENTITIES,
      dnsRecords: DNS_VERIFICATION_RECORDS,
      automationCatalog: AUTOMATION_EVENT_CATALOG,
      integrations,
      templatesCount,
      automationRulesCount: rulesCount,
      analytics,
      recentMessages,
      recentThreads,
    });
  });
}
