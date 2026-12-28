import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CircleDollarSign,
  ClipboardCheck,
  UsersRound,
} from "lucide-react";

import {
  assertStudioReviewAccess,
  canUseStudio,
  type StudioActor,
} from "./studio-access";
import { getCachedSchoolReport } from "./analytics-cache";
import { schoolDate } from "./studio-core";
import { prisma } from "@/lib/prisma";
import { isStudioSchemaReady } from "./studio-readiness";

export async function PrincipalBriefing({ actor }: { actor: StudioActor }) {
  if (!canUseStudio(actor, "management")) return null;
  const today = schoolDate();
  const report = await getCachedSchoolReport(actor.schoolId, {});
  if (!report) return null;
  let canReview = true;
  try {
    assertStudioReviewAccess(actor);
  } catch {
    canReview = false;
  }
  if (canReview) canReview = await isStudioSchemaReady();
  const tasks = canReview
    ? await prisma.strategicWorkflow.count({
        where: {
          schoolId: actor.schoolId,
          createdByUserId: actor.userId,
          type: "REPORT_REVIEW",
          dueAt: { lt: new Date() },
          status: { notIn: ["COMPLETED", "CANCELLED"] },
        },
      })
    : 0;
  const currency = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);

  const items = [
    {
      icon: CalendarCheck2,
      title: "Attendance support",
      value: report.attendance.total
        ? `${report.attendance.lowCount} students`
        : "No data",
      detail: `Below ${report.settings.lowAttendanceThreshold}% · ${report.scope.from} to ${report.scope.to}`,
      href: `/${actor.school.slug}/attendance/reports/low?${new URLSearchParams({
        academicYearId: report.scope.academicYearId,
        fromDate: report.scope.from,
        toDate: report.scope.to,
        threshold: String(report.settings.lowAttendanceThreshold),
      })}`,
      iconClass:
        "bg-blue-500/12 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300",
      ringClass: "ring-blue-500/12 dark:ring-blue-400/15",
    },
    {
      icon: CircleDollarSign,
      title: "Outstanding fees",
      value: currency(report.fees.outstanding),
      detail: "Current academic-year ledger balance",
      href: `/${actor.school.slug}/fees/outstanding`,
      iconClass:
        "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
      ringClass: "ring-amber-500/15 dark:ring-amber-400/20",
    },
    {
      icon: UsersRound,
      title: "Admissions review",
      value: `${report.admissions.submitted + report.admissions.underReview} apps`,
      detail: `Submitted & under review · ${report.scope.from} to ${report.scope.to}`,
      href: `/${actor.school.slug}/admissions/reviews`,
      iconClass:
        "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
      ringClass: "ring-emerald-500/15 dark:ring-emerald-400/20",
    },
    ...(canReview
      ? [
          {
            icon: ClipboardCheck,
            title: "Overdue reviews",
            value: String(tasks),
            detail: "Assigned report reviews past due date",
            href: `/${actor.school.slug}/strategic-workflows?type=REPORT_REVIEW`,
            iconClass:
              tasks > 0
                ? "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
                : "bg-primary/10 text-primary",
            ringClass:
              tasks > 0
                ? "ring-rose-500/15 dark:ring-rose-400/20"
                : "ring-primary/15",
          },
        ]
      : []),
  ];

  return (
    <section className="space-y-2.5 print:hidden" aria-label="Principal’s briefing">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-primary" />
          <h2 className="text-xs font-bold tracking-wide text-foreground uppercase">
            Principal’s briefing
          </h2>
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
            {today}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {report.scope.academicYearName} · Updated{" "}
          {new Date(report.scope.generatedAt).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          IST
        </p>
      </header>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className={`group flex min-w-0 items-center gap-3 rounded-2xl border border-border/75 bg-card px-3.5 py-3 shadow-xs ring-1 transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-sm ${item.ringClass}`}
          >
            <span
              className={`flex size-9.5 shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}
            >
              <item.icon className="size-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
                {item.title}
              </p>
              <p className="mt-0.5 truncate text-lg leading-tight font-bold tracking-tight tabular-nums text-foreground">
                {item.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {item.detail}
              </p>
            </div>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>
    </section>
  );
}
