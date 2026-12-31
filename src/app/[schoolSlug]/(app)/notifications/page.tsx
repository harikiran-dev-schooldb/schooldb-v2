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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-t-4 border-border/70 border-t-primary bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BellRing className="size-4" />
          </div>
          <div>
            <h2 className="text-base font-bold">Recent announcements</h2>
            <p className="text-xs text-muted-foreground">
              {totalCount === 0
                ? "No school notices published yet."
                : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, totalCount)} of ${totalCount} ${totalCount === 1 ? "notice" : "notices"}`}
            </p>
          </div>
        </div>
        <Button asChild size="sm" variant="outline" className="rounded-xl">
          <Link href={`/${schoolSlug}/notification-inbox`}>Open My Inbox</Link>
        </Button>
      </div>
      {announcements.length === 0 && (
        <p className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
          No announcements yet. Create your first notice above.
        </p>
      )}
      {announcements.map((item) => {
        const statusLabel = item.archived
          ? "Archived"
          : item.expiresAt && item.expiresAt <= now
            ? "Expired"
            : item.publishedAt > now
              ? "Scheduled"
              : "Published";
        const statusVariant = item.archived || statusLabel === "Expired"
          ? "secondary"
          : statusLabel === "Scheduled"
            ? "warning"
            : "outline";
        return (
          <article key={item.id} className="space-y-3 rounded-2xl border border-border/75 bg-card p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {item.priority !== "NORMAL" && (
                  <Badge variant={item.priority === "URGENT" ? "destructive" : "warning"}>
                    {item.priority}
                  </Badge>
                )}
                <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary">
                  {item.category.replaceAll("_", " ")}
                </Badge>
                <Badge
                  variant={statusVariant}
                  className={statusLabel === "Published" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : undefined}
                >
                  {statusLabel}
                </Badge>
              </div>
              <span className="text-xs text-muted-foreground">{formatDate(item.publishedAt)}</span>
            </div>
            <h3 className="text-base font-bold">{item.title}</h3>
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">{item.body}</p>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
              <p className="text-xs text-muted-foreground">
                {item.targetLabel} · {item._count.reads} {item._count.reads === 1 ? "read" : "reads"}
                {item.expiresAt ? ` · Expires ${formatDate(item.expiresAt)}` : ""}
              </p>
              {canManage && <PublicationStatusControl
                title={item.title}
                archived={item.archived}
                action={setAnnouncementArchived.bind(null, schoolSlug, item.id)}
              />}
            </div>
          </article>
        );
      })}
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
