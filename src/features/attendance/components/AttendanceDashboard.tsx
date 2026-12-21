"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  GraduationCap,
  History,
  Sparkles,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Props = {
  schoolSlug: string;
};

type DashboardData = {
  summary: {
    totalStudents: number;
    present: number;
    absent: number;
    late: number;
    leave: number;
    attendancePercentage: number;
  };

  recentSessions: {
    id: string;
    attendanceDate: string;
    sessionType: string;
    className: string;
    sectionName: string;
    totalStudents: number;
    present: number;
    absent: number;
    completed: boolean;
  }[];

  alerts: {
    lowAttendanceCount: number;
    threshold: number;
  };
};

export function AttendanceDashboard({ schoolSlug }: Props) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch("/api/v1/attendance/dashboard", {
          signal: controller.signal,
          cache: "no-store",
        });

        const result = await response.json();

        if (controller.signal.aborted) {
          return;
        }

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load attendance data.");
        }

        setData(result.data);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        console.error("Failed to load attendance dashboard:", error);
        setError(
          error instanceof Error
            ? error.message
            : "Unable to load attendance data.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      controller.abort();
    };
  }, [reloadKey]);

  const summary = data?.summary ?? {
    totalStudents: 0,
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    attendancePercentage: 0,
  };
  const hasAttendanceToday = summary.present + summary.absent + summary.late + summary.leave > 0;

  const recentSessions = data?.recentSessions ?? [];

  const alerts = data?.alerts ?? {
    lowAttendanceCount: 0,
    threshold: 75,
  };

  const quickActions = [
    {
      title: "Mark Attendance",
      description: "Create and manage attendance sessions.",
      icon: CheckCircle2,
      href: `/${schoolSlug}/attendance`,
      iconClass:
        "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
    },
    {
      title: "Attendance History",
      description: "Review previously recorded attendance.",
      icon: History,
      href: `/${schoolSlug}/attendance/history`,
      iconClass:
        "bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
    },
    {
      title: "Student Report",
      description: "View attendance for an individual student.",
      icon: GraduationCap,
      href: `/${schoolSlug}/attendance/reports/student`,
      iconClass:
        "bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300",
    },
    {
      title: "Class Report",
      description: "Analyse attendance by class and section.",
      icon: Users,
      href: `/${schoolSlug}/attendance/reports/class`,
      iconClass:
        "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
    },
    {
      title: "Low Attendance",
      description: "Identify students requiring attention.",
      icon: AlertTriangle,
      href: `/${schoolSlug}/attendance/reports/low`,
      iconClass:
        "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
    },
  ];

  if (loading) {
    return <AttendanceDashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="schooldb-page-enter space-y-6 pb-10">
        <PageHeader
          eyebrow="Attendance"
          title="Attendance Dashboard"
          description="Monitor attendance activity and identify students requiring attention."
        />
        <Card className="overflow-hidden rounded-2xl border-rose-500/25 bg-card shadow-xs">
          <CardContent className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
              <AlertTriangle className="size-6" />
            </div>
            <h2 className="mt-5 text-lg font-bold text-foreground">
              Unable to load attendance
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              {error}
            </p>
            <Button
              className="mt-6 rounded-xl"
              onClick={() => setReloadKey((current) => current + 1)}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="schooldb-page-enter w-full space-y-5 pb-8">
      <PageHeader
        eyebrow="Attendance"
        title="Attendance Dashboard"
        description="Monitor attendance activity and identify students requiring attention."
        action={
          <Button
            asChild
            className="w-full gap-2 rounded-xl sm:w-auto"
          >
            <Link href={`/${schoolSlug}/attendance`}>
              <CheckCircle2 className="size-4" />
              Mark Attendance
            </Link>
          </Button>
        }
      />

      {/* SUMMARY */}
      <section>
        <div className="mb-3.5 flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
            <CheckCircle2 className="size-4" />
          </div>

          <div>
            <h2 className="text-sm font-bold text-foreground">
              Attendance Overview
            </h2>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Current attendance statistics across the school.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-3 xl:grid-cols-6">
          <DashboardCard
            label="Total Students"
            value={summary.totalStudents.toLocaleString("en-IN")}
            icon={<Users className="size-4" />}
            ringClassName="ring-border/40"
            iconClassName="bg-muted text-muted-foreground"
            valueClassName="text-foreground"
          />

          <DashboardCard
            label="Present"
            value={summary.present.toLocaleString("en-IN")}
            icon={<UserCheck className="size-4" />}
            ringClassName="ring-emerald-500/15 dark:ring-emerald-400/20"
            iconClassName="bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300"
            valueClassName="text-emerald-600 dark:text-emerald-400"
          />

          <DashboardCard
            label="Absent"
            value={summary.absent.toLocaleString("en-IN")}
            icon={<UserX className="size-4" />}
            ringClassName="ring-rose-500/15 dark:ring-rose-400/20"
            iconClassName="bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
            valueClassName="text-rose-600 dark:text-rose-400"
          />

          <DashboardCard
            label="Late"
            value={summary.late.toLocaleString("en-IN")}
            icon={<Clock3 className="size-4" />}
            ringClassName="ring-amber-500/15 dark:ring-amber-400/20"
            iconClassName="bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300"
            valueClassName="text-amber-600 dark:text-amber-400"
          />

          <DashboardCard
            label="Leave"
            value={summary.leave.toLocaleString("en-IN")}
            icon={<FileText className="size-4" />}
            ringClassName="ring-sky-500/15 dark:ring-sky-400/20"
            iconClassName="bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300"
            valueClassName="text-sky-600 dark:text-sky-400"
          />

          <DashboardCard
            label="Attendance"
            value={hasAttendanceToday ? `${summary.attendancePercentage}%` : "—"}
            icon={<CheckCircle2 className="size-4" />}
            ringClassName="ring-primary/20"
            iconClassName="bg-primary/10 text-primary"
            valueClassName="text-primary"
          />
        </div>
      </section>

      {/* QUICK ACTIONS */}
      <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-xs">
        <div className="border-b border-border/60 bg-muted/20 px-5 py-3.5 md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Sparkles className="size-4" />
            </div>

            <div>
              <h2 className="text-sm font-bold text-foreground">
                Quick Actions
              </h2>

              <p className="mt-0.5 text-xs text-muted-foreground">
                Access attendance management and reporting tools.
              </p>
            </div>
          </div>
        </div>

        <CardContent className="p-4 md:p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <Link
                  key={action.title}
                  href={action.href}
                  className="group rounded-xl border border-border/70 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-indigo-500/35 hover:bg-muted/20 hover:shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${action.iconClass}`}
                    >
                      <Icon className="size-5" />
                    </div>

                    <ArrowRight className="size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
                  </div>

                  <h3 className="mt-3.5 text-sm font-bold text-foreground">
                    {action.title}
                  </h3>

                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {action.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* RECENT SESSIONS + ALERT */}
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-xs">
          <div className="border-b border-border/60 bg-muted/20 px-5 py-3.5 md:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <History className="size-4" />
                </div>

                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Recent Attendance Sessions
                  </h2>

                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Latest recorded attendance activity.
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                asChild
                className="w-fit gap-1 text-indigo-600 hover:bg-indigo-500/10 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                <Link href={`/${schoolSlug}/attendance/history`}>
                  View all
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>

          <CardContent className="p-0">
            {recentSessions.length === 0 ? (
              <EmptyState
                icon={<History className="size-6 text-muted-foreground" />}
                title="No attendance sessions yet"
                description="Attendance sessions will appear here after they are created."
                action={
                  <Button
                    asChild
                    className="mt-5 gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    <Link href={`/${schoolSlug}/attendance`}>
                      <CheckCircle2 className="size-4" />
                      Mark Attendance
                    </Link>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-border/60">
                {recentSessions.map((session) => (
                  <Link
                    key={session.id}
                    href={`/${schoolSlug}/attendance/session/${session.id}`}
                    className="group flex flex-col gap-4 p-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                        <CalendarDays className="size-4" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground">
                            {session.className} - {session.sectionName}
                          </p>

                          <SessionTypeBadge type={session.sessionType} />
                        </div>

                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                          <span>
                            {new Date(
                              session.attendanceDate,
                            ).toLocaleDateString(undefined, {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>

                          <span>{session.totalStudents} Students</span>

                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                            {session.present} Present
                          </span>

                          <span className="font-medium text-rose-600 dark:text-rose-400">
                            {session.absent} Absent
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:shrink-0">
                      <span
                        className={
                          session.completed
                            ? "rounded-full bg-emerald-500/12 px-2.5 py-1 text-[10px] font-bold tracking-wide text-emerald-700 uppercase dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "rounded-full bg-amber-500/12 px-2.5 py-1 text-[10px] font-bold tracking-wide text-amber-700 uppercase dark:bg-amber-500/20 dark:text-amber-300"
                        }
                      >
                        {session.completed ? "Completed" : "Pending"}
                      </span>

                      <ArrowRight className="size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ATTENDANCE ALERT */}
        <Card className="rounded-2xl border-border/70 bg-card shadow-xs">
          <CardContent className="p-5 md:p-6">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
                <AlertTriangle className="size-5" />
              </div>

              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Attendance Alert
                </h2>

                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                  Students requiring attendance monitoring.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-5 dark:border-rose-400/25 dark:bg-rose-500/15">
              <p className="text-[11px] font-bold tracking-wider text-rose-600 uppercase dark:text-rose-300">
                Below {alerts.threshold}% Attendance
              </p>

              <p className="mt-2 text-4xl font-bold tracking-tight text-foreground tabular-nums">
                {alerts.lowAttendanceCount.toLocaleString("en-IN")}
              </p>

              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                students require attention based on the current attendance
                threshold.
              </p>
            </div>

            <Button
              variant="outline"
              className="mt-5 h-10 w-full gap-2 rounded-xl border-indigo-500/30 text-indigo-600 hover:bg-indigo-500/10 hover:text-indigo-700 dark:border-indigo-400/30 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
              asChild
            >
              <Link href={`/${schoolSlug}/attendance/reports/low`}>
                View Low Attendance
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* FOOTNOTE */}
      <div className="flex flex-wrap items-center justify-center gap-2 px-4 text-center text-xs text-muted-foreground">
        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
        <span>Attendance monitoring is based on the active academic year.</span>
      </div>
    </div>
  );
}

function DashboardCard({
  label,
  value,
  icon,
  ringClassName = "ring-border/40",
  iconClassName = "bg-muted text-muted-foreground",
  valueClassName = "text-foreground",
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  ringClassName?: string;
  iconClassName?: string;
  valueClassName?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-border/70 bg-card p-3 shadow-xs ring-1 sm:p-4 ${ringClassName}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>

        <div
          className={`flex size-8 shrink-0 items-center justify-center rounded-xl sm:size-9 ${iconClassName}`}
        >
          {icon}
        </div>
      </div>

      <p
        className={`mt-2 text-xl font-bold tracking-tight tabular-nums sm:mt-3 sm:text-2xl ${valueClassName}`}
      >
        {value}
      </p>
    </div>
  );
}

function SessionTypeBadge({ type }: { type: string }) {
  const labels: Record<string, string> = {
    DAILY: "Daily",
    MORNING: "Morning",
    AFTERNOON: "Afternoon",
    PERIOD: "Period",
  };

  return (
    <span className="rounded-md bg-indigo-500/12 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
      {labels[type] ?? type}
    </span>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center px-6 py-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        {icon}
      </div>

      <p className="mt-4 text-sm font-semibold text-foreground">{title}</p>

      <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
        {description}
      </p>

      {action}
    </div>
  );
}

function AttendanceDashboardSkeleton() {
  return (
    <div
      className="schooldb-page-enter space-y-6 pb-10"
      aria-label="Loading attendance dashboard"
      aria-busy="true"
    >
      <PageHeader
        eyebrow="Attendance"
        title="Attendance Dashboard"
        description="Monitor attendance activity and identify students requiring attention."
        action={<div aria-hidden="true" className="h-10 w-full animate-pulse rounded-xl bg-muted sm:w-40" />}
      />

      <section>
        <div className="mb-4 flex items-center gap-3">
          <div className="size-9 animate-pulse rounded-xl bg-muted" />
          <div className="space-y-2">
            <div className="h-4 w-40 animate-pulse rounded bg-muted" />
            <div className="h-3 w-64 max-w-[70vw] animate-pulse rounded bg-muted" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="rounded-2xl border-border/70 shadow-xs">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="h-3 w-20 animate-pulse rounded bg-muted" />
                  <div className="size-9 animate-pulse rounded-xl bg-muted" />
                </div>
                <div className="mt-4 h-7 w-16 animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Card className="rounded-2xl border-border/70 shadow-xs">
          <CardContent className="space-y-4 p-5 md:p-6">
            <div className="h-5 w-48 animate-pulse rounded bg-muted" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 border-t border-border/50 pt-4"
              >
                <div className="size-10 animate-pulse rounded-xl bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-64 max-w-[65vw] animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border/70 shadow-xs">
          <CardContent className="space-y-4 p-5 md:p-6">
            <div className="size-10 animate-pulse rounded-xl bg-muted" />
            <div className="h-5 w-36 animate-pulse rounded bg-muted" />
            <div className="h-28 animate-pulse rounded-xl bg-muted" />
            <div className="h-10 animate-pulse rounded-xl bg-muted" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
