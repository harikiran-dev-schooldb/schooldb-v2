"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  BellRing,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CheckCheck,
  GraduationCap,
  IndianRupee,
  Loader2,
  Megaphone,
  Send,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import type { NotificationPreferenceValues } from "@/features/notifications/preferences";
import {
  browserPushState,
  enableBrowserPush,
  isStandalonePwa,
  type BrowserPushState,
} from "@/lib/browser-push";
import { cn } from "@/lib/utils";
import { countEnabledNotifications } from "./settings-types";

type CategoryMeta = {
  field: keyof NotificationPreferenceValues;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  tone?: "urgent";
};

const CATEGORIES: CategoryMeta[] = [
  {
    field: "announcements",
    label: "Announcements & circulars",
    description: "General school news, notices, and event updates.",
    icon: Megaphone,
  },
  {
    field: "homework",
    label: "Homework & assignments",
    description: "New homework tasks, notes, and due-date reminders.",
    icon: BookOpen,
  },
  {
    field: "attendance",
    label: "Attendance alerts",
    description: "Daily present/absent updates and attendance corrections.",
    icon: CalendarCheck,
  },
  {
    field: "fees",
    label: "Fees & payments",
    description: "Dues, payment confirmations, receipts, and reminders.",
    icon: IndianRupee,
  },
  {
    field: "exams",
    label: "Exams & results",
    description: "Exam schedules, marks updates, and report card releases.",
    icon: GraduationCap,
  },
  {
    field: "leaveUpdates",
    label: "Leave & permission updates",
    description: "Approvals, rejections, and notes on leave requests.",
    icon: CalendarClock,
  },
  {
    field: "urgent",
    label: "Urgent alerts",
    description: "Time-sensitive school safety and priority notices.",
    icon: ShieldAlert,
    tone: "urgent",
  },
];

const ALL_ENABLED: NotificationPreferenceValues = {
  announcements: true,
  homework: true,
  attendance: true,
  fees: true,
  exams: true,
  leaveUpdates: true,
  urgent: true,
};

const ESSENTIAL_ONLY: NotificationPreferenceValues = {
  announcements: true,
  homework: false,
  attendance: false,
  fees: false,
  exams: false,
  leaveUpdates: false,
  urgent: true,
};

function pushStateMeta(state: BrowserPushState | "checking") {
  switch (state) {
    case "enabled":
      return { label: "Enabled", variant: "success" as const };
    case "denied":
      return { label: "Blocked", variant: "destructive" as const };
    case "requires-install":
      return { label: "Install required", variant: "warning" as const };
    case "unsupported":
      return { label: "Unavailable", variant: "secondary" as const };
    case "checking":
      return { label: "Checking", variant: "secondary" as const };
    default:
      return { label: "Ready to enable", variant: "info" as const };
  }
}

