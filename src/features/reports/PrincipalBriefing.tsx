import Link from "next/link";
import { ArrowRight, CalendarCheck2, CircleDollarSign, ClipboardCheck, UsersRound } from "lucide-react";
import { assertStudioReviewAccess, canUseStudio, type StudioActor } from "./studio-access";
import { getCachedSchoolReport } from "./analytics-cache";
import { schoolDate } from "./studio-core";
import { prisma } from "@/lib/prisma";

export async function PrincipalBriefing({ actor }: { actor: StudioActor }) {
  if (!canUseStudio(actor, "management")) return null;
  const today = schoolDate();
  const report = await getCachedSchoolReport(actor.schoolId, {});
  if (!report) return null;
  let canReview = true;
  try { assertStudioReviewAccess(actor); } catch { canReview = false; }
  const tasks = canReview ? await prisma.strategicWorkflow.count({ where: { schoolId: actor.schoolId, createdByUserId: actor.userId, type: "REPORT_REVIEW", dueAt: { lt: new Date() }, status: { notIn: ["COMPLETED", "CANCELLED"] } } }) : 0;
  const currency = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
  const items = [
    { icon: CalendarCheck2, title: "Attendance support", value: report.attendance.total ? `${report.attendance.lowCount} students` : "No marked attendance", detail: `Below ${report.settings.lowAttendanceThreshold}% in ${report.scope.from} to ${report.scope.to}`, href: `/${actor.school.slug}/attendance/reports/low?${new URLSearchParams({ academicYearId: report.scope.academicYearId, fromDate: report.scope.from, toDate: report.scope.to, threshold: String(report.settings.lowAttendanceThreshold) })}` },
    { icon: CircleDollarSign, title: "Outstanding fees", value: currency(report.fees.outstanding), detail: "Current academic-year ledger; verify terms and concessions before follow-up", href: `/${actor.school.slug}/fees/outstanding` },
    { icon: UsersRound, title: "Admissions to review", value: `${report.admissions.submitted + report.admissions.underReview} applications`, detail: `Current status of applications in ${report.scope.from} to ${report.scope.to}`, href: `/${actor.school.slug}/admissions/reviews` },
    ...(canReview ? [{ icon: ClipboardCheck, title: "My overdue report reviews", value: String(tasks), detail: "Live assigned reviews you created; complete or record the next action", href: `/${actor.school.slug}/strategic-workflows?type=REPORT_REVIEW` }] : []),
  ];
  return <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6 print:hidden"><header><p className="text-xs font-bold uppercase tracking-widest text-primary">Principal’s briefing · {today}</p><h2 className="mt-1 text-xl font-bold">Where your attention is needed</h2><p className="mt-1 text-xs text-muted-foreground">{report.scope.academicYearName} · Prepared {new Date(report.scope.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST. Each finding states its reporting basis.</p></header><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{items.map(item => <Link key={item.title} href={item.href} className="group rounded-xl border p-4 transition-colors hover:border-primary/40 hover:bg-muted/20"><div className="flex items-center justify-between text-primary"><item.icon className="size-4" /><ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" /></div><p className="mt-3 text-xs font-medium text-muted-foreground">{item.title}</p><p className="mt-1 text-xl font-bold tabular-nums">{item.value}</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.detail}</p></Link>)}</div></section>;
}
