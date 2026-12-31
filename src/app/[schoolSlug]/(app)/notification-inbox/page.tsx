import Link from "next/link";
import { isRouteAllowed } from "@/lib/route-access";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCheck,
  ChevronDown,
  Headphones,
  Inbox,
  MailOpen,
  MessageCircle,
} from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  markAllAnnouncementsRead,
  markAnnouncementIdsRead,
  markSupportConversationRead,
  markAnnouncement,
} from "@/features/notifications/actions";
import { getStaffNotificationInboxPageData } from "@/features/notifications/service";
import { formatDate } from "@/lib/self-service-format";

const INBOX_PAGE_SIZE = 15;
const ATTENDANCE_BODY_PATTERN =
  /(\d+)\s+students?\s*·\s*(\d+)\s+present\s*·\s*(\d+)\s+absent\s*·\s*(\d+)\s+late\s*·\s*(\d+)\s+leave/i;

function todayKeyIst() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export default async function NotificationInboxPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ announcementId?: string; filter?: string; page?: string }>;
}) {
  const [{ schoolSlug }, query] = await Promise.all([params, searchParams]);
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const {
    membership,
    unreadOnly,
    supportOnly,
    items,
    totalCount,
    unreadCount,
    supportCount,
    activeSectionCount,
    allGroupEntries,
    pagedGroupEntries,
    ticketById,
  } = await getStaffNotificationInboxPageData({
    schoolSlug,
    announcementId: query.announcementId,
    filter: query.filter,
    page,
    pageSize: INBOX_PAGE_SIZE,
  });

  const buildInboxHref = (nextPage: number) => {
    const next = new URLSearchParams();
    if (query.filter) next.set("filter", query.filter);
    if (nextPage > 1) next.set("page", String(nextPage));
    return `/${schoolSlug}/notification-inbox${next.size ? `?${next.toString()}` : ""}`;
  };

  return (
    <PageContainer>
      <PageHeader
        title="Notification inbox"
        description="School updates and support ticket conversations relevant to your role."
      />
      {!query.announcementId && (
        <section className="premium-card flex flex-col gap-4 rounded-2xl border border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Inbox className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold">Your notifications</p>
              <p className="text-xs text-muted-foreground">
                {unreadCount} unread · {totalCount} total
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <div
              className="grid grid-cols-3 rounded-xl border border-border/80 bg-card p-1"
              role="group"
              aria-label="Filter notifications"
            >
              <Button
                asChild
                size="sm"
                variant={!unreadOnly && !supportOnly ? "default" : "ghost"}
                className="rounded-lg"
              >
                <Link
                  href={`/${schoolSlug}/notification-inbox`}
                  aria-current={!unreadOnly && !supportOnly ? "page" : undefined}
                >
                  All
                  <Badge
                    variant="outline"
                    className={!unreadOnly && !supportOnly ? "ml-1.5 border-transparent bg-primary-foreground/20 text-primary-foreground" : "ml-1.5 border-border/80 bg-card text-muted-foreground"}
                  >
                    {totalCount}
                  </Badge>
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant={unreadOnly ? "default" : "ghost"}
                className="rounded-lg"
              >
                <Link
                  href={`/${schoolSlug}/notification-inbox?filter=unread`}
                  aria-current={unreadOnly ? "page" : undefined}
                >
                  Unread
                  <Badge
                    variant="outline"
                    className={unreadOnly ? "ml-1.5 border-transparent bg-primary-foreground/20 text-primary-foreground" : "ml-1.5 border-border/80 bg-card text-muted-foreground"}
                  >
                    {unreadCount}
                  </Badge>
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant={supportOnly ? "default" : "ghost"}
                className="rounded-lg"
              >
                <Link
                  href={`/${schoolSlug}/notification-inbox?filter=support`}
                  aria-current={supportOnly ? "page" : undefined}
                >
                  Support
                  <Badge
                    variant="outline"
                    className={supportOnly ? "ml-1.5 border-transparent bg-primary-foreground/20 text-primary-foreground" : "ml-1.5 border-border/80 bg-card text-muted-foreground"}
                  >
                    {supportCount}
                  </Badge>
                </Link>
              </Button>
            </div>
            {unreadCount > 0 && (
              <form action={markAllAnnouncementsRead.bind(null, schoolSlug)}>
                <Button size="sm" variant="ghost" className="rounded-lg">
                  <CheckCheck className="size-4" />
                  Mark all read
                </Button>
              </form>
            )}
          </div>
        </section>
      )}
      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card p-12 text-center">
          {unreadOnly ? (
            <MailOpen className="mx-auto size-8 text-muted-foreground" />
          ) : supportOnly ? (
            <Headphones className="mx-auto size-8 text-muted-foreground" />
          ) : (
            <Bell className="mx-auto size-8 text-muted-foreground" />
          )}
          <h2 className="mt-4 font-semibold">
            {unreadOnly
              ? "You’re all caught up"
              : supportOnly
                ? "No support updates"
                : "No notifications yet"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {unreadOnly
              ? "There are no unread notifications."
              : supportOnly
                ? "Support ticket updates will appear here."
                : "New school updates will appear here."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pagedGroupEntries.map(([key, entries]) => {
            const ticketThread = key.startsWith("ticket:");
            const attendanceDay = key.startsWith("attendance-day:");
            const homeworkDay = key.startsWith("homework-day:");
            const latest = entries[0];
            const ticket = ticketThread ? ticketById.get(key.slice(7)) : undefined;
            const unread = entries.filter(entry => entry.reads.length === 0).length;
            const unreadIds = entries.filter(entry => entry.reads.length === 0).map(entry => entry.id);

            if (attendanceDay) {
              const dateIso = key.slice("attendance-day:".length);
              const isToday = dateIso === todayKeyIst();
              const displayDate = formatDate(new Date(`${dateIso}T00:00:00.000Z`));
              // Dedupe by class/section label keeping the newest entry per class on that date.
              const latestByClass = new Map<string, (typeof entries)[number]>();
              for (const entry of entries) {
                const label = entry.title.replace(/\s*attendance completed$/i, "").trim() || entry.title;
                if (!latestByClass.has(label)) latestByClass.set(label, entry);
              }
              const uniqueEntries = [...latestByClass.values()];
              let totalStudents = 0;
              let present = 0;
              let absent = 0;
              let late = 0;
              let leave = 0;
              for (const entry of uniqueEntries) {
                const match = ATTENDANCE_BODY_PATTERN.exec(entry.body);
                if (match) {
                  totalStudents += Number(match[1]) || 0;
                  present += Number(match[2]) || 0;
                  absent += Number(match[3]) || 0;
                  late += Number(match[4]) || 0;
                  leave += Number(match[5]) || 0;
                }
              }
              const pendingClasses =
                isToday && activeSectionCount > 0
                  ? Math.max(0, activeSectionCount - uniqueEntries.length)
                  : 0;
              const pct = totalStudents > 0 ? Math.round(((present + late) * 1000) / totalStudents) / 10 : null;
              return (
                <details
                  key={key}
                  className={`group overflow-hidden rounded-2xl border bg-card shadow-sm ${
                    unread > 0 ? "border-primary/30 ring-1 ring-primary/10" : "border-border/70"
                  }`}
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4 [&::-webkit-details-marker]:hidden sm:flex-nowrap">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                      <CalendarCheck className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold">
                          Daily attendance summary · {displayDate}
                        </span>
                        {unread > 0 && <Badge>New</Badge>}
                        {pct !== null && (
                          <Badge variant={pct >= 90 ? "outline" : pct >= 75 ? "warning" : "destructive"}>
                            {pct}%
                          </Badge>
                        )}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {uniqueEntries.length} {uniqueEntries.length === 1 ? "class" : "classes"} marked
                        {pendingClasses > 0 ? ` · ${pendingClasses} pending` : ""}
                        {totalStudents > 0
                          ? ` · ${totalStudents} students (${present} present, ${absent} absent, ${late} late, ${leave} leave)`
                          : ""}
                      </span>
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      {isRouteAllowed(membership.school, "attendance") && (
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                          <Link href={pendingClasses > 0 ? `/${schoolSlug}/attendance` : `/${schoolSlug}/attendance/dashboard`}>
                            {pendingClasses > 0 ? "Mark pending" : "Open attendance"}
                            <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      )}
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                    </div>
                  </summary>
                  <div className="space-y-3 border-t border-border/60 bg-muted/30 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Class-by-class breakdown
                      </span>
                      {unreadIds.length > 0 && (
                        <form action={markAnnouncementIdsRead.bind(null, schoolSlug, unreadIds)}>
                          <Button size="sm" variant="outline" className="rounded-xl">
                            <CheckCheck className="size-4" />
                            Mark day read
                          </Button>
                        </form>
                      )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {uniqueEntries.map((entry) => {
                        const label = entry.title.replace(/\s*attendance completed$/i, "").trim();
                        return (
                          <div
                            key={entry.id}
                            className="flex flex-col gap-0.5 rounded-xl border border-border/60 bg-card px-3.5 py-2.5"
                          >
                            <span className="text-sm font-semibold">{label || entry.title}</span>
                            <span className="text-xs text-muted-foreground">{entry.body}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </details>
              );
            }

            if (homeworkDay) {
              return (
                <details
                  key={key}
                  className={`group overflow-hidden rounded-2xl border bg-card shadow-sm ${
                    unread > 0 ? "border-primary/30 ring-1 ring-primary/10" : "border-border/70"
                  }`}
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4 [&::-webkit-details-marker]:hidden sm:flex-nowrap">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <BookOpen className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold">
                          Homework updates · {formatDate(latest.publishedAt)}
                        </span>
                        {unread > 0 && <Badge>New</Badge>}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {entries.length} {entries.length === 1 ? "assignment posted" : "assignments posted"}
                      </span>
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      {isRouteAllowed(membership.school, "homework") && (
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                          <Link href={`/${schoolSlug}/homework`}>
                            Open homework
                            <ArrowRight className="ml-1 size-3.5" />
                          </Link>
                        </Button>
                      )}
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                    </div>
                  </summary>
                  <div className="space-y-2.5 border-t border-border/60 bg-muted/30 p-4">
                    {unreadIds.length > 0 && (
                      <div className="flex justify-end">
                        <form action={markAnnouncementIdsRead.bind(null, schoolSlug, unreadIds)}>
                          <Button size="sm" variant="outline" className="rounded-xl">
                            <CheckCheck className="size-4" />
                            Mark day read
                          </Button>
                        </form>
                      </div>
                    )}
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border/60 bg-card px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">{entry.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{entry.body}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">{entry.targetLabel}</p>
                        </div>
                        {isRouteAllowed(membership.school, "homework") && (
                          <Button asChild size="sm" variant="ghost" className="rounded-lg">
                            <Link href={`/${schoolSlug}/homework`}>View</Link>
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              );
            }

            const cards = (ticketThread ? [...entries].reverse() : entries).map((item) => {
            const read = item.reads.length > 0;
            return (
              <article
                key={item.id}
                id={`announcement-${item.id}`}
                className={`scroll-mt-24 border bg-card p-5 shadow-sm ${ticketThread ? "max-w-[92%] rounded-2xl rounded-tl-sm" : "rounded-3xl"} ${
                  query.announcementId === item.id ? "border-primary ring-4 ring-primary/15" : read ? "border-border/70" : "border-primary/30 ring-1 ring-primary/10"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {!read && <Badge>New</Badge>}
                    <Badge variant="outline" className="border-primary/20 bg-secondary/50 text-primary">{item.sourceType==="ADMISSION_EVENT"||item.sourceType==="ADMISSION_REMINDER"?"Admissions":item.category}</Badge>
                    {item.priority !== "NORMAL" && (
                      <Badge
                        variant={item.priority === "URGENT" ? "destructive" : "warning"}
                      >
                        {item.priority}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {ticketThread ? new Intl.DateTimeFormat("en-IN", {dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}).format(item.publishedAt) : formatDate(item.publishedAt)}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-bold">{item.title}</h2>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                  {item.body}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-muted-foreground">
                    {item.targetLabel}
                  </span>
                  {(item.sourceType==="ADMISSION_EVENT"||item.sourceType==="ADMISSION_REMINDER")&&["SUPER_ADMIN","SCHOOL_ADMIN"].includes(membership.role)&&isRouteAllowed(membership.school,"admissions")&&<Button asChild size="sm" variant="outline"><Link href={`/${schoolSlug}/admissions/dashboard`}>Open Admissions</Link></Button>}
                  {(item.category==="ATTENDANCE_SUMMARY"||item.category==="ATTENDANCE")&&isRouteAllowed(membership.school,"attendance")&&<Button asChild size="sm" variant="outline"><Link href={`/${schoolSlug}/attendance/dashboard`}>Open Attendance</Link></Button>}
                  {item.category==="HOMEWORK"&&isRouteAllowed(membership.school,"homework")&&<Button asChild size="sm" variant="outline"><Link href={`/${schoolSlug}/homework`}>Open Homework</Link></Button>}
                  <form action={markAnnouncement.bind(null, schoolSlug, item.id, !read)}>
                    <Button size="sm" variant="outline" className="rounded-xl">
                      <CheckCheck className="size-4" />
                      {read ? "Mark unread" : "Mark read"}
                    </Button>
                  </form>
                </div>
              </article>
            );
            });
            if (!ticketThread) return <div key={key}>{cards}</div>;
            return (
              <details key={key} open={Boolean(query.announcementId)} className="group overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><MessageCircle className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{ticket ? `${ticket.ticketNo} · ${ticket.subject}` : latest.title}</span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">{latest.body}</span>
                    <span className="mt-1 block text-[11px] text-muted-foreground">{entries.length} {entries.length === 1 ? "update" : "updates"} · {formatDate(latest.publishedAt)}</span>
                  </span>
                  {unread > 0 && <Badge>{unread} unread</Badge>}
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-3 border-t border-border/60 bg-muted/30 p-3 sm:p-5">
                  {unreadOnly && <Link className="block text-xs font-semibold text-primary underline" href={`/${schoolSlug}/notification-inbox?announcementId=${encodeURIComponent(latest.id)}`}>View full conversation</Link>}
                  {unread>0&&<form action={markSupportConversationRead.bind(null,schoolSlug,key.slice(7))}><Button size="sm" variant="outline">Mark conversation read</Button></form>}
                  {cards}
                </div>
              </details>
            );
          })}
          {!query.announcementId && (
            <PaginationBar
              page={page}
              pageSize={INBOX_PAGE_SIZE}
              totalItems={allGroupEntries.length}
              itemLabel="notifications"
              buildHref={buildInboxHref}
            />
          )}
        </div>
      )}
    </PageContainer>
  );
}
