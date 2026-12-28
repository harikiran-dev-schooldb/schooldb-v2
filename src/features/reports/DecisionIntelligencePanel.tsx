import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { getDecisionEvidence, type DecisionScope } from "./decision-evidence";
import { getImprovementSummary } from "@/features/student-follow-ups/improvement-evidence";

const percent = (passed: number, completed: number) =>
  completed > 0 ? `${((passed * 100) / completed).toFixed(1)}%` : "Not available";

export async function DecisionIntelligencePanel(
  props: DecisionScope & { schoolSlug: string; canReviewFollowUps: boolean },
) {
  const [improvement, evidence, intervention] = await Promise.all([
    props.canReviewFollowUps
      ? getImprovementSummary(props).catch(() => null)
      : null,
    getDecisionEvidence(props).catch(() => null),
    props.canReviewFollowUps
      ? prisma.$queryRaw<
          {
            openTasks: number;
            overdueTasks: number;
            academicStudents: number;
            attendanceStudents: number;
            bothStudents: number;
          }[]
        >`
          WITH tasks AS (
            SELECT f."enrollmentId",f.source,f."dueDate" FROM "StudentFollowUp" f
            JOIN "StudentEnrollment" en ON en.id=f."enrollmentId" AND en."schoolId"=f."schoolId"
            JOIN "Class" c ON c.id=en."classId" AND c."schoolId"=en."schoolId"
            JOIN "AcademicBranch" b ON b.id=c."branchId" AND b."schoolId"=en."schoolId"
            JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
            WHERE f."schoolId"=${props.schoolId} AND en."academicYearId"=${props.academicYearId}
            AND en.active AND st.status='ACTIVE' AND f.status IN ('OPEN','IN_PROGRESS')
            AND (${props.syllabusId || null}::text IS NULL OR b."syllabusId"=${props.syllabusId || null})
            AND (${props.branchId || null}::text IS NULL OR c."branchId"=${props.branchId || null})
            AND (${props.classId || null}::text IS NULL OR en."classId"=${props.classId || null})
            AND (${props.sectionId || null}::text IS NULL OR en."sectionId"=${props.sectionId || null})
            AND f.source IN ('EXAM_FAILURE','LOW_ATTENDANCE')
          ), by_student AS (
            SELECT "enrollmentId",bool_or(source='EXAM_FAILURE') AS academic,bool_or(source='LOW_ATTENDANCE') AS attendance FROM tasks GROUP BY 1
          )
          SELECT (SELECT count(*)::int FROM tasks) AS "openTasks",
          (SELECT count(*)::int FROM tasks WHERE "dueDate"<(now() AT TIME ZONE 'Asia/Kolkata')::date) AS "overdueTasks",
          count(*) FILTER(WHERE academic)::int AS "academicStudents",
          count(*) FILTER(WHERE attendance)::int AS "attendanceStudents",
          count(*) FILTER(WHERE academic AND attendance)::int AS "bothStudents" FROM by_student
        `
          .then((rows) => rows[0] ?? null)
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  return (
    <Card
      aria-label="Academic decision intelligence"
      className="overflow-hidden border-border/80 bg-card shadow-xs print:hidden"
    >
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 bg-card px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            Evidence to action
          </p>
          <CardTitle className="mt-0.5 text-lg font-extrabold tracking-tight">
            Academic decision intelligence
          </CardTitle>
          <CardDescription className="mt-1">
            Latest 12 completed examinations in the selected report scope. Active enrollment cohort only.
          </CardDescription>
        </div>
        {props.canReviewFollowUps && (
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href={`/${props.schoolSlug}/student-follow-ups`}>
              Review student follow-ups
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {improvement && (
          <div className="space-y-3 rounded-2xl border border-border/75 bg-card p-4">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Academic improvement plans
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Same-subject reassessment evidence, active enrollments in selected year/class. Counts are plans, not unique students or proof of causation.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {Object.entries(improvement).map(([key, value]) => (
                <div
                  key={key}
                  className="rounded-xl border border-border/70 bg-muted/25 p-3"
                >
                  <p className="text-xl font-extrabold tracking-tight tabular-nums text-foreground">
                    {value}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                    {
                      {
                        plans: "Plans",
                        open: "Open",
                        reassessed: "Reassessed",
                        improved: "Improved",
                        targetMet: "Target met",
                        parentContacted: "Parent contacted",
                      }[key as keyof typeof improvement]
                    }
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {intervention && (
          <div className="space-y-3 rounded-2xl border border-border/75 bg-muted/15 p-4">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Current intervention queue
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Live open tasks in the selected year and class scope, independent of the historical report dates.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {[
                ["Open tasks", intervention.openTasks],
                ["Overdue tasks", intervention.overdueTasks],
                ["Academic support", intervention.academicStudents],
                ["Attendance support", intervention.attendanceStudents],
                ["Both signals", intervention.bothStudents],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-border/70 bg-card p-3"
                >
                  <p className="text-xl font-extrabold tracking-tight tabular-nums text-foreground">
                    {value}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {!evidence ? (
          <p role="status" className="text-sm text-muted-foreground">
            Decision evidence is temporarily unavailable. Refresh the page to retry.
          </p>
        ) : evidence.trend.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
            No completed examinations in this reporting period.
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                [
                  "Improving",
                  evidence.improving,
                  "Score increased by at least 5 points",
                ],
                [
                  "Declining",
                  evidence.declining,
                  "Score decreased by at least 5 points",
                ],
                [
                  "Comparable students",
                  evidence.compared,
                  "Complete numeric results in both endpoint exams",
                ],
              ].map(([label, value, detail]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-border/75 bg-muted/20 p-4"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {label}
                  </p>
                  <p className="mt-1.5 text-2xl font-black tracking-tight tabular-nums text-foreground">
                    {value}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/75">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-muted/45 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    {[
                      "Examination",
                      "Completed",
                      "Passed",
                      "Failed",
                      "Pending",
                      "Pass rate",
                    ].map((label) => (
                      <th key={label} scope="col" className="px-4 py-3">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {evidence.trend.map((exam) => {
                    const pct =
                      exam.completed > 0
                        ? Math.round((exam.passed * 100) / exam.completed)
                        : 0;
                    return (
                      <tr
                        key={exam.id}
                        className="transition-colors hover:bg-muted/25"
                      >
                        <th scope="row" className="px-4 py-3 font-semibold">
                          {exam.name}
                          <span className="block text-xs font-normal text-muted-foreground">
                            {exam.date}
                          </span>
                        </th>
                        <td className="px-4 py-3 tabular-nums">
                          {exam.completed}
                        </td>
                        <td className="px-4 py-3 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {exam.passed}
                        </td>
                        <td className="px-4 py-3 font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                          {exam.completed - exam.passed}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground">
                          {exam.pending}
                        </td>
                        <td className="min-w-36 px-4 py-3">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold tabular-nums">
                            <span>{percent(exam.passed, exam.completed)}</span>
                          </div>
                          {exam.completed > 0 && (
                            <div
                              aria-label={`${exam.name} pass rate`}
                              className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
                            >
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${Math.min(100, pct)}%` }}
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] leading-5 text-muted-foreground">
              Passing requires all assessed subjects to pass; absence counts as failure and missing entries remain pending. Score comparisons use numeric assessments from the first and last available completed exams, not causal evidence of teaching quality. Different subjects and assessment difficulty can affect comparisons. Fees are not used to classify academic performance.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
