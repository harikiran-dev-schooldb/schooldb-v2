import { CalendarDays, Sparkles } from "lucide-react";

import {
  SelfServiceEmptyState,
  SelfServicePage,
} from "@/components/self-service/SelfServicePage";
import {
  WorkspaceFilters,
  WorkspacePagination,
} from "@/components/self-service/WorkspaceFilters";
import { Badge } from "@/components/ui/badge";
import { listStudentCalendarPage } from "@/features/calendar/service";
import { schoolExamToday } from "@/features/exams/services/student-exam-selection";
import { formatDate } from "@/lib/self-service-format";

const categoryStyle: Record<
  string,
  "success" | "info" | "warning" | "secondary" | "default"
> = {
  HOLIDAY: "success",
  EXAM: "default",
  EVENT: "info",
  FEE_DEADLINE: "warning",
  PARENT_MEETING: "secondary",
};

export default async function StudentCalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ period?: string; category?: string; page?: string }>;
}) {
  const { schoolSlug } = await params;
  const data = await listStudentCalendarPage(
    schoolSlug,
    await searchParams,
    schoolExamToday(),
  );

  return (
    <SelfServicePage
      title="School calendar"
      description="Dates and events relevant to you and your linked students."
    >
      <WorkspaceFilters
        filters={[
          {
            name: "period",
            label: "Period",
            value: data.period,
            options: data.periodOptions,
            reset: ["category"],
          },
          {
            name: "category",
            label: "Category",
            value: data.category,
            options: data.categoryOptions,
          },
        ]}
      />
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-gradient-to-r from-card via-card to-primary/[0.035] px-5 py-4 shadow-xs">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="size-3.5" />
            School calendar
          </p>
          <h2 className="mt-1 text-lg font-extrabold tracking-tight text-foreground">
            {data.period === "UPCOMING" ? "Upcoming events" : "Past events"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Holidays, meetings, exams, and fee deadlines.
          </p>
        </div>
        <div className="rounded-xl border border-border/70 bg-card px-4 py-2 text-right shadow-xs">
          <p className="text-xl font-black leading-none tabular-nums text-foreground">
            {data.total}
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            {data.total === 1 ? "Event" : "Events"}
          </p>
        </div>
      </section>
      {data.events.length ? (
        <EventList title="Schedule" events={data.events} />
      ) : (
        <SelfServiceEmptyState
          icon={CalendarDays}
          title="No matching events"
          description="Try another period or category."
        />
      )}
      <WorkspacePagination
        page={data.pagination.page}
        pages={data.pagination.pages}
        total={data.total}
      />
    </SelfServicePage>
  );
}

function EventList({
  title,
  events,
}: {
  title: string;
  events: Awaited<ReturnType<typeof listStudentCalendarPage>>["events"];
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {title}
      </h2>
      {events.map((event) => (
        <article
          key={event.id}
          className="flex gap-4 rounded-2xl border border-border/75 bg-card p-4 shadow-xs transition-colors hover:border-primary/30"
        >
          <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-primary/15 bg-primary/[0.08] text-primary">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              {event.startDate.toLocaleDateString("en-IN", {
                month: "short",
                timeZone: "UTC",
              })}
            </span>
            <span className="text-xl font-black leading-none tabular-nums">
              {event.startDate.getUTCDate()}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-foreground">{event.title}</h3>
              <Badge variant={categoryStyle[event.category] ?? "outline"}>
                {event.category.replaceAll("_", " ")}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(event.startDate)}
              {event.endDate.getTime() !== event.startDate.getTime()
                ? ` – ${formatDate(event.endDate)}`
                : ""}{" "}
              · {event.targetLabel}
            </p>
            {event.description && (
              <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {event.description}
              </p>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
