import { Bell, CheckCheck, ChevronRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { notificationContext } from "@/features/notifications/service";
import { markAnnouncement } from "@/features/notifications/actions";
import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/self-service-format";
import { WorkspaceFilters, WorkspacePagination } from "@/components/self-service/WorkspaceFilters";
import { workspacePage } from "@/lib/workspace-filter-policy";

export default async function NotificationInbox({ params, searchParams }: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ page?: string; unread?: string; announcementId?: string }>;
}) {
  const { schoolSlug } = await params;
  const query = await searchParams;
  const { membership, where } = await notificationContext(schoolSlug);
  const filtered = {
    ...where,
    ...(query.unread === "1" ? { reads: { none: { userId: membership.userId } } } : {}),
    ...(query.announcementId ? { id: query.announcementId } : {}),
  };
  const total = await prisma.announcement.count({ where: filtered });
  const pagination = workspacePage(query.page, total, 25);
  const items = await prisma.announcement.findMany({
    where: filtered, orderBy: [{ publishedAt: "desc" }, { id: "desc" }], take: pagination.take, skip: pagination.skip,
    include: { reads: { where: { userId: membership.userId }, select: { id: true } } },
  });
  const base = `/${schoolSlug}/my/notifications`;
  return (
    <SelfServicePage title="Notifications" description="School updates for you and your linked students.">
      <section className="relative overflow-hidden rounded-[20px] border border-border/70 bg-card p-5 shadow-sm">
        
        
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-indigo-600"><Sparkles className="size-4" />School updates</p><h2 className="mt-3 text-3xl font-black tracking-[-0.04em]">Stay in the loop</h2><p className="mt-2 text-sm text-muted-foreground">Announcements, reminders, and important school messages.</p></div>
          <div className="rounded-2xl border border-border/70 bg-muted/30 px-4 py-3 text-sm text-muted-foreground shadow-sm backdrop-blur-xl"><span className="font-black text-foreground">{total}</span> updates</div>
        </div>
      </section>
      <WorkspaceFilters filters={[{ name: "unread", label: "Status", value: query.unread === "1" ? "1" : "0", options: [{ value: "0", label: "All updates" }, { value: "1", label: "Unread" }], reset: ["announcementId"] }]} />
      {query.announcementId && <Button asChild variant="outline" size="sm"><Link href={base}>View all notifications</Link></Button>}
      <Button asChild variant="ghost" size="sm"><Link href={`/${schoolSlug}/my`}>Back to overview <ChevronRight className="size-4" /></Link></Button>
      {items.length === 0 && <SelfServiceEmptyState icon={Bell} title={query.unread === "1" ? "All caught up" : "No notifications yet"} description="New school updates will appear here when published." />}
      {items.map((item) => (
        <article id={`announcement-${item.id}`} key={item.id} className={`scroll-mt-24 space-y-4 rounded-[24px] border bg-card/90 p-5 shadow-[0_16px_45px_rgba(15,23,42,0.05)] sm:p-6 ${query.announcementId === item.id ? "border-indigo-500 ring-4 ring-indigo-500/15" : item.reads.length ? "border-border/60" : "border-indigo-300 shadow-[0_16px_45px_rgba(79,70,229,0.1)]"}`}>
          <div className="flex flex-wrap gap-2">
            {!item.reads.length && <Badge>New</Badge>}
            <Badge variant="outline">{item.category}</Badge>
            {item.priority !== "NORMAL" && <Badge variant={item.priority === "URGENT" ? "destructive" : "warning"}>{item.priority}</Badge>}
          </div>
          <h2 className="text-lg font-bold">{item.title}</h2>
          <p className="whitespace-pre-wrap break-words text-sm leading-7">{item.body}</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{formatDate(item.publishedAt)} · {item.targetLabel}</p>
            <form action={markAnnouncement.bind(null, schoolSlug, item.id, item.reads.length === 0)}>
              <Button size="sm" variant="outline" className="rounded-xl">{item.reads.length ? "Mark unread" : <><CheckCheck className="size-4" />Mark read</>}</Button>
            </form>
          </div>
        </article>
      ))}
      <WorkspacePagination page={pagination.page} pages={pagination.pages} total={total} />
    </SelfServicePage>
  );
}
