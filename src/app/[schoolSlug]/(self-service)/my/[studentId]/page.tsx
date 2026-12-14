import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarCheck2,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  FolderLock,
  GraduationCap,
  IndianRupee,
  LibraryBig,
  ScrollText,
  Trophy,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { WorkspaceMetricCard } from "@/components/common/WorkspaceMetricCard";
import { SelfServiceEmptyState } from "@/components/self-service/SelfServicePage";
import { Button } from "@/components/ui/button";
import { studentAttendanceSummary } from "@/features/attendance/services/student-attendance-self-service";
import { listVisibleCalendarEvents } from "@/features/calendar/service";
import { studentExamService } from "@/features/exams/services/student-exam.service";
import { homeworkService } from "@/features/homework/services/homework.service";
import { studentFeeLedgerService } from "@/features/student-fees/services/student-fee-ledger.service";
import { studentFeeService } from "@/features/student-fees/services/student-fee.service";
import { buildFamilyAgenda, type FamilyAgendaKind } from "@/features/unified-operations/family-agenda";
import { dateWindow } from "@/features/unified-operations/core";
import { requireStudentAccess } from "@/lib/student-access";

const quickLinks = [
  { path: "/results", label: "Results", icon: Trophy },
  { path: "/report-card", label: "Report card", icon: ScrollText },
  { path: "/library", label: "Library", icon: LibraryBig },
  { path: "/documents", label: "Documents", icon: FolderLock },
];

