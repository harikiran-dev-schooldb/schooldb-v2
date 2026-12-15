import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CalendarDays, ClipboardList } from "lucide-react";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { selectStudentExam } from "@/features/exams/services/student-exam-selection";
import { studentExamService } from "@/features/exams/services/student-exam.service";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const weekdayFormat = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  timeZone: "UTC",
});

function scheduleTime(start: string | null, end: string | null) {
  if (start && end) return `${start} – ${end}`;
  if (end) return `Ends at ${end}`;
  return start || "Time pending";
}

export default async function StudentExamsPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ exam?: string | string[]; academicYearId?: string | string[] }>;
}) {
  const [{ schoolSlug, studentId }, query] = await Promise.all([params, searchParams]);
  const { membership, enrollment, years } = await studentWorkspaceYear(schoolSlug, studentId, query.academicYearId);
  const exams = enrollment ? await studentExamService.listScheduleExams(membership.schoolId, enrollment) : [];
  const selected = query.exam === undefined ? null : selectStudentExam(exams, query.exam);
  const path = `/${schoolSlug}/my/${studentId}/exams`;
  const yearId = enrollment?.academicYearId;
  const yearQuery = yearId ? new URLSearchParams({ academicYearId: yearId }) : null;
  const listHref = yearQuery ? `${path}?${yearQuery}` : path;

  if (enrollment && selected) {
    const schedules = await studentExamService.listSchedule(membership.schoolId, enrollment, selected.id);

    return (
      <SelfServicePage
        title={selected.name}
        description={`Exam timetable · ${enrollment.class.name} · Section ${enrollment.section.name} · ${enrollment.academicYear.name}`}
        action={(
          <Button asChild variant="outline">
            <Link href={listHref}><ArrowLeft aria-hidden="true" className="size-4" />All exams</Link>
          </Button>
        )}
      >
        {schedules.length ? (
          <Card className="overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-5">
              <div>
                <h2 id="exam-timetable-title" className="font-semibold">Exam timetable</h2>
                <p className="mt-1 text-sm text-muted-foreground">{schedules.length} {schedules.length === 1 ? "paper" : "papers"} scheduled</p>
              </div>
              <Badge variant={selected.status === "COMPLETED" ? "secondary" : "default"}>
                {selected.status === "COMPLETED" ? "Completed" : "Published"}
              </Badge>
            </header>
            <div
              role="region"
              aria-labelledby="exam-timetable-title"
              tabIndex={0}
              className="overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <Table containerClassName="overflow-visible" aria-labelledby="exam-timetable-title">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Date</TableHead>
                    <TableHead scope="col">Subject</TableHead>
                    <TableHead scope="col">Time</TableHead>
                    <TableHead scope="col" className="text-right">Assessment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedules.map((schedule) => (
                    <TableRow key={schedule.id}>
                      <TableCell className="tabular-nums">
                        <time dateTime={schedule.examDate.toISOString().slice(0, 10)} className="block font-medium">{dateFormat.format(schedule.examDate)}</time>
                        <span className="block text-xs text-muted-foreground">{weekdayFormat.format(schedule.examDate)}</span>
                      </TableCell>
                      <TableCell className="min-w-28 font-semibold wrap-break-word whitespace-normal">{schedule.subject.name}</TableCell>
                      <TableCell className="tabular-nums">{scheduleTime(schedule.startTime, schedule.endTime)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {schedule.assessmentType === "GRADE" ? "Grade assessment" : `${schedule.maxMarks} marks`}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        ) : (
          <Card>
            <SelfServiceEmptyState icon={CalendarDays} title="No timetable available" description="There are no scheduled papers for this examination." />
          </Card>
        )}
      </SelfServicePage>
    );
  }

  return (
    <SelfServicePage title="Exams" description="Open an examination to view its timetable.">
      {yearId && <WorkspaceFilters filters={[
        { name: "academicYearId", label: "Academic year", value: yearId, options: years, reset: ["exam"] },
      ]} />}
      {enrollment && exams.length ? (
        <section aria-labelledby="exam-list-title" className="space-y-3">
          <h2 id="exam-list-title" className="text-lg font-semibold">{exams.length} {exams.length === 1 ? "examination" : "examinations"}</h2>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {exams.map((exam) => {
              const examQuery = new URLSearchParams({ academicYearId: enrollment.academicYearId, exam: exam.id });
              return (
                <Card key={exam.id} className="overflow-hidden">
                  <div aria-hidden="true" className="h-1 bg-gradient-to-r from-primary via-primary/70 to-emerald-400" />
                  <CardContent className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Badge variant={exam.status === "COMPLETED" ? "secondary" : "default"}>
                          {exam.status === "COMPLETED" ? "Completed" : "Published"}
                        </Badge>
                        <h3 className="mt-2 wrap-break-word text-lg font-semibold tracking-tight">{exam.name}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">{enrollment.academicYear.name}</p>
                      </div>
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                        <ClipboardList aria-hidden="true" className="size-5" />
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl border bg-muted/35 p-3">
                        <dt className="text-xs text-muted-foreground">Start</dt>
                        <dd className="mt-1 text-sm font-semibold">{exam.startDate ? dateFormat.format(exam.startDate) : "To be announced"}</dd>
                      </div>
                      <div className="rounded-xl border bg-muted/35 p-3">
                        <dt className="text-xs text-muted-foreground">End</dt>
                        <dd className="mt-1 text-sm font-semibold">{exam.endDate ? dateFormat.format(exam.endDate) : "To be announced"}</dd>
                      </div>
                      <div className="col-span-2 flex justify-between gap-2 rounded-xl border px-3 py-2 text-sm">
                        <dt className="text-muted-foreground">Scheduled papers</dt>
                        <dd className="font-semibold tabular-nums">{exam.scheduleCount}</dd>
                      </div>
                    </dl>
                    <Button asChild className="mt-auto w-full">
                      <Link href={`${path}?${examQuery}`} prefetch={false} aria-label={`View timetable for ${exam.name}`}>
                        View timetable <ArrowUpRight aria-hidden="true" className="size-4" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ) : (
        <Card>
          <SelfServiceEmptyState icon={ClipboardList} title="No published exams" description="Exam timetables will appear here after publication." />
        </Card>
      )}
    </SelfServicePage>
  );
}
