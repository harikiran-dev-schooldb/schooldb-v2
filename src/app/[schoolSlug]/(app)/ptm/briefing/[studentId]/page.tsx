import { notFound } from "next/navigation";
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
  MessageSquareText,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { PageContainer } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { calculateAttendance } from "@/features/attendance/services/attendance-calculator";
import {
  buildPtmTalkingPoints,
  computeSubjectHighlights,
  formatPtmWhatsAppSummary,
  type PtmExamSnapshot,
  type PtmSubjectSnapshot,
} from "@/features/ptm/briefing-summary";
import { PtmBriefingActions } from "@/features/ptm/PtmBriefingActions";
import { decisionScoreChange } from "@/features/reports/decision-metrics";
import { getImprovementEvidence } from "@/features/student-follow-ups/improvement-evidence";
import { requireCurrentTeacher, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function formatIstDate(value: string | Date) {
  const normalized =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
      ? `${value.trim()}T12:00:00+05:30`
      : value;
  const parsed = typeof normalized === "string" ? new Date(normalized) : normalized;
  if (Number.isNaN(parsed.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

const TALKING_POINT_STYLES = {
  attendance: "border-l-brand-accent bg-brand-accent/[0.025] dark:bg-brand-accent/3",
  strength: "border-l-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20",
  trend: "border-l-primary bg-primary/[0.025] dark:bg-primary/3",
  focus: "border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/20",
  followup: "border-l-primary bg-muted/40",
} as const;

export default async function PtmBriefingPage({
  params,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
}) {
  const { schoolSlug, studentId } = await params;
  const tenant = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"],
    schoolSlug,
  );

  const student = await prisma.student.findFirst({
    where: {
      id: studentId,
      schoolId: tenant.schoolId,
    },
    select: {
      id: true,
      fullName: true,
      admissionNo: true,
      status: true,
      enrollments: {
        where: {
          schoolId: tenant.schoolId,
          active: true,
          academicYear: { schoolId: tenant.schoolId, active: true },
        },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          classId: true,
          sectionId: true,
          rollNo: true,
          academicYearId: true,
          academicYear: { select: { name: true, attendanceMode: true } },
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
      },
    },
  });

  if (!student) notFound();
  const enrollment = student.enrollments[0] ?? null;

  if (tenant.role === "TEACHER") {
    const teacher = await requireCurrentTeacher(tenant.schoolId);
    const hasAccess = enrollment
      ? Boolean(
          await prisma.$transaction([
            prisma.ptmBooking.findFirst({
              where: {
                schoolId: tenant.schoolId,
                studentId: student.id,
                slot: { teacherId: teacher.id },
              },
              select: { id: true },
            }),
            prisma.classTeacherAssignment.findFirst({
              where: {
                schoolId: tenant.schoolId,
                academicYearId: enrollment.academicYearId,
                teacherId: teacher.id,
                classId: enrollment.classId,
                sectionId: enrollment.sectionId,
                active: true,
              },
              select: { id: true },
            }),
            prisma.teacherAllocation.findFirst({
              where: {
                schoolId: tenant.schoolId,
                teacherId: teacher.id,
                classId: enrollment.classId,
                sectionId: enrollment.sectionId,
              },
              select: { id: true },
            }),
          ]).then(([booking, classTeacher, allocation]) =>
            Boolean(booking || classTeacher || allocation),
          ),
        )
      : Boolean(
          await prisma.ptmBooking.findFirst({
            where: {
              schoolId: tenant.schoolId,
              studentId: student.id,
              slot: { teacherId: teacher.id },
            },
            select: { id: true },
          }),
        );

    if (!hasAccess) notFound();
  }

  const [attendance, examRows, latestSubjectRows, openFollowUps, remedialPlans] =
    enrollment
      ? await Promise.all([
          prisma.attendance
            .findMany({
              where: {
                schoolId: tenant.schoolId,
                studentId: student.id,
                session: {
                  schoolId: tenant.schoolId,
                  academicYearId: enrollment.academicYearId,
                },
              },
              select: {
                status: true,
                session: {
                  select: {
                    attendanceDate: true,
                    sessionType: true,
                    periodId: true,
                  },
                },
              },
              orderBy: { updatedAt: "asc" },
            })
            .then((rows) =>
              calculateAttendance(rows, enrollment.academicYear.attendanceMode),
            )
            .catch(() => null),
          prisma
            .$queryRaw<PtmExamSnapshot[]>`
              WITH exams AS (
                SELECT id, name, "endDate"
                FROM "Exam"
                WHERE "schoolId" = ${tenant.schoolId}
                  AND "academicYearId" = ${enrollment.academicYearId}
                  AND status = 'COMPLETED'
                  AND active
                ORDER BY "endDate" DESC, id DESC
                LIMIT 10
              )
              SELECT
                e.name,
                e."endDate"::date::text AS date,
                count(*) FILTER (
                  WHERE m.status = 'ABSENT'
                    OR (m.status = 'PRESENT' AND sc."assessmentType" = 'MARKS' AND m."marksObtained" < sc."passMarks")
                )::int AS failed,
                count(*) FILTER (
                  WHERE m.id IS NULL
                    OR (m.status = 'PRESENT' AND (
                      (sc."assessmentType" = 'MARKS' AND m."marksObtained" IS NULL)
                      OR (sc."assessmentType" = 'GRADE' AND nullif(btrim(m.grade), '') IS NULL)
                    ))
                )::int AS pending,
                (
                  sum(CASE WHEN sc."assessmentType" = 'MARKS' AND m.status = 'PRESENT' THEN coalesce(m."marksObtained", 0) ELSE 0 END) * 100
                  / nullif(sum(CASE WHEN sc."assessmentType" = 'MARKS' AND m.status IN ('PRESENT', 'ABSENT') THEN sc."maxMarks" ELSE 0 END), 0)
                )::float8 AS score
              FROM exams e
              JOIN "ExamSchedule" sc
                ON sc."examId" = e.id
                AND sc."schoolId" = ${tenant.schoolId}
                AND sc."classId" = ${enrollment.classId}
                AND (sc."sectionId" IS NULL OR sc."sectionId" = ${enrollment.sectionId})
              LEFT JOIN "StudentExamMark" m
                ON m."examScheduleId" = sc.id
                AND m."studentEnrollmentId" = ${enrollment.id}
                AND m."schoolId" = ${tenant.schoolId}
              GROUP BY e.id, e.name, e."endDate"
              ORDER BY e."endDate" ASC, e.id ASC
            `
            .catch(() => [] as PtmExamSnapshot[]),
          prisma.studentExamMark
            .findMany({
              where: {
                schoolId: tenant.schoolId,
                studentEnrollmentId: enrollment.id,
                examSchedule: {
                  schoolId: tenant.schoolId,
                  exam: {
                    schoolId: tenant.schoolId,
                    academicYearId: enrollment.academicYearId,
                    status: "COMPLETED",
                    active: true,
                  },
                },
              },
              orderBy: [
                { examSchedule: { exam: { endDate: "desc" } } },
                { examSchedule: { subject: { name: "asc" } } },
              ],
              take: 30,
              select: {
                marksObtained: true,
                grade: true,
                status: true,
                examSchedule: {
                  select: {
                    assessmentType: true,
                    maxMarks: true,
                    passMarks: true,
                    exam: { select: { id: true, name: true } },
                    subject: { select: { name: true } },
                  },
                },
              },
            })
            .catch(() => []),
          prisma.studentFollowUp
            .findMany({
              where: {
                schoolId: tenant.schoolId,
                enrollmentId: enrollment.id,
                status: { in: ["OPEN", "IN_PROGRESS"] },
              },
              select: { source: true, status: true, dueDate: true },
              orderBy: [{ dueDate: "asc" }, { id: "asc" }],
              take: 10,
            })
            .catch(() => []),
          getImprovementEvidence({
            schoolId: tenant.schoolId,
            enrollmentId: enrollment.id,
          }).catch(() => []),
        ])
      : [null, [] as PtmExamSnapshot[], [], [], []];

  // Keep subject marks from the most recent completed exam that has recorded marks.
  const latestExamIdWithMarks = latestSubjectRows[0]?.examSchedule.exam.id ?? null;
  const subjectSnapshots: PtmSubjectSnapshot[] = latestSubjectRows
    .filter((row) => row.examSchedule.exam.id === latestExamIdWithMarks)
    .map((row) => {
      const maxMarks = Number(row.examSchedule.maxMarks);
      const passMarks =
        row.examSchedule.passMarks === null
          ? null
          : Number(row.examSchedule.passMarks);
      const marksObtained =
        row.marksObtained === null ? null : Number(row.marksObtained);
      const isNumeric = row.examSchedule.assessmentType === "MARKS";
      const percentage =
        isNumeric &&
        row.status === "PRESENT" &&
        marksObtained !== null &&
        maxMarks > 0
          ? (marksObtained / maxMarks) * 100
          : null;
      const isFailed =
        row.status === "ABSENT" ||
        (isNumeric &&
          row.status === "PRESENT" &&
          marksObtained !== null &&
          passMarks !== null &&
          marksObtained < passMarks);
      return {
        subjectName: row.examSchedule.subject.name,
        examName: row.examSchedule.exam.name,
        marksObtained,
        maxMarks,
        passMarks,
        status: row.status,
        grade: row.grade,
        percentage,
        isFailed,
      };
    });

  const { strengths, focusAreas } = computeSubjectHighlights(subjectSnapshots);
  const scoreDelta = decisionScoreChange(examRows);
  const latestExam =
    [...examRows].reverse().find((exam) => exam.pending === 0 && exam.score !== null) ??
    examRows[examRows.length - 1] ??
    null;

  const followUpSummaries = openFollowUps.map((task) => ({
    source: task.source,
    status: task.status,
    dueDate: task.dueDate.toISOString(),
  }));

  const talkingPoints = buildPtmTalkingPoints({
    attendance: attendance
      ? {
          total: attendance.total,
          present: attendance.present,
          absent: attendance.absent,
          late: attendance.late,
          attendancePercentage: attendance.attendancePercentage,
        }
      : null,
    scoreDelta,
    latestExam,
    strengths,
    focusAreas,
    openFollowUps: followUpSummaries,
    remedialPlanCount: remedialPlans.length,
  });

  const studentName = student.fullName ?? student.admissionNo;
  const classSection = enrollment
    ? `${enrollment.class.name} - ${enrollment.section.name}`
    : "No active enrollment";
  const academicYear = enrollment?.academicYear.name ?? "Current year";

  const whatsAppSummary = formatPtmWhatsAppSummary({
    schoolName: tenant.school.name,
    studentName,
    admissionNo: student.admissionNo,
    classSection,
    academicYear,
    attendance: attendance
      ? {
          total: attendance.total,
          present: attendance.present,
          absent: attendance.absent,
          late: attendance.late,
          attendancePercentage: attendance.attendancePercentage,
        }
      : null,
    latestExam,
    scoreDelta,
    strengths,
    focusAreas,
    talkingPoints,
  });

  return (
    <PageContainer>
      <div className="schooldb-print-sheet space-y-4 sm:space-y-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:mb-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
            1-Click PTM Briefing
          </p>
          <h1 className="text-2xl font-bold tracking-tight">{studentName}</h1>
          <p className="text-sm text-muted-foreground">
            {student.admissionNo} · {classSection}
            {enrollment?.rollNo ? ` · Roll ${enrollment.rollNo}` : ""} ·{" "}
            {academicYear}
          </p>
        </div>
        <PtmBriefingActions
          schoolSlug={schoolSlug}
          studentId={student.id}
          whatsAppSummary={whatsAppSummary}
        />
      </div>

      {/* Printable Header Strip */}
      <div className="mb-5 rounded-2xl border border-border/80 bg-card p-5 shadow-xs print:rounded-lg print:border-slate-300 print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
          <div>
            <p className="text-sm font-bold">{tenant.school.name}</p>
            <p className="text-xs text-muted-foreground">
              Parent-Teacher Meeting Briefing Sheet
            </p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>Prepared: {formatIstDate(new Date())}</p>
            <p>Fees &amp; sensitive records excluded</p>
          </div>
        </div>

        {/* 4 Executive KPI Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border/75 bg-muted/20 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Attendance</span>
              <CalendarCheck2 className="size-4 text-primary" />
            </div>
            <p className="mt-1 text-2xl font-black tabular-nums">
              {attendance?.total
                ? `${attendance.attendancePercentage.toFixed(1)}%`
                : "N/A"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {attendance?.total
                ? `${attendance.absent} absent · ${attendance.late} late · ${attendance.total} marked`
                : "No marked sessions yet"}
            </p>
          </div>

          <div className="rounded-xl border border-border/75 bg-muted/20 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Latest Exam Avg</span>
              <Award className="size-4 text-primary" />
            </div>
            <p className="mt-1 text-2xl font-black tabular-nums">
              {latestExam?.score !== null && latestExam?.score !== undefined
                ? `${latestExam.score.toFixed(1)}%`
                : "N/A"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {latestExam ? latestExam.name : "No completed exams"}
            </p>
          </div>

          <div className="rounded-xl border border-border/75 bg-muted/20 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Score Trend</span>
              {scoreDelta !== null && scoreDelta < 0 ? (
                <TrendingDown className="size-4 text-rose-600" />
              ) : (
                <TrendingUp className="size-4 text-emerald-600" />
              )}
            </div>
            <p className="mt-1 text-2xl font-black tabular-nums">
              {scoreDelta === null
                ? "N/A"
                : `${scoreDelta > 0 ? "+" : ""}${scoreDelta.toFixed(1)} pts`}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              First vs latest comparable exam
            </p>
          </div>

          <div className="rounded-xl border border-border/75 bg-muted/20 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Open Follow-ups</span>
              <ClipboardList className="size-4 text-primary" />
            </div>
            <p className="mt-1 text-2xl font-black tabular-nums">
              {openFollowUps.length}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {remedialPlans.length} remedial plan
              {remedialPlans.length === 1 ? "" : "s"} recorded
            </p>
          </div>
        </div>
      </div>

      {/* Talking Points */}
      <div className="mb-5 rounded-2xl border border-border/80 bg-card p-5 shadow-xs print:rounded-lg print:border-slate-300 print:shadow-none">
        <div className="mb-3 flex items-center gap-2">
          <MessageSquareText className="size-4 text-primary" />
          <h2 className="text-base font-semibold">Suggested Talking Points</h2>
        </div>
        <div className="grid gap-2.5 md:grid-cols-2">
          {talkingPoints.map((point, index) => (
            <div
              key={`${point.category}-${index}`}
              className={`rounded-xl border border-l-4 border-border/70 p-3.5 ${TALKING_POINT_STYLES[point.category]}`}
            >
              <p className="text-sm font-semibold text-foreground">{point.title}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {point.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Subject Highlights */}
      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs print:rounded-lg print:border-slate-300 print:shadow-none">
          <div className="mb-3 flex items-center gap-2">
            <Award className="size-4 text-emerald-600" />
            <h2 className="text-base font-semibold">Strengths</h2>
          </div>
          {strengths.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No subjects scored 75% or above in the latest completed exam yet.
            </p>
          ) : (
            <div className="space-y-2">
              {strengths.map((subject) => (
                <div
                  key={`${subject.examName}-${subject.subjectName}`}
                  className="flex items-center justify-between rounded-xl border border-emerald-200/70 bg-emerald-50/40 px-3.5 py-2.5 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/20"
                >
                  <div>
                    <p className="font-semibold">{subject.subjectName}</p>
                    <p className="text-xs text-muted-foreground">
                      {subject.examName}
                    </p>
                  </div>
                  <Badge variant="outline" className="tabular-nums text-emerald-700 dark:text-emerald-300">
                    {subject.marksObtained}/{subject.maxMarks} (
                    {(subject.percentage ?? 0).toFixed(0)}%)
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs print:rounded-lg print:border-slate-300 print:shadow-none">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-600" />
            <h2 className="text-base font-semibold">Focus Areas</h2>
          </div>
          {focusAreas.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No failed or below-60% subjects in the latest completed exam.
            </p>
          ) : (
            <div className="space-y-2">
              {focusAreas.map((subject) => (
                <div
                  key={`${subject.examName}-${subject.subjectName}`}
                  className="flex items-center justify-between rounded-xl border border-amber-200/70 bg-amber-50/40 px-3.5 py-2.5 text-sm dark:border-amber-900/60 dark:bg-amber-950/20"
                >
                  <div>
                    <p className="font-semibold">{subject.subjectName}</p>
                    <p className="text-xs text-muted-foreground">
                      {subject.examName}
                    </p>
                  </div>
                  <Badge variant="outline" className="tabular-nums text-amber-700 dark:text-amber-300">
                    {subject.status === "ABSENT"
                      ? "Absent"
                      : `${subject.marksObtained}/${subject.maxMarks} (${(subject.percentage ?? 0).toFixed(0)}%)`}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Exam History */}
      {examRows.length > 0 && (
        <div className="mb-5 rounded-2xl border border-border/80 bg-card p-5 shadow-xs print:rounded-lg print:border-slate-300 print:shadow-none">
          <div className="mb-3 flex items-center gap-2">
            <BookOpenCheck className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Completed Exam History</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border/70 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Exam</th>
                  <th className="py-2 pr-4 font-semibold">Date</th>
                  <th className="py-2 pr-4 font-semibold">Average</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {examRows.map((exam, idx) => (
                  <tr key={`${exam.name}-${exam.date}-${idx}`}>
                    <td className="py-2.5 pr-4 font-medium">{exam.name}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {formatIstDate(exam.date)}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">
                      {exam.score === null
                        ? "Grade only"
                        : `${exam.score.toFixed(1)}%`}
                    </td>
                    <td className="py-2.5">
                      {exam.pending > 0
                        ? `${exam.pending} pending`
                        : exam.failed > 0
                          ? `${exam.failed} failed/absent`
                          : "All passed"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Sign-off & Parent Action Plan */}
      <div className="rounded-2xl border border-dashed border-border bg-card p-5 print:rounded-lg print:border-slate-400">
        <h2 className="text-sm font-semibold">
          Meeting Notes &amp; Agreed Action Plan
        </h2>
        <div className="mt-3 space-y-5">
          <div className="border-b border-border/80 pb-2 text-xs text-muted-foreground">
            Key parent feedback / concerns:
          </div>
          <div className="border-b border-border/80 pb-2 text-xs text-muted-foreground">
            Home support commitment &amp; next check-in date:
          </div>
          <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-muted-foreground">
            <div className="border-t border-border pt-2">Parent Signature</div>
            <div className="border-t border-border pt-2">Teacher Signature</div>
          </div>
        </div>
      </div>
      </div>
    </PageContainer>
  );
}
