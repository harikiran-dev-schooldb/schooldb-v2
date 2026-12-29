import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
  FileText,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { decisionScoreChange } from "@/features/reports/decision-metrics";
import { getImprovementEvidence } from "@/features/student-follow-ups/improvement-evidence";
import { calculateAttendance } from "@/features/attendance/services/attendance-calculator";

type Props = {
  schoolId: string;
  schoolSlug: string;
  studentId: string;
  attendance: boolean;
  academics: boolean;
  followUps: boolean;
};

function formatEvidenceDate(value: string | Date) {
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

export async function StudentDecisionPanel(props: Props) {
  if (!props.attendance && !props.academics && !props.followUps) return null;

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: {
      schoolId: props.schoolId,
      studentId: props.studentId,
      active: true,
      student: { schoolId: props.schoolId, status: "ACTIVE" },
      academicYear: { schoolId: props.schoolId, active: true },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      classId: true,
      sectionId: true,
      academicYearId: true,
      academicYear: { select: { name: true, attendanceMode: true } },
    },
  });
  if (!enrollment) return null;

  const [plans, attendance, exams, tasks] = await Promise.all([
    props.academics && props.followUps
      ? getImprovementEvidence({
          schoolId: props.schoolId,
          enrollmentId: enrollment.id,
        }).catch(() => null)
      : null,
    props.attendance
      ? prisma.attendance
          .findMany({
            where: {
              schoolId: props.schoolId,
              studentId: props.studentId,
              session: {
                schoolId: props.schoolId,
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
          .catch(() => null)
      : null,
    props.academics
      ? prisma
          .$queryRaw<
            {
              name: string;
              date: string;
              failed: number;
              pending: number;
              score: number | null;
            }[]
          >`
      WITH exams AS (SELECT id,name,"endDate" FROM "Exam" WHERE "schoolId"=${props.schoolId} AND "academicYearId"=${enrollment.academicYearId} AND status='COMPLETED' AND active ORDER BY "endDate" DESC,id DESC LIMIT 12)
      SELECT e.name,e."endDate"::date::text AS date,
        count(*) FILTER(WHERE m.status='ABSENT' OR (m.status='PRESENT' AND sc."assessmentType"='MARKS' AND m."marksObtained"<sc."passMarks"))::int AS failed,
        count(*) FILTER(WHERE m.id IS NULL OR (m.status='PRESENT' AND ((sc."assessmentType"='MARKS' AND m."marksObtained" IS NULL) OR (sc."assessmentType"='GRADE' AND nullif(btrim(m.grade),'') IS NULL))))::int AS pending,
        (sum(CASE WHEN sc."assessmentType"='MARKS' AND m.status='PRESENT' THEN coalesce(m."marksObtained",0) ELSE 0 END)*100/nullif(sum(CASE WHEN sc."assessmentType"='MARKS' AND m.status IN ('PRESENT','ABSENT') THEN sc."maxMarks" ELSE 0 END),0))::float8 AS score
      FROM exams e JOIN "ExamSchedule" sc ON sc."examId"=e.id AND sc."schoolId"=${props.schoolId} AND sc."classId"=${enrollment.classId} AND (sc."sectionId" IS NULL OR sc."sectionId"=${enrollment.sectionId})
      LEFT JOIN "StudentExamMark" m ON m."examScheduleId"=sc.id AND m."studentEnrollmentId"=${enrollment.id} AND m."schoolId"=${props.schoolId}
      GROUP BY e.id,e.name,e."endDate" ORDER BY e."endDate",e.id
    `
          .catch(() => null)
      : null,
    props.followUps
      ? prisma.studentFollowUp
          .findMany({
            where: {
              schoolId: props.schoolId,
              enrollmentId: enrollment.id,
              teacher: { schoolId: props.schoolId },
              status: { in: ["OPEN", "IN_PROGRESS"] },
              source: {
                in: [
                  ...(props.academics ? (["EXAM_FAILURE"] as const) : []),
                  ...(props.attendance ? (["LOW_ATTENDANCE"] as const) : []),
                ],
              },
            },
            select: { id: true, source: true, status: true, dueDate: true },
            orderBy: [{ dueDate: "asc" }, { id: "asc" }],
            take: 10,
          })
          .catch(() => null)
      : null,
  ]);

  const delta = decisionScoreChange(exams ?? []);
  const pct = attendance?.total
    ? Math.max(0, Math.min(100, attendance.attendancePercentage))
    : null;

  const attendanceTone =
    pct === null
      ? {
          text: "text-foreground",
          border: "border-t-[3px] border-t-border",
          icon: "bg-muted text-muted-foreground",
          bar: "bg-slate-400",
        }
      : pct >= 85
        ? {
            text: "text-emerald-700 dark:text-emerald-400",
            border: "border-t-[3px] border-t-emerald-600",
            icon: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
            bar: "bg-emerald-600",
          }
        : pct >= 75
          ? {
              text: "text-amber-700 dark:text-amber-400",
              border: "border-t-[3px] border-t-amber-500",
              icon: "bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
              bar: "bg-amber-500",
            }
          : {
              text: "text-rose-700 dark:text-rose-400",
              border: "border-t-[3px] border-t-rose-600",
              icon: "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
              bar: "bg-rose-600",
            };

  const deltaTone =
    delta === null || delta === 0
      ? {
          text: "text-foreground",
          border: "border-t-[3px] border-t-primary",
          icon: "bg-secondary text-primary",
        }
      : delta > 0
        ? {
            text: "text-emerald-700 dark:text-emerald-400",
            border: "border-t-[3px] border-t-emerald-600",
            icon: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
          }
        : {
            text: "text-rose-700 dark:text-rose-400",
            border: "border-t-[3px] border-t-rose-600",
            icon: "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
          };

  return (
    <section
      aria-label="Student intervention evidence"
      className="premium-card mb-3.5 overflow-hidden rounded-2xl border border-border/85 print:hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-muted/30 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Sparkles className="size-4.5" />
          </div>
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-primary">
              Student overview
            </p>
            <h2 className="text-sm font-bold tracking-tight sm:text-base">
              Learning &amp; Attendance Evidence
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/${props.schoolSlug}/ptm/briefing/${props.studentId}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-card px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-secondary/70"
          >
            <FileText className="size-3.5" />
            PTM Briefing
          </Link>
          <span className="rounded-full border border-border/80 bg-card/90 px-3 py-1 text-xs font-semibold text-muted-foreground">
            {enrollment.academicYear.name} · Staff review only
          </span>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {/* Top Executive KPI Cards */}
        <div className="grid gap-3 sm:grid-cols-2">
          {props.attendance && (
            <div
              className={`rounded-xl border border-border/80 bg-card p-3.5 shadow-xs ${attendanceTone.border}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Attendance Rate
                  </h3>
                  <p
                    className={`mt-1 text-2xl font-black tracking-tight tabular-nums sm:text-3xl ${attendanceTone.text}`}
                  >
                    {attendance?.total
                      ? `${attendance.attendancePercentage.toFixed(1)}%`
                      : "N/A"}
                  </p>
                </div>
                <div
                  className={`flex size-9 shrink-0 items-center justify-center rounded-lg shadow-xs ${attendanceTone.icon}`}
                >
                  <CalendarCheck2 className="size-4.5" />
                </div>
              </div>
              {pct !== null && (
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${attendanceTone.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                {attendance?.total
                  ? `${attendance.absent} absent · ${attendance.late} late · ${attendance.total} marked opportunities`
                  : "No usable attendance evidence"}
              </p>
            </div>
          )}

          {props.academics && (
            <div
              className={`rounded-xl border border-border/80 bg-card p-3.5 shadow-xs ${deltaTone.border}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Numeric Score Trend
                  </h3>
                  <p
                    className={`mt-1 text-2xl font-black tracking-tight tabular-nums sm:text-3xl ${deltaTone.text}`}
                  >
                    {delta === null
                      ? "N/A"
                      : `${delta > 0 ? "+" : ""}${delta.toFixed(1)} pts`}
                  </p>
                </div>
                <div
                  className={`flex size-9 shrink-0 items-center justify-center rounded-lg shadow-xs ${deltaTone.icon}`}
                >
                  {delta !== null && delta < 0 ? (
                    <TrendingDown className="size-4.5" />
                  ) : (
                    <TrendingUp className="size-4.5" />
                  )}
                </div>
              </div>
              <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
                First to latest comparable complete exam; subjects and difficulty
                may differ.
              </p>
            </div>
          )}
        </div>

        {/* Exam Performance Bars */}
        {props.academics && (
          <div className="space-y-2">
            {exams?.length ? (
              exams.map((e, i) => {
                const scorePct =
                  e.score === null ? null : Math.max(0, Math.min(100, e.score));
                const barTone =
                  scorePct === null
                    ? "bg-slate-300"
                    : scorePct >= 75
                      ? "bg-gradient-to-r from-emerald-500 to-brand-accent"
                      : scorePct >= 55
                        ? "bg-gradient-to-r from-amber-500 to-orange-400"
                        : "bg-gradient-to-r from-rose-500 to-brand-accent";
                const scoreTone =
                  scorePct === null
                    ? "text-muted-foreground"
                    : scorePct >= 75
                      ? "text-emerald-700 dark:text-emerald-400"
                      : scorePct >= 55
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-rose-700 dark:text-rose-400";

                return (
                  <div
                    key={i}
                    className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-muted/20 px-4 py-3 text-sm transition-colors hover:bg-muted/35 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-foreground">
                        {e.name}
                      </span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {formatEvidenceDate(e.date)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {e.pending ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
                          {e.pending} pending
                        </span>
                      ) : (
                        <>
                          {scorePct !== null && (
                            <div className="hidden h-2 w-28 overflow-hidden rounded-full bg-muted sm:block">
                              <div
                                className={`h-full rounded-full ${barTone}`}
                                style={{ width: `${scorePct}%` }}
                              />
                            </div>
                          )}
                          <span
                            className={`min-w-13 text-right font-bold tabular-nums ${scoreTone}`}
                          >
                            {e.score === null
                              ? "Grade only"
                              : `${e.score.toFixed(1)}%`}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                              e.failed > 0
                                ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                            }`}
                          >
                            {e.failed === 0
                              ? "0 failed"
                              : `${e.failed} failed/absent`}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                No completed examination evidence available.
              </p>
            )}
          </div>
        )}

        {/* Remedial Plans & Open Interventions */}
        {(props.followUps || (props.academics && props.followUps)) && (
          <div className="grid gap-3.5 lg:grid-cols-2">
            {props.academics && props.followUps && (
              <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 sm:p-4">
                <div className="flex items-center gap-2">
                  <BookOpenCheck className="size-4 text-primary" />
                  <h3 className="text-sm font-semibold">
                    Remedial Learning Plans
                  </h3>
                </div>
                <div className="mt-3 space-y-2">
                  {plans === null ? (
                    <p className="text-xs text-muted-foreground">
                      Learning plan evidence unavailable.
                    </p>
                  ) : plans.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No numeric learning plans recorded.
                    </p>
                  ) : (
                    plans.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-border/75 bg-card p-3 text-xs"
                      >
                        <p className="font-semibold text-foreground">
                          {p.subject} · {p.status}
                        </p>
                        <p className="mt-1 tabular-nums text-muted-foreground">
                          Baseline {p.baseline ?? "N/A"}% · Target {p.target}% ·{" "}
                          {p.reassessment === null
                            ? "Awaiting reassessment"
                            : `${p.reassessmentExam}: ${p.reassessment}%`}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {p.parentContacted
                            ? "Parent contact recorded"
                            : "Parent contact not recorded"}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {props.followUps && (
              <div className="flex flex-col justify-between rounded-xl border border-border/80 bg-muted/20 p-3.5 sm:p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="size-4 text-primary" />
                      <h3 className="text-sm font-semibold">
                        Open Interventions
                      </h3>
                    </div>
                    {tasks && tasks.length > 0 && (
                      <span className="rounded-full border border-primary/25 bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-secondary-foreground">
                        {tasks.length} open
                      </span>
                    )}
                  </div>
                  <div className="mt-3 space-y-2">
                    {tasks === null ? (
                      <p className="text-xs text-muted-foreground">
                        Intervention data unavailable.
                      </p>
                    ) : tasks.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No open tasks in accessible categories.
                      </p>
                    ) : (
                      tasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-card px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-foreground">
                            {t.source === "EXAM_FAILURE"
                              ? "Academic support"
                              : "Attendance support"}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {t.status === "OPEN" ? "Open" : "In progress"} · due{" "}
                            {formatEvidenceDate(t.dueDate)}
                          </span>
                        </div>
                      ))
                    )}
                    {tasks?.length === 10 && (
                      <p className="text-[11px] text-muted-foreground">
                        Showing up to 10 tasks.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-2">
                  <Link
                    href={`/${props.schoolSlug}/student-follow-ups`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/30 bg-card px-3.5 text-xs font-semibold text-primary transition-colors hover:bg-secondary/70 sm:min-h-8 sm:px-3"
                  >
                    Review follow-up workspace
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        <p className="border-t pt-3 text-[11px] text-muted-foreground">
          Evidence is not a diagnosis or automatic risk score. Fees and sensitive
          personal information are excluded.
        </p>
      </div>
    </section>
  );
}