const agendaStyle: Record<FamilyAgendaKind, { label: string; icon: typeof CalendarDays; tone: string }> = {
  HOMEWORK: { label: "Homework", icon: BookOpenCheck, tone: "bg-secondary text-secondary-foreground" },
  EXAM: { label: "Exam", icon: ClipboardList, tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
  EVENT: { label: "School event", icon: CalendarDays, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
  FEE: { label: "Fee installment", icon: IndianRupee, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
};

const balanceFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function dayGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date()),
  ) % 24;
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function dateLabel(value: Date | null | undefined) {
  if (!value) return "No due date";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(value);
}

export default async function StudentOverviewPage({
  params,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
}) {
  const { schoolSlug, studentId } = await params;
  const { membership, student, enrollment } = await requireStudentAccess(schoolSlug, studentId);
  const base = `/${schoolSlug}/my/${studentId}`;
  if (student.status === "ALUMNI") redirect(`${base}/alumni`);
  const firstName = (student.fullName?.trim() || "Student").split(/\s+/)[0];
  const now = new Date();
  const today = dateWindow(now).date;

  const feeSummaryPromise = (async () => {
    const assignments = await studentFeeService.list(membership.schoolId, studentId);
    const ledgers = (
      await Promise.all(
        assignments.map((assignment) =>
          studentFeeLedgerService.get(assignment.id, membership.schoolId),
        ),
      )
    ).filter((ledger) => ledger !== null);

    const totals = ledgers.reduce(
      (summary, ledger) => ({
        outstanding: summary.outstanding + ledger.summary.outstanding,
      }),
      { outstanding: 0 },
    );
    return {...totals, installments:ledgers.flatMap(ledger=>ledger.installments.filter(item=>item.outstanding>0))};
  })();

  const [attendance, homework, exams, events, feeSummary] = await Promise.all([
    enrollment
      ? studentAttendanceSummary(
          membership.schoolId,
          studentId,
          enrollment.academicYearId,
          enrollment.academicYear.attendanceMode,
        )
      : null,
    enrollment ? homeworkService.studentList(membership.schoolId, enrollment) : [],
    enrollment ? studentExamService.listSchedule(membership.schoolId, enrollment, undefined, today) : [],
    listVisibleCalendarEvents(schoolSlug, studentId, today),
    feeSummaryPromise,
  ]);

  const activeHomework = homework
    .filter((item) => !item.dueDate || item.dueDate >= today)
    .sort((a, b) => (a.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER));
  const upcomingExams = exams
    .filter((exam) => exam.exam.status === "PUBLISHED" && exam.examDate >= today)
    .sort((a, b) => a.examDate.getTime() - b.examDate.getTime());
  const upcomingEvents = events
    .filter((event) => event.endDate >= today)
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  const attendancePercentage = attendance?.summary.attendancePercentage ?? 0;
  const nextExam = upcomingExams[0];
  const agenda=buildFamilyAgenda([
    ...homework.map(item=>({id:item.id,title:item.title,date:item.dueDate,kind:"HOMEWORK" as const})),
    ...upcomingExams.map(item=>({id:item.id,title:`${item.exam.name}: ${item.subject.name}`,date:item.examDate,kind:"EXAM" as const})),
    ...events.map(item=>({id:item.id,title:item.title,date:item.startDate,kind:"EVENT" as const})),
    ...feeSummary.installments.map(item=>({id:item.id,title:item.name,date:item.dueDate,kind:"FEE" as const})),
  ], membership.role === "PARENT", now);
  const agendaRoutes={HOMEWORK:`${base}/homework`,EXAM:`${base}/exams`,EVENT:`/${schoolSlug}/my/calendar`,FEE:`${base}/fees`};

  return (
    <div className="space-y-5 pb-6 sm:space-y-6">
      <PageHeader
        title="Student dashboard"
        eyebrow=""
        description={enrollment ? `${enrollment.class.name} · Section ${enrollment.section.name} · ${enrollment.academicYear.name}` : "Your active enrollment will appear here when the school assigns it."}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/timetable`}><CalendarDays aria-hidden="true" className="size-4" /> Timetable</Link>
          </Button>
        }
      />

      <section aria-labelledby="student-today" className="premium-card relative overflow-hidden p-4 sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-gradient-to-l from-primary/[0.07] to-transparent" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
              <GraduationCap aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted-foreground">
                {new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(today)}
              </p>
              <h2 id="student-today" className="mt-1 break-words text-xl font-bold tracking-tight sm:text-2xl">
                {membership.role === "PARENT" ? `${firstName}’s school day` : `${dayGreeting()}, ${firstName}.`}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {agenda.dueToday === 0
                  ? "No deadlines or events on the agenda today."
                  : `${agenda.dueToday} ${agenda.dueToday === 1 ? "item" : "items"} on today’s agenda.`}
              </p>
            </div>
          </div>
          <Button asChild size="sm">
            <Link href={`${base}/homework`}>Open homework <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </Button>
        </div>
      </section>

      <section className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Student summary">
        <MetricLink href={`${base}/attendance`}>
          <WorkspaceMetricCard
            label="Attendance"
            value={attendance?.summary.total ? `${attendancePercentage}%` : "—"}
            helper={attendance?.summary.total ? `${attendance.summary.present} of ${attendance.summary.total} present` : "No sessions recorded"}
            icon={CalendarCheck2}
            tone="success"
            className="h-full"
          />
        </MetricLink>
        <MetricLink href={`${base}/homework`}>
          <WorkspaceMetricCard label="Homework" value={activeHomework.length} helper="Current assignments" icon={BookOpenCheck} className="h-full" />
        </MetricLink>
        <MetricLink href={`${base}/fees`}>
          <WorkspaceMetricCard
            label="Fee balance"
            value={<span className="text-xl sm:text-3xl">{balanceFormatter.format(feeSummary.outstanding)}</span>}
            helper={feeSummary.outstanding > 0 ? "Outstanding across fee plans" : "No outstanding balance"}
            icon={IndianRupee}
            tone={feeSummary.outstanding > 0 ? "warning" : "success"}
            className="h-full"
          />
        </MetricLink>
        <MetricLink href={`${base}/exams`}>
          <WorkspaceMetricCard label="Next exam" value={nextExam ? dateLabel(nextExam.examDate) : "—"} helper={nextExam?.subject.name ?? "No exam scheduled"} icon={ClipboardList} className="h-full" />
        </MetricLink>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <section aria-labelledby="student-agenda" className="premium-card overflow-hidden">
          <PanelHeading id="student-agenda" title="Next 7 days" caption={`${dateLabel(today)} – ${dateLabel(new Date(`${agenda.through}T00:00:00Z`))} · IST`} href={`/${schoolSlug}/my/calendar`} action="Calendar" />
          {membership.role === "PARENT" && agenda.overdueFees > 0 ? (
            <Link href={agendaRoutes.FEE} className="mx-4 mt-3 flex min-h-11 items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 text-sm font-semibold hover:underline sm:mx-5">
              <span>{agenda.overdueFees} overdue fee {agenda.overdueFees === 1 ? "installment" : "installments"}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          ) : null}
          {agenda.items.length ? (
            <ul className="divide-y divide-border/60 px-4 sm:px-5">
              {agenda.items.map((item) => {
                const { label, icon: Icon, tone } = agendaStyle[item.kind];
                return (
                  <li key={item.id}>
                    <Link href={agendaRoutes[item.kind]} className="group flex min-h-16 items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon aria-hidden="true" className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-semibold group-hover:text-primary">{item.title}</span>
                        <span className="block text-xs text-muted-foreground">{label}</span>
                      </span>
                      <span className="shrink-0 text-xs font-medium text-muted-foreground">{item.date === agenda.asOf ? "Today" : dateLabel(new Date(`${item.date}T00:00:00Z`))}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <SelfServiceEmptyState icon={CalendarDays} title="Nothing on the agenda yet" description="Dated assignments, published exams and school events will appear here." className="min-h-40" />
          )}
          {agenda.total > agenda.items.length ? <p className="border-t px-4 py-3 text-xs text-muted-foreground sm:px-5">Showing {agenda.items.length} of {agenda.total} items. Open the relevant section to see the rest.</p> : null}
        </section>

        <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-1">
          <section aria-labelledby="student-homework" className="premium-card overflow-hidden">
            <PanelHeading id="student-homework" title="Homework" caption="Assignments and due dates" href={`${base}/homework`} action="View all" />
            {activeHomework.length ? (
              <ul className="divide-y divide-border/60">
                {activeHomework.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    <Link href={`${base}/homework`} className="group flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-semibold group-hover:text-primary">{item.title}</span>
                        <span className="block text-xs text-muted-foreground">{item.subject?.name || "General"} · {item.dueDate ? `Due ${dateLabel(item.dueDate)}` : "No due date"}</span>
                      </span>
                      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <SelfServiceEmptyState icon={BookOpenCheck} title="No current assignments" description="New homework will appear here." className="min-h-36" />
            )}
          </section>
          <section aria-labelledby="student-upcoming" className="premium-card overflow-hidden">
            <PanelHeading id="student-upcoming" title="Coming up" caption="Upcoming exams and school events" href={`${base}/exams`} action="Exams" />
            {upcomingExams.length || upcomingEvents.length ? (
              <div className="divide-y divide-border/60">
                {upcomingExams.slice(0, 2).map((exam) => (
                  <UpcomingItem key={exam.id} date={exam.examDate} title={exam.subject.name} meta={exam.exam.name} href={agendaRoutes.EXAM} />
                ))}
                {upcomingEvents.slice(0, Math.max(0, 3 - Math.min(2, upcomingExams.length))).map((event) => (
                  <UpcomingItem key={event.id} date={event.startDate} title={event.title} meta={event.category.replaceAll("_", " ")} href={agendaRoutes.EVENT} />
                ))}
              </div>
            ) : (
              <SelfServiceEmptyState icon={ClipboardList} title="Nothing scheduled yet" description="Published exam dates and upcoming events will appear here." className="min-h-36" />
            )}
          </section>
        </div>
      </div>

      <section aria-labelledby="student-shortcuts" className="premium-card overflow-hidden">
        <PanelHeading id="student-shortcuts" title="Quick links" />
        <div className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-4">
          {quickLinks.map(({ path, label, icon: Icon }) => (
            <Link key={path} href={base + path} prefetch={false} className="flex min-h-11 items-center gap-3 rounded-xl border border-border/70 px-3 text-sm font-semibold transition-colors hover:border-primary/25 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">{label}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function MetricLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} prefetch={false} className="block min-w-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{children}</Link>;
}

function PanelHeading({ id, title, caption, href, action }: { id: string; title: string; caption?: string; href?: string; action?: string }) {
  return (
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <h2 id={id} className="break-words text-base font-bold tracking-tight">{title}</h2>
        {caption ? <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p> : null}
      </div>
      {href && action ? (
        <Button asChild size="sm" variant="ghost"><Link href={href}>{action} <ChevronRight aria-hidden="true" className="size-4" /></Link></Button>
      ) : null}
    </header>
  );
}

function UpcomingItem({ date, title, meta, href }: { date: Date; title: string; meta: string; href: string }) {
  return (
    <Link href={href} className="group flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
      <span className="grid min-w-11 shrink-0 place-items-center rounded-lg bg-secondary px-2 py-1.5 text-xs font-semibold text-secondary-foreground">{dateLabel(date)}</span>
      <span className="min-w-0">
        <span className="block break-words text-sm font-semibold group-hover:text-primary">{title}</span>
        <span className="block break-words text-xs text-muted-foreground">{meta}</span>
      </span>
    </Link>
  );
}
