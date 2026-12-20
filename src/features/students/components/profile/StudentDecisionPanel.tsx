import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { decisionScoreChange } from "@/features/reports/decision-metrics";
import { getImprovementEvidence } from "@/features/student-follow-ups/improvement-evidence";
import { calculateAttendance } from "@/features/attendance/services/attendance-calculator";

type Props = { schoolId:string;schoolSlug:string;studentId:string;attendance:boolean;academics:boolean;followUps:boolean };

export async function StudentDecisionPanel(props:Props) {
  if (!props.attendance && !props.academics && !props.followUps) return null;
  const enrollment = await prisma.studentEnrollment.findFirst({
    where:{schoolId:props.schoolId,studentId:props.studentId,active:true,student:{schoolId:props.schoolId,status:"ACTIVE"},academicYear:{schoolId:props.schoolId,active:true}},
    orderBy:{createdAt:"desc"},
    select:{id:true,classId:true,sectionId:true,academicYearId:true,academicYear:{select:{name:true,attendanceMode:true}}}
  });
  if (!enrollment) return null;
  const [plans, attendance, exams, tasks] = await Promise.all([
    props.academics && props.followUps ? getImprovementEvidence({schoolId:props.schoolId,enrollmentId:enrollment.id}).catch(()=>null) : null,
    props.attendance ? prisma.attendance.findMany({
      where:{schoolId:props.schoolId,studentId:props.studentId,session:{schoolId:props.schoolId,academicYearId:enrollment.academicYearId}},
      select:{status:true,session:{select:{attendanceDate:true,sessionType:true,periodId:true}}},
      orderBy:{updatedAt:"asc"}
    }).then(rows=>calculateAttendance(rows,enrollment.academicYear.attendanceMode)).catch(()=>null) : null,
    props.academics ? prisma.$queryRaw<{name:string;date:string;failed:number;pending:number;score:number|null}[]>`
      WITH exams AS (SELECT id,name,"endDate" FROM "Exam" WHERE "schoolId"=${props.schoolId} AND "academicYearId"=${enrollment.academicYearId} AND status='COMPLETED' AND active ORDER BY "endDate" DESC,id DESC LIMIT 12)
      SELECT e.name,e."endDate"::date::text AS date,
        count(*) FILTER(WHERE m.status='ABSENT' OR (m.status='PRESENT' AND sc."assessmentType"='MARKS' AND m."marksObtained"<sc."passMarks"))::int AS failed,
        count(*) FILTER(WHERE m.id IS NULL OR (m.status='PRESENT' AND ((sc."assessmentType"='MARKS' AND m."marksObtained" IS NULL) OR (sc."assessmentType"='GRADE' AND nullif(btrim(m.grade),'') IS NULL))))::int AS pending,
        (sum(CASE WHEN sc."assessmentType"='MARKS' AND m.status='PRESENT' THEN coalesce(m."marksObtained",0) ELSE 0 END)*100/nullif(sum(CASE WHEN sc."assessmentType"='MARKS' AND m.status IN ('PRESENT','ABSENT') THEN sc."maxMarks" ELSE 0 END),0))::float8 AS score
      FROM exams e JOIN "ExamSchedule" sc ON sc."examId"=e.id AND sc."schoolId"=${props.schoolId} AND sc."classId"=${enrollment.classId} AND (sc."sectionId" IS NULL OR sc."sectionId"=${enrollment.sectionId})
      LEFT JOIN "StudentExamMark" m ON m."examScheduleId"=sc.id AND m."studentEnrollmentId"=${enrollment.id} AND m."schoolId"=${props.schoolId}
      GROUP BY e.id,e.name,e."endDate" ORDER BY e."endDate",e.id
    `.catch(()=>null) : null,
    props.followUps ? prisma.studentFollowUp.findMany({
      where:{schoolId:props.schoolId,enrollmentId:enrollment.id,teacher:{schoolId:props.schoolId},status:{in:["OPEN","IN_PROGRESS"]},source:{in:[...(props.academics?["EXAM_FAILURE" as const]:[]),...(props.attendance?["LOW_ATTENDANCE" as const]:[])]}},
      select:{id:true,source:true,status:true,dueDate:true},orderBy:[{dueDate:"asc"},{id:"asc"}],take:10
    }).catch(()=>null) : null,
  ]);
  const delta=decisionScoreChange(exams??[]);
  const attendanceTone = !attendance?.total
    ? "text-foreground"
    : attendance.attendancePercentage >= 85
      ? "text-emerald-700 dark:text-emerald-400"
      : attendance.attendancePercentage >= 75
        ? "text-amber-700 dark:text-amber-400"
        : "text-rose-700 dark:text-rose-400";
  const deltaTone = delta === null || delta === 0
    ? "text-foreground"
    : delta > 0
      ? "text-emerald-700 dark:text-emerald-400"
      : "text-rose-700 dark:text-rose-400";
  return <section aria-label="Student intervention evidence" className="mb-4 space-y-4 rounded-2xl border bg-card p-4 sm:p-5 print:hidden">
    <header><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">Student 360° · Decision intelligence</p><h2 className="mt-0.5 text-lg font-bold">Learning and attendance evidence</h2><p className="text-xs text-muted-foreground">{enrollment.academicYear.name} · Current enrollment · Staff review only</p></header>
    <div className="grid gap-3 sm:grid-cols-2">
      {props.attendance && <div className="rounded-xl border bg-muted/20 p-3.5"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Attendance</h3><p className={`mt-1 text-2xl font-black tabular-nums ${attendanceTone}`}>{attendance?.total?attendance.attendancePercentage.toFixed(1)+"%":"N/A"}</p><p className="mt-1 text-xs text-muted-foreground">{attendance?.total?attendance.absent+" absent · "+attendance.late+" late · "+attendance.total+" marked opportunities":"No usable attendance evidence"}</p></div>}
      {props.academics && <div className="rounded-xl border bg-muted/20 p-3.5"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Numeric score change</h3><p className={`mt-1 text-2xl font-black tabular-nums ${deltaTone}`}>{delta===null?"N/A":(delta>0?"+":"")+delta.toFixed(1)+" pts"}</p><p className="mt-1 text-xs text-muted-foreground">First to latest comparable complete exam; subjects and difficulty may differ.</p></div>}
    </div>
    {props.academics && <div className="space-y-2">{exams?.length?exams.map((e,i)=>{
      const pct = e.score === null ? null : Math.max(0, Math.min(100, e.score));
      const barTone = pct === null ? "bg-slate-300" : pct >= 75 ? "bg-emerald-500" : pct >= 55 ? "bg-amber-500" : "bg-rose-500";
      const scoreTone = pct === null ? "text-muted-foreground" : pct >= 75 ? "text-emerald-700 dark:text-emerald-400" : pct >= 55 ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400";
      return <div key={i} className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/25 px-3.5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <span className="font-semibold text-foreground">{e.name}</span>
          <span className="ml-2 text-xs text-muted-foreground">{e.date}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {e.pending ? (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">{e.pending} pending</span>
          ) : (
            <>
              {pct !== null && (
                <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-slate-200/80 sm:block dark:bg-slate-800">
                  <div className={`h-full rounded-full ${barTone}`} style={{ width: `${pct}%` }} />
                </div>
              )}
              <span className={`min-w-12 text-right font-bold tabular-nums ${scoreTone}`}>
                {e.score === null ? "Grade only" : `${e.score.toFixed(1)}%`}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${e.failed > 0 ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"}`}>
                {e.failed === 0 ? "0 failed" : `${e.failed} failed/absent`}
              </span>
            </>
          )}
        </div>
      </div>;
    }):<p className="text-sm text-muted-foreground">No completed examination evidence available.</p>}</div>}
    {props.academics && props.followUps && <div className="space-y-2"><h3 className="font-semibold">Remedial learning plans</h3>{plans === null ? <p className="text-sm text-muted-foreground">Learning plan evidence unavailable.</p> : plans.length === 0 ? <p className="text-sm text-muted-foreground">No numeric learning plans recorded.</p> : plans.map(p=><div key={p.id} className="rounded-lg border p-3 text-sm"><p className="font-medium">{p.subject} · {p.status}</p><p className="tabular-nums">Baseline {p.baseline ?? "N/A"}% · Target {p.target}% · {p.reassessment === null ? "Awaiting reassessment" : `${p.reassessmentExam}: ${p.reassessment}%`}</p><p className="text-xs text-muted-foreground">{p.parentContacted ? "Parent contact recorded" : "Parent contact not recorded"}</p></div>)}</div>}
    {props.followUps && <div className="space-y-2"><h3 className="font-semibold">Open interventions</h3>{tasks===null?<p className="text-sm text-muted-foreground">Intervention data unavailable.</p>:tasks.length===0?<p className="text-sm text-muted-foreground">No open tasks in accessible categories.</p>:tasks.map(t=><p key={t.id} className="text-sm">{t.source==="EXAM_FAILURE"?"Academic support":"Attendance support"} · {t.status==="OPEN"?"Open":"In progress"} · due {t.dueDate.toISOString().slice(0,10)}</p>)}<Link className="text-sm text-primary underline" href={`/${props.schoolSlug}/student-follow-ups`}>Review follow-up workspace</Link>{tasks?.length===10&&<p className="text-xs text-muted-foreground">Showing up to 10 tasks.</p>}</div>}
    <p className="text-xs text-muted-foreground">Evidence is not a diagnosis or automatic risk score. Fees and sensitive personal information are excluded.</p>
  </section>;
}
