import { CalendarClock, ClipboardList, Clock3, Sparkles } from "lucide-react";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { schoolExamToday, selectStudentExam } from "@/features/exams/services/student-exam-selection";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { studentExamService } from "@/features/exams/services/student-exam.service";
import { formatDate } from "@/lib/self-service-format";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";

export default async function StudentExamsPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ exam?: string | string[]; academicYearId?: string | string[] }>;
}) {
  const { schoolSlug, studentId } = await params;
  const query = await searchParams;
  const { membership, enrollment, years } = await studentWorkspaceYear(schoolSlug, studentId, query.academicYearId);
  const options = enrollment ? await studentExamService.listScheduleExams(membership.schoolId, enrollment) : [];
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
      <WorkspaceFilters filters={[
        { name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years, reset: ["exam"] },
        { name: "exam", label: "Examination", value: selected?.id ?? "", options: options.map((option, index) => ({ value: option.id, label: option.name + (index === 0 ? " · Latest" : "") })) },
      ]} />
      {schedules.length > 0 && selected ? (
        <>
          <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card to-primary/5 p-4 sm:p-5">
            <div className="relative flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300"><Sparkles className="size-4" />{nextExam ? "Next examination" : "Selected examination"}</p>
                <h3 className="mt-2 break-words text-2xl font-bold tracking-tight sm:text-3xl">{nextExam?.subject.name || selected.name}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{nextExam ? `${selected.name} · ${formatDate(nextExam.examDate)}` : selected.status === "COMPLETED" ? "This examination is completed. Review its subject schedule below." : "No upcoming subjects in this examination."}</p>
              </div>
              {nextExam && <div className="rounded-xl border border-border/70 bg-card px-4 py-3"><p className="text-xs font-semibold text-muted-foreground">Exam time</p><p className="mt-1 text-xl font-black text-foreground">{nextExam.startTime || "To be announced"}{nextExam.endTime ? ` – ${nextExam.endTime}` : ""}</p></div>}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{selected.name} schedule</h2><p className="text-sm text-muted-foreground">{orderedSchedules.length} scheduled subjects</p></div>
          <div className="grid gap-4 md:grid-cols-2">
            {orderedSchedules.map((schedule) => (
              <article key={schedule.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 gap-3">
                    <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-400">
                      <span className="text-[10px] font-black uppercase">{schedule.examDate.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</span>
                      <span className="text-xl font-black leading-none">{schedule.examDate.getUTCDate()}</span>
                    </span>
                    <div>
                      <h3 className="break-words font-semibold tracking-tight">{schedule.subject.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{schedule.exam.name}</p>
                    </div>
                  </div>
                  <Badge variant={schedule.exam.status === "COMPLETED" ? "success" : "info"}>{schedule.exam.status}</Badge>
                </div>
                <div className="mt-3 grid gap-2 border-t border-border/60 pt-3 text-sm sm:grid-cols-2">
                  <p className="flex items-center gap-2 text-muted-foreground"><Clock3 className="size-4 text-primary" />{schedule.startTime || "Time pending"}{schedule.endTime ? ` – ${schedule.endTime}` : ""}</p>
                  <p className="flex items-center gap-2 font-semibold sm:justify-end"><CalendarClock className="size-4 text-primary" />{schedule.assessmentType === "GRADE" ? "Grade assessment" : `${Number(schedule.maxMarks)} marks`}</p>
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
