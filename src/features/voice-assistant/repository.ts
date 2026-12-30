import { prisma } from "@/lib/prisma";
import { getCachedSchoolReport } from "@/features/reports/analytics-cache";

export async function getSchoolAnalyticsSnapshot(schoolId: string) {
  return getCachedSchoolReport(schoolId, {});
}

export async function getWorkflowCounts(schoolId: string) {
  const activeWhere = {
    schoolId,
    status: { notIn: ["COMPLETED", "CANCELLED"] as ("COMPLETED" | "CANCELLED")[] },
  };

  const [open, overdue, interventions] = await Promise.all([
    prisma.strategicWorkflow.count({ where: activeWhere }),
    prisma.strategicWorkflow.count({
      where: { ...activeWhere, dueAt: { lt: new Date() } },
    }),
    prisma.strategicWorkflow.count({
      where: { ...activeWhere, type: "EARLY_WARNING" },
    }),
  ]);

  return { open, overdue, interventions };
}
