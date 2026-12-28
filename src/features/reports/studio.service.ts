import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { getAnalyticsSettings } from "./analytics-settings";
import { getSchoolReport } from "./report.service";
import { STUDIO_CATALOG, organizeStudioRows, studioTotals, studioConfigSchema, type StudioConfig, type StudioRow } from "./studio-core";

const MAX_ROWS = 5000;
export type StudioResult = {
  config: StudioConfig; title: string; school: string; academicYear: string;
  syllabusName: string; branchName: string;
  className: string; sectionName: string; generatedAt: string; rows: StudioRow[];
  totals: Record<string, number>; notes: string[];
};

export async function generateStudioReport(schoolId: string, raw: unknown): Promise<StudioResult> {
  const config = studioConfigSchema.parse(raw);
  const [school, year, syllabus, branch, cls, section] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId }, select: { name: true } }),
    prisma.academicYear.findFirst({ where: { id: config.academicYearId, schoolId }, select: { name: true, startDate: true, endDate: true } }),
    config.syllabusId ? prisma.syllabus.findFirst({ where: { id: config.syllabusId, schoolId, active: true }, select: { id: true, name: true } }) : null,
    config.branchId ? prisma.academicBranch.findFirst({ where: { id: config.branchId, schoolId, active: true, ...(config.syllabusId ? { syllabusId: config.syllabusId } : {}) }, select: { id: true, name: true } }) : null,
    config.classId ? prisma.class.findFirst({ where: { id: config.classId, schoolId, ...(config.branchId ? { branchId: config.branchId } : config.syllabusId ? { branch: { syllabusId: config.syllabusId } } : {}) }, select: { name: true } }) : null,
    config.sectionId ? prisma.section.findFirst({ where: { id: config.sectionId, classId: config.classId, class: { schoolId, ...(config.branchId ? { branchId: config.branchId } : config.syllabusId ? { branch: { syllabusId: config.syllabusId } } : {}) } }, select: { name: true } }) : null,
  ]);
  if (!school || !year || (config.syllabusId && !syllabus) || (config.branchId && !branch) || (config.classId && !cls) || (config.sectionId && !section)) {
    throw new ApiError(400, "Choose a valid academic year, syllabus, branch, class and section from this school.");
  }
  const from = new Date(`${config.from}T00:00:00Z`), to = new Date(`${config.to}T00:00:00Z`);
  if (from < year.startDate || to > year.endDate) throw new ApiError(400, "Choose reporting dates within the selected academic year.");
  const historical = year.endDate < new Date();
  let rows: StudioRow[] = [];
  const notes: string[] = [historical ? "Historical enrollment cohort for the selected year." : "Active students and enrollments in the selected academic year."];
  const classScopeFilter = config.classId
    ? { classId: config.classId }
    : config.branchId
      ? { class: { branchId: config.branchId } }
      : config.syllabusId
        ? { class: { branch: { syllabusId: config.syllabusId } } }
        : {};

  if (config.kind === "attendance") {
    const settings = await getAnalyticsSettings(schoolId);
    rows = await prisma.$queryRaw<StudioRow[]>`
      WITH marks AS (
        SELECT a."studentId", count(*)::int AS sessions,
          count(*) FILTER (WHERE a.status='PRESENT' OR (${settings.lateCountsAsPresent} AND a.status='LATE'))::int AS attended
        FROM "Attendance" a JOIN "AttendanceSession" s ON s.id=a."sessionId" AND s."schoolId"=a."schoolId"
        JOIN "Class" mc ON mc.id=s."classId" AND mc."schoolId"=s."schoolId"
        JOIN "AcademicBranch" mb ON mb.id=mc."branchId" AND mb."schoolId"=s."schoolId"
        WHERE a."schoolId"=${schoolId} AND s."academicYearId"=${config.academicYearId}
          AND s."attendanceDate" BETWEEN ${from}::date AND ${to}::date
          AND (${config.syllabusId || null}::text IS NULL OR mb."syllabusId"=${config.syllabusId || null})
          AND (${config.branchId || null}::text IS NULL OR mc."branchId"=${config.branchId || null})
          AND (${config.classId || null}::text IS NULL OR s."classId"=${config.classId || null})
          AND (${config.sectionId || null}::text IS NULL OR s."sectionId"=${config.sectionId || null})
        GROUP BY a."studentId"
      ) SELECT st."fullName" AS student, st."admissionNo", c.name AS class, sec.name AS section, en."rollNo", c."displayOrder" AS "classDisplayOrder", sec."displayOrder" AS "sectionDisplayOrder",
        coalesce(m.attended,0)::int AS attended, coalesce(m.sessions,0)::int AS sessions,
        CASE WHEN m.sessions>0 THEN round(m.attended*100.0/m.sessions,1)::float8 ELSE NULL END AS percentage
      FROM "StudentEnrollment" en JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
      JOIN "Class" c ON c.id=en."classId" AND c."schoolId"=en."schoolId"
      JOIN "AcademicBranch" b ON b.id=c."branchId" AND b."schoolId"=en."schoolId"
      JOIN "Section" sec ON sec.id=en."sectionId" AND sec."classId"=en."classId"
      LEFT JOIN marks m ON m."studentId"=en."studentId"
      WHERE en."schoolId"=${schoolId} AND en."academicYearId"=${config.academicYearId}
        AND (${historical} OR (en.active AND st.status='ACTIVE'))
        AND (${config.syllabusId || null}::text IS NULL OR b."syllabusId"=${config.syllabusId || null})
        AND (${config.branchId || null}::text IS NULL OR c."branchId"=${config.branchId || null})
        AND (${config.classId || null}::text IS NULL OR en."classId"=${config.classId || null})
        AND (${config.sectionId || null}::text IS NULL OR en."sectionId"=${config.sectionId || null})
        AND (m.sessions IS NULL OR m.attended*100.0/m.sessions<${config.threshold})
      ORDER BY st."admissionNo", en.id LIMIT ${MAX_ROWS + 1}`;
    notes.push(`Below ${config.threshold}% attendance. ${settings.lateCountsAsPresent ? "Present and late" : "Only present"} records count as attended. Recorded sessions can include periods; percentages are not calendar-day attendance.`,
      `${rows.filter(r => r.percentage === null).length} students have no recorded attendance in this scope; their rate is unavailable, not zero.`,
      "Support signals require staff review; short observation periods may be insufficient.");
  } else if (config.kind === "fees") {
    const installments = await prisma.studentFeeInstallment.findMany({
      where: { ...(config.term ? { name: config.term } : {}), dueDate: { gte: from, lte: to }, status: { in: ["PENDING", "PARTIAL"] },
        studentFeeItem: { studentFee: { schoolId, active: true, feePlan: { schoolId, academicYearId: config.academicYearId }, studentEnrollment: {
          schoolId, academicYearId: config.academicYearId, student: { schoolId, ...(historical ? {} : { status: "ACTIVE" }) }, ...(historical ? {} : { active: true }),
          ...classScopeFilter, ...(config.sectionId ? { sectionId: config.sectionId } : {}),
        } } } }, take: MAX_ROWS + 1, orderBy: [{ dueDate: "asc" }, { id: "asc" }],
      select: { name: true, dueDate: true, payableAmount: true, paidAmount: true, studentFeeItem: { select: { studentFee: { select: { studentEnrollment: { select: {
        rollNo: true, student: { select: { fullName: true, admissionNo: true } }, class: { select: { name: true, displayOrder: true } }, section: { select: { name: true, displayOrder: true } },
      } } } } } } },
    });
    rows = installments.map(i => { const en = i.studentFeeItem.studentFee.studentEnrollment; return {
      student: en.student.fullName, admissionNo: en.student.admissionNo, class: en.class.name, section: en.section.name, rollNo: en.rollNo, classDisplayOrder: en.class.displayOrder, sectionDisplayOrder: en.section.displayOrder,
      term: i.name, due: i.dueDate.toISOString().slice(0, 10), payable: Number(i.payableAmount), paid: Number(i.paidAmount), outstanding: Math.max(0, Number(i.payableAmount) - Number(i.paidAmount)),
    }; }).filter(r => r.outstanding > 0);
    if (installments.length > MAX_ROWS) throw new ApiError(400, "More than 5,000 installments. Narrow the dates or class before generating.");
    notes.push("Current outstanding balances on installments due within the selected dates. Paid amounts are current ledger amounts, not payments made during this period. Rows are installments, not unique students. Inactive fee assignments are excluded.");
  } else if (config.kind === "academics") {
    rows = await prisma.$queryRaw<StudioRow[]>`
      SELECT sub.name AS subject,
        count(*) FILTER (WHERE m.status='PRESENT' AND m."marksObtained" IS NOT NULL)::int AS entries,
        count(*) FILTER (WHERE m.status='ABSENT')::int AS absent,
        count(*) FILTER (WHERE m.id IS NULL OR (m.status='PRESENT' AND m."marksObtained" IS NULL))::int AS pending,
        round(avg(CASE WHEN m.status='PRESENT' AND m."marksObtained" IS NOT NULL THEN m."marksObtained"/es."maxMarks"*100 END),1)::float8 AS average,
        round(100.0*count(*) FILTER (WHERE m.status='PRESENT' AND m."marksObtained">=es."passMarks")/
          nullif(count(*) FILTER (WHERE es."passMarks" IS NOT NULL AND (m.status='ABSENT' OR (m.status='PRESENT' AND m."marksObtained" IS NOT NULL))),0),1)::float8 AS pass
      FROM "ExamSchedule" es JOIN "Exam" exam ON exam.id=es."examId" AND exam."schoolId"=es."schoolId"
      JOIN "Subject" sub ON sub.id=es."subjectId" AND sub."schoolId"=es."schoolId"
      JOIN "StudentEnrollment" en ON en."classId"=es."classId" AND en."schoolId"=es."schoolId" AND en."academicYearId"=exam."academicYearId"
        AND (es."sectionId" IS NULL OR en."sectionId"=es."sectionId")
      JOIN "Class" c ON c.id=en."classId" AND c."schoolId"=en."schoolId"
      JOIN "AcademicBranch" b ON b.id=c."branchId" AND b."schoolId"=en."schoolId"
      JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
      LEFT JOIN "StudentExamMark" m ON m."examScheduleId"=es.id AND m."studentEnrollmentId"=en.id AND m."schoolId"=es."schoolId"
      WHERE es."schoolId"=${schoolId} AND exam."academicYearId"=${config.academicYearId} AND exam.active AND exam.status='COMPLETED'
        AND es."assessmentType"='MARKS' AND es."maxMarks">0 AND es."examDate" BETWEEN ${from}::date AND ${to}::date
        AND (${historical} OR (en.active AND st.status='ACTIVE'))
        AND (${config.syllabusId || null}::text IS NULL OR b."syllabusId"=${config.syllabusId || null})
        AND (${config.branchId || null}::text IS NULL OR c."branchId"=${config.branchId || null})
        AND (${config.classId || null}::text IS NULL OR en."classId"=${config.classId || null})
        AND (${config.sectionId || null}::text IS NULL OR en."sectionId"=${config.sectionId || null})
      GROUP BY sub.id, sub.name ORDER BY sub.name, sub.id LIMIT ${MAX_ROWS + 1}`;
    notes.push("Completed, active examinations scheduled in the selected period. Average percentages use recorded numeric marks only. Pass rates include absent entries as failures where pass marks exist; missing entries remain pending. Grade-only assessments are excluded. Rows are subject summaries, not individual progress or teacher-quality rankings.");
  } else if (config.kind === "admissions") {
    const enquiries = await prisma.admissionEnquiry.findMany({ where: { schoolId, academicYearId: config.academicYearId,
      ...(config.classId ? { classId: config.classId } : config.branchId ? { applyingClass: { branchId: config.branchId } } : config.syllabusId ? { applyingClass: { branch: { syllabusId: config.syllabusId } } } : {}), createdAt: { gte: new Date(`${config.from}T00:00:00+05:30`), lt: new Date(new Date(`${config.to}T00:00:00+05:30`).getTime() + 86_400_000) } },
      take: MAX_ROWS + 1, orderBy: [{ createdAt: "desc" }, { id: "asc" }], select: {
        studentName: true, source: true, state: true, createdAt: true, applyingClass: { select: { name: true } }, application: { select: { status: true } },
        _count: { select: { contactTasks: { where: { completedAt: null } } } },
      } });
    rows = enquiries.map(e => ({ student: e.studentName, class: e.applyingClass.name, source: e.source, state: e.state, application: e.application?.status ?? "Not applied", created: e.createdAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }), pending: e._count.contactTasks }));
    notes.push("Enquiries created in the selected period with their current application state and uncompleted enquiry contact tasks. Direct applications without an enquiry are not included. Contact details are excluded.");
  } else {
    const report = await getSchoolReport(schoolId, config);
    if (!report) throw new ApiError(400, "No report data is available.");
    rows = [
      { area: "Students", metric: "Enrolled students", value: report.students.total, basis: "Selected year and cohort" },
      { area: "Attendance", metric: "Recorded attendance %", value: report.attendance.total ? report.attendance.percentage : null, basis: "Selected period; school counting rule" },
      { area: "Attendance", metric: "Students below school threshold", value: report.attendance.lowCount, basis: "Marked attendance only" },
      { area: "Fees", metric: "Collected ₹", value: report.fees.collected, basis: "Selected period" },
      { area: "Fees", metric: "Outstanding ₹", value: report.fees.outstanding, basis: "Current selected-year ledger, all due dates" },
      { area: "Finance", metric: "Expenses ₹", value: report.finance.expenses, basis: "Selected period; school-wide" },
      { area: "Finance", metric: "Collections less expenses ₹", value: report.finance.netCashFlow, basis: "Cash movement, not accounting profit" },
      { area: "Academics", metric: "Average numeric score %", value: report.academics.subjects.length ? report.academics.averagePercentage : null, basis: "Recorded numeric mark entries" },
      { area: "Admissions", metric: "Applications", value: report.admissions.total, basis: "Selected application period" },
      { area: "Admissions", metric: "Converted applications", value: report.admissions.converted, basis: "Current state of selected applications" },
    ];
    notes.push("Metrics use different units and time bases; they must not be summed. Expenses remain school-wide even when a class is selected. Missing marks or attendance are unavailable, not zero. Fee balances are current, not a historical as-of balance.");
  }
  if (rows.length > MAX_ROWS) throw new ApiError(400, "More than 5,000 rows. Narrow the dates or class before generating.");
  const sorted = organizeStudioRows(rows, config);
  return { config, title: STUDIO_CATALOG[config.kind].title, school: school.name, academicYear: year.name, syllabusName: syllabus?.name ?? "All syllabi", branchName: branch?.name ?? "All branches", className: cls?.name ?? "All classes", sectionName: section?.name ?? "All sections", generatedAt: new Date().toISOString(), rows: sorted, totals: studioTotals(sorted, config), notes };
}
