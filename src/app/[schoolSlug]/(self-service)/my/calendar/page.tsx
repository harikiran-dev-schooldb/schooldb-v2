import { CalendarDays, Sparkles } from "lucide-react";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { listStudentCalendarPage } from "@/features/calendar/service";
import { schoolExamToday } from "@/features/exams/services/student-exam-selection";
import { WorkspaceFilters, WorkspacePagination } from "@/components/self-service/WorkspaceFilters";
import { formatDate } from "@/lib/self-service-format";

const categoryStyle: Record<string, string> = {
  HOLIDAY: "bg-emerald-100 text-emerald-800",
  EXAM: "bg-violet-100 text-violet-800",
  EVENT: "bg-blue-100 text-blue-800",
  FEE_DEADLINE: "bg-amber-100 text-amber-800",
  PARENT_MEETING: "bg-pink-100 text-pink-800",
};

export default async function StudentCalendarPage({ params, searchParams }: { params: Promise<{ schoolSlug: string }>; searchParams: Promise<{ period?: string; category?: string; page?: string }> }) {
  const { schoolSlug } = await params;
  const data = await listStudentCalendarPage(schoolSlug, await searchParams, schoolExamToday());
  return (
    <SelfServicePage title="School calendar" description="Dates and events relevant to you and your linked students.">
      <WorkspaceFilters filters={[
        { name: "period", label: "Period", value: data.period, options: data.periodOptions, reset: ["category"] },
        { name: "category", label: "Category", value: data.category, options: data.categoryOptions },
      ]} />
      <section className="flex items-center justify-between gap-4 rounded-[20px] border border-border/70 bg-card p-5 shadow-sm">
        <div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary"><Sparkles className="size-4" />School calendar</p><h2 className="mt-2 text-xl font-bold">{data.period === "UPCOMING" ? "Upcoming events" : "Past events"}</h2><p className="mt-1 text-sm text-muted-foreground">Holidays, meetings, exams and deadlines.</p></div>
        <div className="text-right"><p className="text-2xl font-bold tabular-nums">{data.total}</p><p className="text-xs text-muted-foreground">Matching events</p></div>
      </section>
      {data.events.length ? <EventList title="Schedule" events={data.events} /> : <SelfServiceEmptyState icon={CalendarDays} title="No matching events" description="Try another period or category." />}
      <WorkspacePagination page={data.pagination.page} pages={data.pagination.pages} total={data.total} />
    </SelfServicePage>
  );
}

function EventList({ title, events }: { title: string; events: Awaited<ReturnType<typeof listStudentCalendarPage>>["events"] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {events.length === 0 && <p className="rounded-2xl border border-border/60 bg-card/80 p-6 text-sm text-muted-foreground">Nothing scheduled.</p>}
      {events.map((event) => (
        <article key={event.id} className="flex gap-4 rounded-xl border border-border/70 bg-card p-4 shadow-sm">
          <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-primary/10 text-primary"><span className="text-[10px] font-bold uppercase">{event.startDate.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</span><span className="text-xl font-black">{event.startDate.getUTCDate()}</span></div>
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{event.title}</h3><Badge className={categoryStyle[event.category]}>{event.category.replaceAll("_", " ")}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{formatDate(event.startDate)}{event.endDate.getTime() !== event.startDate.getTime() ? ` – ${formatDate(event.endDate)}` : ""} · {event.targetLabel}</p>{event.description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{event.description}</p>}</div>
        </article>
      ))}
    </section>
  );
}
