import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getDecisionEvidence, type DecisionScope } from "./decision-evidence";
import { getImprovementSummary } from "@/features/student-follow-ups/improvement-evidence";

const percent = (passed: number, completed: number) => completed > 0 ? (passed * 100 / completed).toFixed(1) + "%" : "Not available";

export async function DecisionIntelligencePanel(props: DecisionScope & { schoolSlug: string; canReviewFollowUps: boolean }) {
  const [improvement, evidence, intervention] = await Promise.all([
    props.canReviewFollowUps ? getImprovementSummary(props).catch(() => null) : null,
    getDecisionEvidence(props).catch(() => null),
    props.canReviewFollowUps ? prisma.$queryRaw<{ openTasks: number; overdueTasks: number; academicStudents: number; attendanceStudents: number; bothStudents: number }[]>`
      WITH tasks AS (
        SELECT f."enrollmentId",f.source,f."dueDate" FROM "StudentFollowUp" f
        JOIN "StudentEnrollment" en ON en.id=f."enrollmentId" AND en."schoolId"=f."schoolId"
        JOIN "Student" st ON st.id=en."studentId" AND st."schoolId"=en."schoolId"
        WHERE f."schoolId"=${props.schoolId} AND en."academicYearId"=${props.academicYearId}
        AND en.active AND st.status='ACTIVE' AND f.status IN ('OPEN','IN_PROGRESS')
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
    `.then(rows => rows[0] ?? null).catch(() => null) : Promise.resolve(null),
  ]);
  return (
    <section className="mt-4 space-y-4 rounded-2xl border bg-card p-4 sm:p-5 print:hidden" aria-label="Academic decision intelligence">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">SchoolDB 8.0 · Evidence to action</p>
          <h2 className="mt-1 text-xl font-bold">Academic decision intelligence</h2>
          <p className="mt-1 text-sm text-muted-foreground">Latest 12 completed examinations in the selected report scope. Active enrollment cohort only.</p>
        </div>
        {props.canReviewFollowUps && <Link href={`/${props.schoolSlug}/student-follow-ups`} className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Review student follow-ups</Link>}
      </header>
      {improvement && <div className="rounded-xl border p-3"><h3 className="font-semibold">Academic improvement plans</h3><p className="text-xs text-muted-foreground">Same-subject reassessment evidence, active enrollments in selected year/class. Counts are plans, not unique students or proof of causation.</p><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(improvement).map(([key,value])=><div key={key}><p className="text-xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{{plans:"Plans",open:"Open",reassessed:"Reassessed",improved:"Improved",targetMet:"Target met",parentContacted:"Parent contacted"}[key as keyof typeof improvement]}</p></div>)}</div></div>}
      {intervention && <div className="rounded-xl border bg-muted/20 p-3">
        <h3 className="font-semibold">Current intervention queue</h3>
        <p className="mt-1 text-xs text-muted-foreground">Live open tasks in the selected year and class scope, independent of the historical report dates.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ["Open tasks",intervention.openTasks],
            ["Overdue tasks",intervention.overdueTasks],
            ["Academic support",intervention.academicStudents],
            ["Attendance support",intervention.attendanceStudents],
            ["Both signals",intervention.bothStudents],
          ].map(([label,value]) => <div key={label}><p className="text-xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>)}
        </div>
      </div>}
      {!evidence ? <p role="status" className="text-sm text-muted-foreground">Decision evidence is temporarily unavailable. Refresh the page to retry.</p> : evidence.trend.length === 0 ? <p className="text-sm text-muted-foreground">No completed examinations in this reporting period.</p> : <>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["Improving", evidence.improving, "Score increased by at least 5 points"],
            ["Declining", evidence.declining, "Score decreased by at least 5 points"],
            ["Comparable students", evidence.compared, "Complete numeric results in both endpoint exams"],
          ].map(([label, value, detail]) => <div key={label} className="rounded-xl border p-3">
            <p className="text-sm font-medium">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{detail}</p>
          </div>)}
        </div>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-muted/50"><tr>{["Examination", "Completed", "Passed", "Failed", "Pending", "Pass rate"].map(label => <th key={label} scope="col" className="px-3 py-2 font-medium">{label}</th>)}</tr></thead>
            <tbody>{evidence.trend.map(exam => <tr key={exam.id} className="border-t">
              <th scope="row" className="px-3 py-3 font-medium">{exam.name}<span className="block text-xs text-muted-foreground">{exam.date}</span></th>
              <td className="px-3 py-3 tabular-nums">{exam.completed}</td><td className="px-3 py-3 tabular-nums">{exam.passed}</td>
              <td className="px-3 py-3 tabular-nums">{exam.completed - exam.passed}</td><td className="px-3 py-3 tabular-nums">{exam.pending}</td>
              <td className="min-w-28 px-3 py-3"><div className="tabular-nums">{percent(exam.passed, exam.completed)}</div>{exam.completed > 0 && <progress aria-label={exam.name + " pass rate"} className="h-2 w-full accent-primary" value={exam.passed} max={exam.completed}/>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">Passing requires all assessed subjects to pass; absence counts as failure and missing entries remain pending. Score comparisons use numeric assessments from the first and last available completed exams, not causal evidence of teaching quality. Different subjects and assessment difficulty can affect comparisons. Fees are not used to classify academic performance.</p>
      </>}
    </section>
  );
}
