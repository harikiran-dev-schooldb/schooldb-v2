import { prisma } from "@/lib/prisma";

import { currentPeriodMonth } from "./engine";

/**
 * Returns real DB-derived communication analytics.
 * Explicitly separates provider ACCEPTED from webhook-CONFIRMED DELIVERED
 * and never claims email opens as guaranteed reads.
 */
export async function getCommunicationAnalytics(schoolId: string) {
  const periodMonth = currentPeriodMonth();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);

  const [
    recipientGroups,
    messageCount,
    usageRows,
    quota,
    suppressionsCount,
    deadLetterCount,
    manualCheckCount,
    automationRuns,
    openEmailThreads,
    resolvedTickets,
  ] = await Promise.all([
    prisma.communicationRecipient.groupBy({
      by: ["resolvedChannel", "status"],
      where: { schoolId, createdAt: { gte: thirtyDaysAgo } },
      _count: true,
    }),
    prisma.communicationMessage.count({
      where: { schoolId, createdAt: { gte: thirtyDaysAgo } },
    }),
    prisma.communicationUsage.findMany({
      where: { schoolId, periodMonth },
    }),
    prisma.communicationQuota.findUnique({ where: { schoolId } }),
    prisma.communicationSuppression.count({
      where: { active: true, OR: [{ schoolId }, { schoolId: null }] },
    }),
    prisma.communicationRecipient.count({
      where: { schoolId, status: "DEAD_LETTER" },
    }),
    prisma.communicationRecipient.count({
      where: { schoolId, requiresManualCheck: true },
    }),
    prisma.automationRun.aggregate({
      where: { schoolId, startedAt: { gte: thirtyDaysAgo } },
      _count: { id: true },
      _sum: { deliveredCount: true, failedCount: true, skippedCount: true },
    }),
    prisma.emailThread.count({
      where: { schoolId, status: "OPEN" },
    }),
    prisma.supportTicket.count({
      where: {
        schoolId,
        source: "EMAIL",
        status: { in: ["RESOLVED", "CLOSED"] },
        updatedAt: { gte: thirtyDaysAgo },
      },
    }),
  ]);

  let totalAccepted = 0;
  let totalConfirmedDelivered = 0;
  let totalFailed = 0;
  let totalPending = 0;
  let totalSuppressed = 0;

  const byChannelMap = new Map<
    string,
    {
      channel: string;
      accepted: number;
      confirmedDelivered: number;
      failed: number;
      pending: number;
      suppressed: number;
    }
  >();

  for (const row of recipientGroups) {
    const channel = row.resolvedChannel;
    const entry = byChannelMap.get(channel) ?? {
      channel,
      accepted: 0,
      confirmedDelivered: 0,
      failed: 0,
      pending: 0,
      suppressed: 0,
    };
    const count = row._count;
    if (row.status === "ACCEPTED") {
      entry.accepted += count;
      totalAccepted += count;
    } else if (row.status === "DELIVERED") {
      entry.confirmedDelivered += count;
      totalConfirmedDelivered += count;
    } else if (
      row.status === "FAILED" ||
      row.status === "DEAD_LETTER" ||
      row.status === "BOUNCED" ||
      row.status === "COMPLAINED"
    ) {
      entry.failed += count;
      totalFailed += count;
    } else if (row.status === "SUPPRESSED" || row.status === "SKIPPED") {
      entry.suppressed += count;
      totalSuppressed += count;
    } else {
      entry.pending += count;
      totalPending += count;
    }
    byChannelMap.set(channel, entry);
  }

  const totalAttempted = totalAccepted + totalConfirmedDelivered + totalFailed;
  const deliverySuccessRate =
    totalAttempted > 0
      ? Math.round(((totalAccepted + totalConfirmedDelivered) / totalAttempted) * 1000) / 10
      : null;
  const confirmedDeliveryRate =
    totalAttempted > 0
      ? Math.round((totalConfirmedDelivered / totalAttempted) * 1000) / 10
      : null;

  const totalCostMicros = usageRows.reduce(
    (sum, row) => sum + Number(row.costMicros),
    0,
  );

  return {
    periodMonth,
    windowDays: 30,
    totals: {
      messages: messageCount,
      accepted: totalAccepted,
      confirmedDelivered: totalConfirmedDelivered,
      failed: totalFailed,
      pending: totalPending,
      suppressed: totalSuppressed,
      deadLetter: deadLetterCount,
      manualCheckRequired: manualCheckCount,
      suppressionsActive: suppressionsCount,
      deliverySuccessRate,
      confirmedDeliveryRate,
      costMicros: totalCostMicros,
    },
    channels: [...byChannelMap.values()],
    usage: usageRows.map((row) => ({
      channel: row.channel,
      sentCount: row.sentCount,
      acceptedCount: row.acceptedCount,
      deliveredCount: row.deliveredCount,
      failedCount: row.failedCount,
      costMicros: Number(row.costMicros),
    })),
    quota: quota
      ? {
          monthlyEmailLimit: quota.monthlyEmailLimit,
          monthlyWhatsappLimit: quota.monthlyWhatsappLimit,
          monthlySmsLimit: quota.monthlySmsLimit,
          monthlySpendLimitMicros: Number(quota.monthlySpendLimitMicros),
          warningThresholdPct: quota.warningThresholdPct,
          advancedAutomation: quota.advancedAutomation,
          customTemplates: quota.customTemplates,
          principalDigests: quota.principalDigests,
          analyticsEnabled: quota.analyticsEnabled,
          customSendingDomain: quota.customSendingDomain,
        }
      : {
          monthlyEmailLimit: 10000,
          monthlyWhatsappLimit: 2000,
          monthlySmsLimit: 0,
          monthlySpendLimitMicros: 0,
          warningThresholdPct: 80,
          advancedAutomation: true,
          customTemplates: true,
          principalDigests: true,
          analyticsEnabled: true,
          customSendingDomain: false,
        },
    automation: {
      runsLast30Days: automationRuns._count.id,
      delivered: automationRuns._sum.deliveredCount ?? 0,
      failed: automationRuns._sum.failedCount ?? 0,
      skipped: automationRuns._sum.skippedCount ?? 0,
    },
    support: {
      openEmailThreads,
      resolvedEmailTicketsLast30Days: resolvedTickets,
    },
    disclaimer:
      "Accepted means the provider received the request; Confirmed Delivered requires a signed webhook or in-app write. Email opens are intentionally not reported as guaranteed reads.",
  };
}
