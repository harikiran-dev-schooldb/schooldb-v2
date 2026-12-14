import { CalendarClock, ClipboardList, Clock3, Sparkles } from "lucide-react";
import Link from "next/link";
import { schoolExamToday, selectStudentExam } from "@/features/exams/services/student-exam-selection";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { studentExamService } from "@/features/exams/services/student-exam.service";
import { formatDate } from "@/lib/self-service-format";
import { requireStudentAccess } from "@/lib/student-access";

export default async function StudentExamsPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ exam?: string | string[] }>;
}) {
  const { schoolSlug, studentId } = await params;
  const { membership, enrollment } = await requireStudentAccess(schoolSlug, studentId);
  const options = enrollment ? await studentExamService.listScheduleExams(membership.schoolId, enrollment) : [];
  const query = await searchParams;
  const selected = selectStudentExam(options, query.exam);
  const schedules = enrollment && selected
    ? await studentExamService.listSchedule(membership.schoolId, enrollment, selected.id)
    : [];
  const orderedSchedules = schedules;
  const today = schoolExamToday();
  const nextExam = orderedSchedules.find(schedule => schedule.exam.status === "PUBLISHED" && schedule.examDate >= today);

  return (
    <SelfServicePage
      title="Exams"
      description="Choose an examination to see its subject-wise schedule."
    >
      {options.length > 0 && (
        <section className="rounded-[24px] border border-border/60 bg-card p-4 sm:p-5">
          <h2 className="font-bold">Select examination</h2>
          <p className="mt-1 text-sm text-muted-foreground">Latest examination selected by default. Choose an earlier assessment to view its timetable.</p>
          <nav aria-label="Examination filter" className="mt-4 flex flex-wrap gap-2">
            {options.map((exam, index) => (
              <Link key={exam.id} href={"?exam=" + encodeURIComponent(exam.id)} prefetch={false}
                aria-current={selected?.id === exam.id ? "page" : undefined}
                className={"rounded-xl border px-4 py-2.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary " + (selected?.id === exam.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted")}>
                {exam.name}{index === 0 && <span className="ml-2 text-[10px] opacity-80">Latest</span>}
              </Link>
            ))}
          </nav>
        </section>
      )}
      {schedules.length && selected ? (
        <>
          <section className="relative overflow-hidden rounded-[30px] border border-indigo-200/70 bg-gradient-to-br from-white via-indigo-50/80 to-amber-100/70 p-6 text-slate-950 shadow-[0_26px_70px_rgba(79,70,229,0.1)] sm:p-8">
            <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-amber-300/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-indigo-300/20 blur-3xl" />
            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-700"><Sparkles className="size-4" />{nextExam ? "Next examination" : "Selected examination"}</p>
                <h3 className="mt-4 text-3xl font-black tracking-[-0.04em] sm:text-4xl">{nextExam?.subject.name || selected.name}</h3>
                <p className="mt-2 text-sm text-slate-600">{nextExam ? `${selected.name} · ${formatDate(nextExam.examDate)}` : selected.status === "COMPLETED" ? "This examination is completed. Review its subject schedule below." : "No upcoming subjects in this examination."}</p>
              </div>
              {nextExam && <div className="rounded-2xl border border-white/80 bg-white/70 px-5 py-4 shadow-sm backdrop-blur-xl"><p className="text-xs font-semibold text-slate-500">Exam time</p><p className="mt-1 text-xl font-black text-slate-950">{nextExam.startTime || "To be announced"}{nextExam.endTime ? ` – ${nextExam.endTime}` : ""}</p></div>}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{selected.name} schedule</h2><p className="text-sm text-muted-foreground">{orderedSchedules.length} scheduled subjects</p></div>
          <div className="grid gap-4 md:grid-cols-2">
            {orderedSchedules.map((schedule) => (
              <article key={schedule.id} className="rounded-[24px] border border-border/60 bg-card/90 p-5 shadow-[0_16px_45px_rgba(15,23,42,0.055)]">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex gap-4">
                    <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-400">
                      <span className="text-[10px] font-black uppercase">{schedule.examDate.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</span>
                      <span className="text-xl font-black leading-none">{schedule.examDate.getUTCDate()}</span>
                    </span>
                    <div>
                      <h3 className="font-black tracking-[-0.015em]">{schedule.subject.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{schedule.exam.name}</p>
                    </div>
                  </div>
                  <Badge variant={schedule.exam.status === "COMPLETED" ? "success" : "info"}>{schedule.exam.status}</Badge>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border/60 pt-4 text-sm">
                  <p className="flex items-center gap-2 text-muted-foreground"><Clock3 className="size-4 text-primary" />{schedule.startTime || "Time pending"}{schedule.endTime ? ` – ${schedule.endTime}` : ""}</p>
                  <p className="flex items-center justify-end gap-2 font-semibold"><CalendarClock className="size-4 text-primary" />{schedule.assessmentType === "GRADE" ? "Grade assessment" : `${Number(schedule.maxMarks)} marks`}</p>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <Card className="rounded-[26px] border-border/60 bg-card/90">
          <CardContent className="p-0">
            <SelfServiceEmptyState
              icon={ClipboardList}
              title={selected ? "No schedule available" : "No published exams"}
              description={selected ? "No subjects are currently scheduled for this examination." : "Exam schedules will appear here after publication."}
            />
          </CardContent>
        </Card>
      )}
    </SelfServicePage>
  );
}