export function NotificationPreferencesPanel({
  schoolSlug,
  notificationsHref,
  preferences,
  onPreferencesChange,
}: {
  schoolSlug: string;
  notificationsHref: string;
  preferences: NotificationPreferenceValues;
  onPreferencesChange: (next: NotificationPreferenceValues) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [savingField, setSavingField] = useState<string | null>(null);
  const [pushState, setPushState] = useState<BrowserPushState | "checking">(
    "checking",
  );
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const loadDeviceStatus = useCallback(() => {
    setPushState(browserPushState(schoolSlug));
    setInstalled(isStandalonePwa());
  }, [schoolSlug]);

  useEffect(() => {
    const id = window.setTimeout(loadDeviceStatus, 0);
    return () => window.clearTimeout(id);
  }, [loadDeviceStatus]);

  async function persistPreferences(
    next: NotificationPreferenceValues,
    key: string,
    successMessage?: string,
  ) {
    const previous = preferences;
    onPreferencesChange(next);
    setSaving(true);
    setSavingField(key);
    try {
      const response = await fetch("/api/v1/notification-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolSlug, ...next }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
        data?: NotificationPreferenceValues;
      };
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Unable to save notification settings.");
      }
      onPreferencesChange(result.data);
      if (successMessage) toast.success(successMessage);
    } catch (error) {
      onPreferencesChange(previous);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to save notification settings.",
      );
    } finally {
      setSaving(false);
      setSavingField(null);
    }
  }

  async function handleEnablePush() {
    setPushBusy(true);
    try {
      const enabled = await enableBrowserPush(schoolSlug);
      setPushState(browserPushState(schoolSlug));
      if (enabled) toast.success("Notifications enabled on this device.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to enable notifications on this device.",
      );
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestPush() {
    setPushBusy(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/v1/pwa/test-notification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolSlug }),
      });
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Test notification failed.");
      }
      setTestResult(result.message || "Test notification sent.");
      toast.success("Test notification sent. Check this device.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Test notification failed.";
      setTestResult(message);
      toast.error(message);
    } finally {
      setPushBusy(false);
    }
  }

  const enabledCount = countEnabledNotifications(preferences);
  const allOn = enabledCount === CATEGORIES.length;
  const essentialOnly =
    preferences.announcements &&
    preferences.urgent &&
    !preferences.homework &&
    !preferences.attendance &&
    !preferences.fees &&
    !preferences.exams &&
    !preferences.leaveUpdates;
  const pushMeta = pushStateMeta(pushState);

  return (
    <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                <Bell className="size-5 text-primary" />
                Notification categories
              </CardTitle>
              <CardDescription className="mt-1">
                Choose which alerts you receive for this school. Changes save immediately.
              </CardDescription>
            </div>
            <Badge variant={enabledCount > 0 ? "default" : "warning"}>
              {enabledCount} / {CATEGORIES.length} active
            </Badge>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={allOn ? "secondary" : "outline"}
              disabled={saving || allOn}
              onClick={() =>
                void persistPreferences(
                  ALL_ENABLED,
                  "all",
                  "All notification categories enabled.",
                )
              }
            >
              {savingField === "all" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCheck className="size-3.5" />
              )}
              Enable all
            </Button>
            <Button
              type="button"
              size="sm"
              variant={essentialOnly ? "secondary" : "outline"}
              disabled={saving || essentialOnly}
              onClick={() =>
                void persistPreferences(
                  ESSENTIAL_ONLY,
                  "essential",
                  "Switched to essential alerts only.",
                )
              }
            >
              {savingField === "essential" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ShieldAlert className="size-3.5" />
              )}
              Essential only
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5" aria-busy={saving}>
          {!preferences.urgent ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="leading-5">
                Urgent alerts are currently turned off. You may miss time-sensitive safety or schedule change notices.
              </p>
            </div>
          ) : null}

          <div className="divide-y divide-border/70 rounded-2xl border border-border/70 bg-card">
            {CATEGORIES.map(({ field, label, description, icon: Icon, tone }) => {
              const checked = preferences[field];
              return (
                <label
                  key={field}
                  className={cn(
                    "flex cursor-pointer items-start gap-3.5 p-4 transition-colors hover:bg-muted/25",
                    tone === "urgent" && checked && "bg-primary/[0.025]",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border",
                      checked
                        ? tone === "urgent"
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          : "border-primary/25 bg-primary/10 text-primary"
                        : "border-border/70 bg-muted/40 text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {label}
                      </span>
                      <Badge variant={checked ? "success" : "outline"}>
                        {checked ? "On" : "Off"}
                      </Badge>
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                      {description}
                    </span>
                  </span>
                  <Switch
                    className="mt-1 shrink-0"
                    checked={checked}
                    disabled={saving}
                    aria-label={label}
                    onCheckedChange={(value) =>
                      void persistPreferences(
                        { ...preferences, [field]: value },
                        field,
                      )
                    }
                  />
                </label>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="size-5 text-primary" />
              This device
            </CardTitle>
            <CardDescription>
              Push notification readiness for the browser or installed app you are using right now.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3.5">
              <Smartphone className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 text-sm font-medium">
                Push alerts
              </span>
              <Badge variant={pushMeta.variant}>{pushMeta.label}</Badge>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3.5">
              <CheckCheck className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 text-sm font-medium">
                App mode
              </span>
              <Badge variant={installed ? "success" : "secondary"}>
                {installed === null
                  ? "Checking"
                  : installed
                    ? "Installed app"
                    : "Browser tab"}
              </Badge>
            </div>

            {pushState === "available" ? (
              <Button
                type="button"
                className="w-full"
                disabled={pushBusy}
                onClick={() => void handleEnablePush()}
              >
                {pushBusy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <BellRing className="size-4" />
                )}
                Enable notifications on this device
              </Button>
            ) : null}

            {pushState === "enabled" ? (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={pushBusy}
                onClick={() => void handleTestPush()}
              >
                {pushBusy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
                Send test notification
              </Button>
            ) : null}

            {testResult ? (
              <p
                role="status"
                className="rounded-xl border border-border/70 bg-muted/35 px-3 py-2 text-xs leading-5 text-muted-foreground"
              >
                {testResult}
              </p>
            ) : null}

            {pushState === "requires-install" ? (
              <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2.5 text-xs leading-5 text-amber-900 dark:text-amber-200">
                On iPhone or iPad, add SchoolDB to your Home Screen, open the installed app, and return here to turn on push alerts.
              </p>
            ) : null}

            {pushState === "denied" ? (
              <p className="rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                Notifications are blocked in your browser or device settings. Allow SchoolDB there, then refresh this page.
              </p>
            ) : null}

            <div className="grid gap-2 pt-1">
              <Button asChild variant="outline" className="w-full justify-between">
                <Link href={notificationsHref}>
                  <span className="inline-flex items-center gap-2">
                    <Bell className="size-4" />
                    Open notification inbox
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-between">
                <Link href={`/${schoolSlug}/pwa`}>
                  <span className="inline-flex items-center gap-2">
                    <Smartphone className="size-4" />
                    Full app &amp; delivery settings
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
