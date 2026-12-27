import { apiHandler } from "@/lib/api";
import { requirePlatformOwner } from "@/lib/business-owner";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import {
  OFFICIAL_SENDER_IDENTITIES,
  getCommunicationFeatureFlags,
} from "@/features/communication/constants";
import { currentPeriodMonth } from "@/features/communication/engine";

/**
 * SchoolDB Organisation Command Centre overview.
 * Strictly exposes aggregated per-school counts & health metadata — NEVER
 * protected student data, raw email addresses, or message bodies.
 */
export async function GET() {
  return apiHandler(async () => {
    await requirePlatformOwner();
    const periodMonth = currentPeriodMonth();

    const [schoolsCount, usageBySchool, integrations, activeSuppressions, openSupportThreads] =
      await Promise.all([
        prisma.school.count(),
        prisma.communicationUsage.findMany({
          where: { periodMonth },
          select: {
            schoolId: true,
            channel: true,
            sentCount: true,
            acceptedCount: true,
            deliveredCount: true,
            failedCount: true,
            costMicros: true,
            school: { select: { name: true, slug: true } },
          },
          orderBy: { sentCount: "desc" },
          take: 100,
        }),
        prisma.emailIntegration.findMany({
          where: { schoolId: null },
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
        prisma.communicationSuppression.count({ where: { active: true } }),
        prisma.emailThread.count({ where: { status: "OPEN" } }),
      ]);

    return ApiResponse.success({
      periodMonth,
      schoolsCount,
      featureFlags: getCommunicationFeatureFlags(),
      officialSenderIdentities: OFFICIAL_SENDER_IDENTITIES,
      integrations,
      totals: {
        activeSuppressions,
        openSupportThreads,
        totalSentThisMonth: usageBySchool.reduce((sum, u) => sum + u.sentCount, 0),
        totalFailedThisMonth: usageBySchool.reduce((sum, u) => sum + u.failedCount, 0),
        totalCostMicros: usageBySchool.reduce(
          (sum, u) => sum + Number(u.costMicros),
          0,
        ),
      },
      schoolUsage: usageBySchool.map((row) => ({
        schoolId: row.schoolId,
        schoolName: row.school.name,
        schoolSlug: row.school.slug,
        channel: row.channel,
        sentCount: row.sentCount,
        acceptedCount: row.acceptedCount,
        deliveredCount: row.deliveredCount,
        failedCount: row.failedCount,
        costMicros: Number(row.costMicros),
      })),
    });
  });
}
