import { prisma } from "@/lib/prisma";

export async function findAutomationCenterData(schoolId: string) {
  return Promise.all([
    prisma.automationRule.findMany({
      where: { schoolId },
      orderBy: [{ enabled: "desc" }, { createdAt: "desc" }],
    }),
    prisma.automationRun.findMany({
      where: { schoolId },
      include: { rule: { select: { name: true } } },
      orderBy: { startedAt: "desc" },
      take: 50,
    }),
    prisma.automationAction.count({
      where: { schoolId, status: "PENDING_APPROVAL" },
    }),
    prisma.automationAction.groupBy({
      by: ["ruleId"],
      where: { schoolId, status: "PENDING_APPROVAL" },
      _count: true,
    }),
  ]);
}
