import Link from "next/link";
import { BellRing } from "lucide-react";

import { CreateUpdateView } from "@/components/common/CreateUpdateView";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PublicationStatusControl } from "@/features/audiences/PublicationStatusControl";
import { AnnouncementForm } from "@/features/notifications/AnnouncementForm";
import { setAnnouncementArchived } from "@/features/notifications/actions";
import { getNotificationsManagementPageData } from "@/features/notifications/service";
import { requireCurrentTeacher, requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/self-service-format";
import { hasModuleAccess } from "@/lib/staff-permissions";

const PAGE_SIZE = 20;

export default async function NotificationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ schoolSlug }, query] = await Promise.all([params, searchParams]);
  const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"], schoolSlug);
  const canManage = hasModuleAccess(membership, "COMMUNICATION", "MANAGE");
  const teacher = membership.role === "TEACHER"
    ? await requireCurrentTeacher(membership.schoolId)
    : null;
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const { academicYearId, announcements, totalCount, totalPages, classAssignments } =
    await getNotificationsManagementPageData({
      schoolId: membership.schoolId,
      teacherId: teacher?.id,
      userId: membership.userId,
      page,
      pageSize: PAGE_SIZE,
    });
  const now = new Date();
  const announcementList = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20">
            <BellRing className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Recent announcements</h2>
            <p className="text-xs text-muted-foreground">
              {totalCount === 0
                ? "No school notices published yet."
                : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, totalCount)} of ${totalCount} notices`}
            </p>
          </div>
        </div>
      </div>
      {announcements.length === 0 && <p className="rounded-2xl border p-8 text-center text-muted-foreground">No announcements yet. Create your first notice above.</p>}
      {announcements.map((item) => (
        <article key={item.id} className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={item.priority === "URGENT" ? "destructive" : "secondary"}>{item.priority}</Badge>
            <Badge variant="outline">{item.category}</Badge>
            <Badge variant="outline">{item.archived ? "Archived" : item.expiresAt && item.expiresAt <= now ? "Expired" : item.publishedAt > now ? "Scheduled" : "Published"}</Badge>
          </div>
          <h3 className="font-bold">{item.title}</h3>
          <p className="whitespace-pre-wrap break-words text-sm">{item.body}</p>
          <p className="text-xs text-muted-foreground">{item.targetLabel} · Publishes {formatDate(item.publishedAt)} · {item._count.reads} accounts read{item.expiresAt ? ` · Expires ${formatDate(item.expiresAt)}` : ""}</p>
          {canManage && <PublicationStatusControl
            title={item.title}
            archived={item.archived}
            action={setAnnouncementArchived.bind(null, schoolSlug, item.id)}
          />}
        </article>
      ))}
      {totalPages > 1 && (
        <nav aria-label="Announcements pagination" className="flex items-center justify-between rounded-2xl border border-border/70 bg-card px-4 py-3 text-sm">
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/${schoolSlug}/notifications?page=${page - 1}`}>Previous</Link>
              </Button>
            ) : null}
            {page < totalPages ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/${schoolSlug}/notifications?page=${page + 1}`}>Next</Link>
              </Button>
            ) : null}
          </div>
        </nav>
      )}
    </div>
  );
  return (
    <PageContainer>
      <PageHeader title="Notifications & Announcements" description="Keep students and families informed with targeted school updates." />
      {canManage ? (
        <CreateUpdateView
          label="Announcement workspace view"
          create={
            <AnnouncementForm
              schoolSlug={schoolSlug}
              academicYearId={academicYearId}
              teacherSections={teacher ? classAssignments.map((item) => ({
                id: item.sectionId,
                label: `${item.class.name} · ${item.section.name}`,
              })) : undefined}
            />
          }
          update={announcementList}
        />
      ) : announcementList}
    </PageContainer>
  );
}
