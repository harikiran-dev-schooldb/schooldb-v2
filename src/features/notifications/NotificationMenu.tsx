"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { SCHOOL_TIME_ZONE } from "@/lib/date-time";
import { isApplePlatform } from "@/lib/browser-push";
import {
  playNotificationSound,
  prepareNotificationSound,
} from "@/lib/browser-notification-sound";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  category: string;
  priority: string;
  targetLabel: string;
  sourceType?: string | null;
  sourceId?: string | null;
  attendanceDate?: string | null;
  publishedAt: string;
  read: boolean;
};

type Feed = {
  unreadCount: number;
  items: NotificationItem[];
};

async function updateAppBadge(count: number) {
  if (!("setAppBadge" in navigator)) return;
  try {
    if (count > 0) await navigator.setAppBadge(count);
    else if ("clearAppBadge" in navigator) await navigator.clearAppBadge();
  } catch {
    // Badging is optional and can be unavailable despite feature detection.
  }
}

function notificationDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: SCHOOL_TIME_ZONE,
  }).format(new Date(value));
}

export function NotificationMenu({
  schoolSlug,
  notificationsHref = `/${schoolSlug}/notification-inbox`,
  initialUnreadCount = 0,
}: {
  schoolSlug: string;
  notificationsHref?: string;
  initialUnreadCount?: number;
}) {
  const router = useRouter();
  const [feed, setFeed] = useState<Feed>(() => ({
    unreadCount: initialUnreadCount,
    items: [],
  }));
  const [loading, setLoading] = useState(true);

  const loadFeed = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/v1/notifications?schoolSlug=${encodeURIComponent(schoolSlug)}`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (response.ok && result.success) {
        setFeed(result.data);
        void updateAppBadge(result.data.unreadCount);
      }
    } finally {
      setLoading(false);
    }
  }, [schoolSlug]);

  useEffect(() => {
    prepareNotificationSound();
    void loadFeed();
    const refresh = () => {
      if (document.visibilityState === "visible") void loadFeed();
    };
    document.addEventListener("visibilitychange", refresh);
    const pushMessage = (event: MessageEvent) => {
      if (event.data?.type === "SCHOOLDB_PUSH_RECEIVED") void loadFeed();
    };
    navigator.serviceWorker?.addEventListener("message", pushMessage);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      navigator.serviceWorker?.removeEventListener("message", pushMessage);
    };
  }, [loadFeed]);

  useEffect(() => {
    if (
      isApplePlatform()
      || !("Notification" in window)
      || Notification.permission !== "granted"
    ) {
      return;
    }

    let unsubscribe: (() => void) | undefined;
    void Promise.all([
      import("firebase/messaging"),
      import("@/lib/firebase-client"),
    ]).then(async ([firebaseMessaging, firebaseClient]) => {
      const messaging = await firebaseClient.webMessaging();
      if (!messaging) return;
      unsubscribe = firebaseMessaging.onMessage(messaging, (payload) => {
        void loadFeed();
        const title = payload.notification?.title || payload.data?.title;
        const body = payload.notification?.body || payload.data?.body;
        if (title) {
          void playNotificationSound();
          toast.info(title, { description: body });
        }
      });
    }).catch(() => {
      // Foreground refresh is an enhancement; background delivery remains active.
    });

    return () => unsubscribe?.();
  }, [loadFeed]);

  async function markRead(entries: NotificationItem[], destination?: string) {
    const unreadEntries = entries.filter((entry) => !entry.read);
    if (unreadEntries.length > 0) {
      const ids = new Set(unreadEntries.map((entry) => entry.id));
      const nextUnread = Math.max(0, feed.unreadCount - 1);
      setFeed((current) => ({
        unreadCount: nextUnread,
        items: current.items.map((entry) =>
          ids.has(entry.id) ? { ...entry, read: true } : entry,
        ),
      }));
      await Promise.all(
        unreadEntries.map((entry) =>
          fetch("/api/v1/notifications", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              schoolSlug,
              announcementId: entry.id,
              read: true,
            }),
          }),
        ),
      );
      void updateAppBadge(nextUnread);
    }
    const item = entries[0];
    if (destination) {
      router.push(destination);
      return;
    }
    router.push(item.sourceType === "SUPPORT_TICKET" && item.sourceId ? `${notificationsHref}?announcementId=${encodeURIComponent(item.id)}` : notificationsHref);
  }

  const isSelfService = notificationsHref.includes("/my/");
  const dayKey = (value: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: SCHOOL_TIME_ZONE }).format(new Date(value));
  const groups = new Map<string, NotificationItem[]>();
  for (const item of feed.items) {
    const key =
      item.sourceType === "SUPPORT_TICKET" && item.sourceId
        ? `ticket:${item.sourceId}`
        : item.category === "ATTENDANCE_SUMMARY"
          ? `attendance-day:${item.attendanceDate || dayKey(item.publishedAt)}`
          : item.category === "HOMEWORK"
            ? `homework-day:${dayKey(item.publishedAt)}`
            : `announcement:${item.id}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  const resolveDestination = (key: string, item: NotificationItem): string | undefined => {
    if (key.startsWith("attendance-day:")) {
      return isSelfService ? `/${schoolSlug}/my/attendance` : `/${schoolSlug}/notification-inbox`;
    }
    if (key.startsWith("homework-day:")) {
      return isSelfService ? `/${schoolSlug}/my/homework` : `/${schoolSlug}/homework`;
    }
    if (isSelfService) {
      if (item.category === "FEES") return `/${schoolSlug}/my/fees`;
      if (item.category === "ATTENDANCE") return `/${schoolSlug}/my/attendance`;
      if (item.category === "EXAM") return `/${schoolSlug}/my/exams`;
      if (item.category === "RESULTS") return `/${schoolSlug}/my/results`;
      if (item.category === "LEAVE_REQUEST") return `/${schoolSlug}/my/leave`;
    }
    return undefined;
  };

  return (
    <DropdownMenu onOpenChange={(open) => open && void loadFeed()}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={
            feed.unreadCount
              ? `Notifications, ${feed.unreadCount} unread`
              : "Notifications"
          }
          className="relative size-8 rounded-full text-foreground/75 transition-colors hover:bg-muted/70 hover:text-foreground sm:size-8"
        >
          <Bell className="size-[18px]" />
          {feed.unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-[10px] font-bold leading-3.5 text-primary-foreground">
              {feed.unreadCount > 99 ? "99+" : feed.unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[min(92vw,380px)] rounded-2xl p-2 shadow-xl"
      >
        <div className="flex items-center justify-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
          <span className="text-xs text-muted-foreground">
            {feed.unreadCount ? `${feed.unreadCount} unread` : "All caught up"}
          </span>
        </div>
        <DropdownMenuSeparator />
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading updates
          </div>
        ) : feed.items.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            No notifications yet.
          </div>
        ) : (
          [...groups.entries()].slice(0, 6).map(([key, entries]) => {
            const item = entries[0];
            const unread = entries.filter(entry => !entry.read).length;
            const isAttendanceGroup = key.startsWith("attendance-day:");
            const isHomeworkGroup = key.startsWith("homework-day:");
            const displayTitle = isAttendanceGroup
              ? `Daily attendance summary`
              : isHomeworkGroup
                ? `Homework updates`
                : item.title;
            const displayBody = isAttendanceGroup
              ? `${new Set(entries.map((e) => e.title.replace(/\s*attendance completed$/i, "").trim())).size} classes marked`
              : isHomeworkGroup
                ? `${entries.length} ${entries.length === 1 ? "assignment posted" : "assignments posted"}`
                : item.body;
            const dotClass =
              unread === 0
                ? "bg-muted-foreground/25"
                : item.priority === "URGENT"
                  ? "bg-destructive"
                  : isAttendanceGroup
                    ? "bg-emerald-500"
                    : "bg-primary";
            return (
            <DropdownMenuItem
              key={key}
              className="cursor-pointer items-start gap-3 rounded-xl px-3 py-3"
              onSelect={() => void markRead(entries, resolveDestination(key, item))}
            >
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${dotClass}`} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">
                    {displayTitle}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {notificationDate(isAttendanceGroup && item.attendanceDate ? `${item.attendanceDate}T00:00:00.000Z` : item.publishedAt)}
                  </span>
                </span>
                <span className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {displayBody}
                </span>
                {entries.length > 1 && key.startsWith("ticket:") && (
                  <span className="mt-1 block text-[11px] font-medium text-primary">{entries.length} ticket updates</span>
                )}
              </span>
            </DropdownMenuItem>
            );
          })
        )}
        <DropdownMenuSeparator />
        <div>
          <DropdownMenuItem
            className="cursor-pointer justify-center rounded-xl"
            onSelect={() => router.push(notificationsHref)}
          >
            <Check className="size-4" /> View all
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
