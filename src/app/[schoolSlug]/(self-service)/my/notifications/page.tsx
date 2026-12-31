import { ArrowLeft, ArrowRight, Bell, CheckCheck, Sparkles } from "lucide-react";
import Link from "next/link";

import {
  SelfServiceEmptyState,
  SelfServicePage,
} from "@/components/self-service/SelfServicePage";
import {
  WorkspaceFilters,
  WorkspacePagination,
} from "@/components/self-service/WorkspaceFilters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { markAllAnnouncementsRead, markAnnouncement } from "@/features/notifications/actions";
import { getNotificationInboxPageData } from "@/features/notifications/service";
import { formatDate } from "@/lib/self-service-format";

function selfServiceCategoryLink(schoolSlug: string, category: string): { href: string; label: string } | null {
  switch (category.toUpperCase()) {
    case "HOMEWORK":
      return { href: `/${schoolSlug}/my/homework`, label: "Open homework" };
    case "ATTENDANCE":
    case "ATTENDANCE_SUMMARY":
      return { href: `/${schoolSlug}/my/attendance`, label: "Open attendance" };
    case "FEES":
      return { href: `/${schoolSlug}/my/fees`, label: "Open fees" };
    case "EXAM":
      return { href: `/${schoolSlug}/my/exams`, label: "Open exams" };
    case "RESULTS":
      return { href: `/${schoolSlug}/my/results`, label: "Open results" };
    case "LEAVE_REQUEST":
      return { href: `/${schoolSlug}/my/leave`, label: "Open leave" };
    default:
      return null;
  }
}

export default async function NotificationInbox({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{
    page?: string;
    unread?: string;
    announcementId?: string;
  }>;
}) {
  const { schoolSlug } = await params;
  const query = await searchParams;
  const { total, pagination, items } = await getNotificationInboxPageData({
    schoolSlug,
    unreadOnly: query.unread === "1",
    announcementId: query.announcementId,
    page: query.page,
    pageSize: 25,
  });
  const base = `/${schoolSlug}/my/notifications`;

  return (
    <SelfServicePage
      title="Notifications"
      description="School updates for you and your linked students."
    >
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-t-4 border-border/70 border-t-primary bg-card px-5 py-4 shadow-xs">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="size-3.5" />
            School updates
          </p>
          <h2 className="mt-1 text-lg font-extrabold tracking-tight text-foreground">
            Stay in the loop
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Announcements, homework, attendance alerts, and messages.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {items.some((item) => item.reads.length === 0) && (
            <form action={markAllAnnouncementsRead.bind(null, schoolSlug)}>
              <Button size="sm" variant="outline" className="rounded-xl">
                <CheckCheck className="size-4" />
                Mark all read
              </Button>
            </form>
          )}
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-2 text-right shadow-xs">
            <p className="text-xl font-black leading-none tabular-nums text-primary">
              {total}
            </p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.1em] text-primary/80">
              {total === 1 ? "Update" : "Updates"}
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <WorkspaceFilters
          filters={[
            {
              name: "unread",
              label: "Status",
              value: query.unread === "1" ? "1" : "0",
              options: [
                { value: "0", label: "All updates" },
                { value: "1", label: "Unread" },
              ],
              reset: ["announcementId"],
            },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          {query.announcementId && (
            <Button asChild variant="outline" size="sm">
              <Link href={base}>View all notifications</Link>
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <Link href={`/${schoolSlug}/my`}>
              <ArrowLeft className="size-4" />
              Back to overview
            </Link>
          </Button>
        </div>
      </div>

      {items.length === 0 && (
        <SelfServiceEmptyState
          icon={Bell}
          title={query.unread === "1" ? "All caught up" : "No notifications yet"}
          description="New school updates will appear here when published."
        />
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const unread = item.reads.length === 0;
          const highlighted = query.announcementId === item.id;
          return (
            <article
              id={`announcement-${item.id}`}
              key={item.id}
              className={`scroll-mt-24 space-y-3 rounded-2xl border bg-card p-5 shadow-xs transition-colors ${
                highlighted
                  ? "border-primary ring-2 ring-primary/20"
                  : unread
                    ? "border-primary/35 bg-primary/[0.025]"
                    : "border-border/75"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                {unread && <Badge>New</Badge>}
                <Badge variant="outline" className="border-primary/20 bg-secondary/50 text-primary">
                  {item.category.replaceAll("_", " ")}
                </Badge>
                {item.priority !== "NORMAL" && (
                  <Badge
                    variant={
                      item.priority === "URGENT" ? "destructive" : "warning"
                    }
                  >
                    {item.priority}
                  </Badge>
                )}
              </div>
              <h2 className="text-base font-bold text-foreground">
                {item.title}
              </h2>
              <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                {item.body}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                <p className="text-xs text-muted-foreground">
                  {formatDate(item.publishedAt)} · {item.targetLabel}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const target = selfServiceCategoryLink(schoolSlug, item.category);
                    return target ? (
                      <Button asChild size="sm" variant="ghost" className="rounded-xl">
                        <Link href={target.href}>
                          {target.label}
                          <ArrowRight className="ml-1 size-3.5" />
                        </Link>
                      </Button>
                    ) : null;
                  })()}
                  <form
                    action={markAnnouncement.bind(
                      null,
                      schoolSlug,
                      item.id,
                      unread,
                    )}
                  >
                    <Button size="sm" variant="outline" className="rounded-xl">
                      {unread ? (
                        <>
                          <CheckCheck className="size-4" />
                          Mark read
                        </>
                      ) : (
                        "Mark unread"
                      )}
                    </Button>
                  </form>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <WorkspacePagination
        page={pagination.page}
        pages={pagination.pages}
        total={total}
      />
    </SelfServicePage>
  );
}
