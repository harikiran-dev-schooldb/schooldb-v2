import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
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
          ring: "ring-border",
          icon: "bg-muted text-muted-foreground",
          bar: "bg-slate-400",
        }
      : pct >= 85
        ? {
            text: "text-emerald-600 dark:text-emerald-400",
            ring: "ring-emerald-500/20",
            icon: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
            bar: "bg-gradient-to-r from-emerald-500 to-teal-400",
          }
        : pct >= 75
          ? {
              text: "text-amber-600 dark:text-amber-400",
              ring: "ring-amber-500/20",
              icon: "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
              bar: "bg-gradient-to-r from-amber-500 to-orange-400",
            }
          : {
              text: "text-rose-600 dark:text-rose-400",
              ring: "ring-rose-500/20",
              icon: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
              bar: "bg-gradient-to-r from-rose-500 to-pink-500",
            };

  const deltaTone =
    delta === null || delta === 0
      ? {
          text: "text-foreground",
          ring: "ring-indigo-500/15",
          icon: "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
        }
      : delta > 0
        ? {
            text: "text-emerald-600 dark:text-emerald-400",
            ring: "ring-emerald-500/20",
            icon: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
          }
        : {
            text: "text-rose-600 dark:text-rose-400",
            ring: "ring-rose-500/20",
            icon: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
          };

  return (
    <section
      aria-label="Student intervention evidence"
      className="mb-4 overflow-hidden rounded-2xl border bg-card shadow-sm print:hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/20 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
            <Sparkles className="size-4.5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
              Student overview
            </p>
            <h2 className="text-base font-bold tracking-tight">
              Learning &amp; Attendance Evidence
            </h2>
          </div>
        </div>
        <span className="rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
          {enrollment.academicYear.name} · Staff review only
        </span>
      </div>

      <div className="space-y-5 p-5">
        {/* Top Executive KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          {props.attendance && (
            <div
              className={`rounded-2xl border bg-card p-4 shadow-xs ring-1 ${attendanceTone.ring}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                    Attendance Rate
                  </h3>
                  <p
                    className={`mt-1.5 text-3xl font-black tracking-tight tabular-nums ${attendanceTone.text}`}
                  >
                    {attendance?.total
                      ? `${attendance.attendancePercentage.toFixed(1)}%`
                      : "N/A"}
                  </p>
                </div>
                <div
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${attendanceTone.icon}`}
                >
                  <CalendarCheck2 className="size-5" />
                </div>
              </div>
              {pct !== null && (
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${attendanceTone.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
              <p className="mt-2.5 text-xs text-muted-foreground">
                {attendance?.total
                  ? `${attendance.absent} absent · ${attendance.late} late · ${attendance.total} marked opportunities`
                  : "No usable attendance evidence"}
              </p>
            </div>
          )}

          {props.academics && (
            <div
              className={`rounded-2xl border bg-card p-4 shadow-xs ring-1 ${deltaTone.ring}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                    Numeric Score Trend
                  </h3>
                  <p
                    className={`mt-1.5 text-3xl font-black tracking-tight tabular-nums ${deltaTone.text}`}
                  >
                    {delta === null
                      ? "N/A"
                      : `${delta > 0 ? "+" : ""}${delta.toFixed(1)} pts`}
                  </p>
                </div>
                <div
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${deltaTone.icon}`}
                >
                  {delta !== null && delta < 0 ? (
                    <TrendingDown className="size-5" />
                  ) : (
                    <TrendingUp className="size-5" />
                  )}
                </div>
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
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
                      ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                      : scorePct >= 55
                        ? "bg-gradient-to-r from-amber-500 to-orange-400"
                        : "bg-gradient-to-r from-rose-500 to-pink-500";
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
                      <span className="ml-2 font-mono text-xs text-muted-foreground">
                        {e.date}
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
          <div className="grid gap-4 lg:grid-cols-2">
            {props.academics && props.followUps && (
              <div className="rounded-2xl border bg-muted/15 p-4">
                <div className="flex items-center gap-2">
                  <BookOpenCheck className="size-4 text-indigo-600 dark:text-indigo-400" />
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
                        className="rounded-xl border bg-card p-3 text-xs"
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
              <div className="flex flex-col justify-between rounded-2xl border bg-muted/15 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="size-4 text-violet-600 dark:text-violet-400" />
                      <h3 className="text-sm font-semibold">
                        Open Interventions
                      </h3>
                    </div>
                    {tasks && tasks.length > 0 && (
                      <span className="rounded-full bg-indigo-500/12 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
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
                          className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-foreground">
                            {t.source === "EXAM_FAILURE"
                              ? "Academic support"
                              : "Attendance support"}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {t.status === "OPEN" ? "Open" : "In progress"} · due{" "}
                            {t.dueDate.toISOString().slice(0, 10)}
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
                    className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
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
