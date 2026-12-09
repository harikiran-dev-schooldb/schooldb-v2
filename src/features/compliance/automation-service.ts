import { prisma } from "@/lib/prisma";
import { isRouteAllowed } from "@/lib/route-access";
import { classifyFollowUp, digestBody, indiaDay, needsDailyReminder, shiftDay, type Summary } from "./automation-core";

const MAX_ROWS = 20000;
const BATCH_SIZE = 20;

export async function complianceAutomationSummary(schoolId: string, now = new Date()) {
  const academicYear = await prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: [{ startDate: "desc" }, { id: "asc" }],
    select: { id: true, name: true },
  });
  if (!academicYear) return null;
  const day = indiaDay(now);
  const date = new Date(day + "T00:00:00.000Z");
  const end = new Date(shiftDay(day, 7) + "T00:00:00.000Z");
  const enrollmentWhere = { schoolId, academicYearId: academicYear.id, active: true, student: { schoolId, status: "ACTIVE" as const } };
  const [enrollments, cases, overdueDeadlines, upcomingDeadlines] = await Promise.all([
    prisma.studentEnrollment.findMany({
      where: enrollmentWhere, take: MAX_ROWS + 1,
      select: { student: { select: { apaarId: true, penNo: true, complianceConsents: {
        where: { schoolId, academicYearId: academicYear.id, kind: "APAAR" }, select: { status: true }, take: 1,
      } } } },
    }),
    prisma.attendanceComplianceCase.findMany({
      where: { schoolId, academicYearId: academicYear.id, status: { not: "RESOLVED" }, enrollment: enrollmentWhere },
      select: { notices: { where: { schoolId }, orderBy: [{ sentAt: "desc" }, { id: "desc" }], take: 1,
        select: { sentAt: true, deliveryStatus: true, acknowledgedAt: true } } },
      take: MAX_ROWS + 1,
    }),
    prisma.complianceDeadline.count({ where: { schoolId, academicYearId: academicYear.id, status: "UPCOMING", dueDate: { lt: date } } }),
    prisma.complianceDeadline.count({ where: { schoolId, academicYearId: academicYear.id, status: "UPCOMING", dueDate: { gte: date, lte: end } } }),
  ]);
  if (enrollments.length > MAX_ROWS || cases.length > MAX_ROWS) throw new Error("Compliance summary exceeds the current reporting limit.");
  const summary: Summary = {
    students: enrollments.length, consentMissing: 0, consentPending: 0, consentReceived: 0, consentDeclined: 0, consentNotRequired: 0,
    apaarMissing: 0, penMissing: 0, overdueDeadlines, upcomingDeadlines, openCases: cases.length, noNotice: 0, failedNotices: 0, followUpsDue: 0,
  };
  for (const { student } of enrollments) {
    switch (student.complianceConsents[0]?.status) {
      case "PENDING": summary.consentPending++; break;
      case "RECEIVED": summary.consentReceived++; break;
      case "DECLINED": summary.consentDeclined++; break;
      case "NOT_REQUIRED": summary.consentNotRequired++; break;
      default: summary.consentMissing++;
    }
    if (!student.apaarId?.trim()) summary.apaarMissing++;
    if (!student.penNo?.trim()) summary.penMissing++;
  }
  for (const c of cases) {
    const status = classifyFollowUp(c.notices[0] ?? null, day);
    if (status === "NO_NOTICE") summary.noNotice++;
    if (status === "FAILED") summary.failedNotices++;
    if (status === "REVIEW_DUE") summary.followUpsDue++;
  }
  return { academicYear, day, summary };
}

export async function queueComplianceDigests(now = new Date()) {
  const started = Date.now();
  const day = indiaDay(now);
  const dayStart = new Date(day + "T00:00:00+05:30");
  const settings = await prisma.schoolComplianceAutomationSetting.findMany({
    where: { enabled: true, OR: [{ lastAttemptAt: null }, { lastAttemptAt: { lt: dayStart } }] },
    orderBy: [{ lastAttemptAt: { sort: "asc", nulls: "first" } }, { schoolId: "asc" }],
    take: BATCH_SIZE,
    select: { schoolId: true },
  });
  let processed = 0, failed = 0, published = 0;
  for (const { schoolId } of settings) {
    if (Date.now() - started > 35000) break;
    // Claim each school once per local day. A failed school remains eligible tomorrow.
    const claimed = await prisma.schoolComplianceAutomationSetting.updateMany({
      where: { schoolId, enabled: true, OR: [{ lastAttemptAt: null }, { lastAttemptAt: { lt: dayStart } }] },
      data: { lastAttemptAt: now },
    });
    if (!claimed.count) continue;
    processed++;
    try {
      const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { routeAccessRestricted: true, allowedRoutes: true } });
      if (!school || !isRouteAllowed(school, "compliance") || !isRouteAllowed(school, "notification-inbox")) continue;
      const admin = await prisma.membership.findFirst({ where: { schoolId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] } }, select: { userId: true } });
      if (!admin) continue;
      const report = await complianceAutomationSummary(schoolId, now);
      if (!report) continue;
      const result = await prisma.$transaction(async tx => {
        const current = await tx.schoolComplianceAutomationSetting.findUnique({
          where: { schoolId }, select: { enabled: true, school: { select: { routeAccessRestricted: true, allowedRoutes: true } } },
        });
        if (!current?.enabled || !isRouteAllowed(current.school, "compliance") || !isRouteAllowed(current.school, "notification-inbox")) return 0;
        const monthlyKey = "compliance-monthly:" + schoolId + ":" + day.slice(0, 7);
        const monthly = await tx.announcement.findUnique({ where: { dedupeKey: monthlyKey }, select: { id: true, publishedAt: true } });
        const isMonthly = !monthly;
        const shouldRemind = needsDailyReminder(report.summary, day) && (!monthly || indiaDay(monthly.publishedAt) !== day);
        let created = 0;
        if (isMonthly || shouldRemind) {
          const key = isMonthly ? monthlyKey : "compliance-daily:" + schoolId + ":" + day;
          const existing = await tx.announcement.findUnique({ where: { dedupeKey: key }, select: { id: true } });
          if (!existing) {
            await tx.announcement.create({ data: {
              schoolId, title: isMonthly ? "Monthly compliance snapshot" : "Compliance action reminder",
              body: digestBody(report.summary, report.academicYear.name, day),
              category: "GENERAL", priority: "NORMAL", targetType: "ADMIN", targetLabel: "School administrators",
              sourceType: "COMPLIANCE_DIGEST", sourceId: report.academicYear.id, dedupeKey: key,
              createdBy: "SYSTEM", publishedAt: now, expiresAt: isMonthly ? null : new Date(shiftDay(day, 1) + "T00:00:00+05:30"),
            } });
            created = 1;
          }
        }
        await tx.schoolComplianceAutomationSetting.update({ where: { schoolId }, data: { lastSuccessAt: now } });
        return created;
      }, { isolationLevel: "Serializable", timeout: 10000 });
      published += result;
    } catch (error) {
      failed++;
      console.error("Compliance digest failed", { schoolId, errorType: error instanceof Error ? error.name : "Unknown" });
    }
  }
  return { selected: settings.length, processed, failed, published, batchLimit: BATCH_SIZE };
}
