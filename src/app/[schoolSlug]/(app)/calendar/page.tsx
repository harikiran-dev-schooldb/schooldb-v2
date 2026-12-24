import Link from "next/link";

import { CreateUpdateView } from "@/components/common/CreateUpdateView";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PublicationStatusControl } from "@/features/audiences/PublicationStatusControl";
import { CalendarEventForm } from "@/features/calendar/CalendarEventForm";
import { setCalendarEventArchived } from "@/features/calendar/actions";
import { getCalendarManagementPageData } from "@/features/calendar/service";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/self-service-format";
import { hasModuleAccess } from "@/lib/staff-permissions";

const PAGE_SIZE = 20;

export default async function CalendarManagementPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ schoolSlug }, query] = await Promise.all([params, searchParams]);
  const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const canManage = hasModuleAccess(membership, "CALENDAR", "MANAGE");
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const { academicYearId, events, totalCount, totalPages } =
    await getCalendarManagementPageData(membership.schoolId, page, PAGE_SIZE);
  const eventList = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">Calendar events</h2>
        {totalCount > 0 ? (
          <p className="text-xs text-muted-foreground">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} of {totalCount} events
          </p>
        ) : null}
      </div>
      {events.length === 0 && <p className="rounded-2xl border p-8 text-center text-muted-foreground">No calendar events yet.</p>}
      {events.map((event) => (
        <article key={event.id} className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
          <div className="flex flex-wrap items-center gap-2"><Badge>{event.category.replaceAll("_", " ")}</Badge><Badge variant="outline">{event.targetLabel}</Badge>{event.archived && <Badge variant="outline">Archived</Badge>}</div>
          <h3 className="font-bold">{event.title}</h3>
          {event.description && <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{event.description}</p>}
          <p className="text-xs text-muted-foreground">{formatDate(event.startDate)}{event.endDate.getTime() !== event.startDate.getTime() ? ` – ${formatDate(event.endDate)}` : ""}</p>
          {canManage && <PublicationStatusControl title={event.title} archived={event.archived} action={setCalendarEventArchived.bind(null, schoolSlug, event.id)} />}
        </article>
      ))}
      {totalPages > 1 && (
        <nav aria-label="Calendar pagination" className="flex items-center justify-between rounded-2xl border border-border/70 bg-card px-4 py-3 text-sm">
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/${schoolSlug}/calendar?page=${page - 1}`}>Previous</Link>
              </Button>
            ) : null}
            {page < totalPages ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/${schoolSlug}/calendar?page=${page + 1}`}>Next</Link>
              </Button>
            ) : null}
          </div>
        </nav>
      )}
    </div>
  );
  return (
    <PageContainer>
      <PageHeader title="School Calendar" description="Publish holidays, exams, fee deadlines, meetings, and school events." />
      {canManage ? (
        <CreateUpdateView
          label="Calendar workspace view"
          create={<CalendarEventForm schoolSlug={schoolSlug} academicYearId={academicYearId} />}
          update={eventList}
        />
      ) : eventList}
    </PageContainer>
  );
}
