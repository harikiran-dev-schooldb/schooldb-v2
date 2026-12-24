import { prisma } from "@/lib/prisma";
import { canUseStudio } from "./studio-access";
import { nextStudioRun, scheduledStudioConfig, studioConfigSchema } from "./studio-core";
import { isStudioSchemaReady } from "./studio-readiness";

/** Claims and queues a private report atomically; concurrent cron calls cannot duplicate a run. */
export async function queueScheduledStudioReports(now = new Date(), limit = 10) {
  if (!await isStudioSchemaReady()) return 0;
  const reports = await prisma.savedSchoolReport.findMany({
    where: { schedule: { in: ["WEEKLY", "MONTHLY"] }, nextRunAt: { lte: now } },
    orderBy: [{ nextRunAt: "asc" }, { id: "asc" }], take: limit,
  });
  let queued = 0;
  for (const saved of reports) {
    const config = studioConfigSchema.safeParse(saved.config);
    const actor = await prisma.membership.findFirst({ where: { schoolId: saved.schoolId, userId: saved.userId, isActive: true }, include: { school: true, user: true } });
    if (!actor || !config.success || !canUseStudio(actor, config.data.kind)) {
      await prisma.savedSchoolReport.updateMany({ where: { id: saved.id, updatedAt: saved.updatedAt }, data: { schedule: "NONE", nextRunAt: null } });
      continue;
    }
    const next = nextStudioRun(saved.schedule as "WEEKLY" | "MONTHLY", now);
    const generated = await prisma.$transaction(async tx => {
      const claimed = await tx.savedSchoolReport.updateMany({ where: { id: saved.id, updatedAt: saved.updatedAt, nextRunAt: { lte: now } }, data: { nextRunAt: next, lastRunAt: now } });
      if (!claimed.count) return false;
      const job = await tx.reportExportJob.create({ data: { schoolId: saved.schoolId, requestedByUserId: saved.userId, filters: { studio: scheduledStudioConfig(config.data, now), savedReportId: saved.id } } });
      await tx.savedSchoolReport.update({ where: { id: saved.id }, data: { lastJobId: job.id } });
      return true;
    });
    if (generated) queued++;
  }
  return queued;
}
