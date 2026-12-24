import Link from "next/link";
import { ArrowRight, CalendarCheck2, CircleDollarSign, ClipboardCheck, UsersRound } from "lucide-react";
import { assertStudioReviewAccess, canUseStudio, type StudioActor } from "./studio-access";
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
  try { assertStudioReviewAccess(actor); } catch { canReview = false; }
  if (canReview) canReview = await isStudioSchemaReady();
  const tasks = canReview ? await prisma.strategicWorkflow.count({ where: { schoolId: actor.schoolId, createdByUserId: actor.userId, type: "REPORT_REVIEW", dueAt: { lt: new Date() }, status: { notIn: ["COMPLETED", "CANCELLED"] } } }) : 0;
  const currency = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
  const items = [
    { icon: CalendarCheck2, title: "Attendance support", value: report.attendance.total ? `${report.attendance.lowCount} students` : "No marked attendance", detail: `Below ${report.settings.lowAttendanceThreshold}% in ${report.scope.from} to ${report.scope.to}`, href: `/${actor.school.slug}/attendance/reports/low?${new URLSearchParams({ academicYearId: report.scope.academicYearId, fromDate: report.scope.from, toDate: report.scope.to, threshold: String(report.settings.lowAttendanceThreshold) })}` },
    { icon: CircleDollarSign, title: "Outstanding fees", value: currency(report.fees.outstanding), detail: "Current academic-year ledger; verify terms and concessions before follow-up", href: `/${actor.school.slug}/fees/outstanding` },
    { icon: UsersRound, title: "Admissions to review", value: `${report.admissions.submitted + report.admissions.underReview} applications`, detail: `Current status of applications in ${report.scope.from} to ${report.scope.to}`, href: `/${actor.school.slug}/admissions/reviews` },
    ...(canReview ? [{ icon: ClipboardCheck, title: "My overdue report reviews", value: String(tasks), detail: "Live assigned reviews you created; complete or record the next action", href: `/${actor.school.slug}/strategic-workflows?type=REPORT_REVIEW` }] : []),
  ];
  const tones = [
    "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
    "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
    "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300",
  ];
  return (
    <section className="space-y-3 print:hidden" aria-label="Principal’s briefing">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-primary" /><h2 className="text-xs font-semibold text-foreground">Principal’s briefing</h2><span className="text-[11px] text-muted-foreground">{today}</span></div>
        <p className="text-[10px] text-muted-foreground">{report.scope.academicYearName} · Updated {new Date(report.scope.generatedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })} IST</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item, index) => (
          <Link key={item.title} href={item.href} className="group relative min-w-0 rounded-2xl border border-border/80 bg-card p-4 transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-sm">
            <div className="flex items-center justify-between gap-3"><p className="text-[11px] font-medium text-muted-foreground">{item.title}</p><span className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${tones[index]}`}><item.icon className="size-4" /></span></div>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">{item.value}</p>
            <p className="mt-2 pr-4 text-[10px] leading-relaxed text-muted-foreground">{item.detail}</p>
            <ArrowRight className="absolute bottom-4 right-4 size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>
    </section>
  );
}
