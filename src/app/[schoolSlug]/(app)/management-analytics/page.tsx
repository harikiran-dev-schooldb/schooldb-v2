import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import {
  AlertTriangle,
  BookOpenCheck,
  Building2,
  BusFront,
  CalendarCheck2,
  CircleDollarSign,
  Goal,
  IndianRupee,
  LibraryBig,
  TrendingUp,
  UsersRound,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { randomUUID } from "node:crypto";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { SchoolAssistantPanel } from "@/features/school-assistant/SchoolAssistantPanel";
import type { Topic } from "@/features/school-assistant/core";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";
import { AnalyticsSettingsPanel } from "@/features/reports/AnalyticsSettingsPanel";
import { ReportsFilters } from "@/features/reports/ReportsFilters";
import { ReportPageActions } from "@/features/reports/ReportPageActions";
import {
  getCachedSchoolPortfolio,
  getCachedSchoolReport,
} from "@/features/reports/analytics-cache";
import { requireRole } from "@/lib/auth";
import { OperationalIntelligencePanel } from "@/features/reports/OperationalIntelligencePanel";
import { MultiYearPanel } from "@/features/reports/MultiYearPanel";
import { DecisionIntelligencePanel } from "@/features/reports/DecisionIntelligencePanel";
import { AnalyticsTabsShell } from "@/features/reports/AnalyticsTabsShell";

type Props = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{
    academicYearId?: string;
    classId?: string;
    sectionId?: string;
    from?: string;
    to?: string;
  }>;
};

function currency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

export default async function ManagementAnalyticsPage({ params, searchParams }: Props) {
  const [{ schoolSlug }, filters] = await Promise.all([params, searchParams]);
  const membership = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    schoolSlug,
  );
  const report = await getCachedSchoolReport(membership.schoolId, filters);
  const assistantSources: [Topic, string, StaffPermissionModule][] = [
    ["attendance", "attendance/reports/low", "ATTENDANCE"],
    ["fees", "fees/outstanding", "FEES"],
    ["academics", "exams", "LEARNING"],
    ["admissions", "admissions/reviews", "ADMISSIONS"],
    ["workflows", "strategic-workflows", "SUPPORT"],
    ["students", "students", "STUDENTS"],
  ];
  const assistantTopics = assistantSources.filter(([, route, module]) =>
    isRouteAllowed(membership.school, route) && isMemberRouteAllowed(membership, route) && hasModuleAccess(membership, module, "VIEW")
  ).map(([topic]) => topic);
  const canUseAssistant = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role) &&
    hasModuleAccess(membership, "REPORTS", "VIEW") && isRouteAllowed(membership.school, "management-analytics") &&
    isMemberRouteAllowed(membership, "management-analytics") && assistantTopics.length > 0;
  const canRead = (route: string, module: StaffPermissionModule) =>
    isRouteAllowed(membership.school, route) && isMemberRouteAllowed(membership, route) && hasModuleAccess(membership,module,"VIEW");
  const canReadBrief = ["SUPER_ADMIN","SCHOOL_ADMIN"].includes(membership.role) && canRead("management-analytics","REPORTS");
  const assistantAiAvailable = process.env.SCHOOL_ASSISTANT_AI_ENABLED === "true" &&
    Boolean(process.env.OPENAI_API_KEY && process.env.SCHOOL_ASSISTANT_AI_MODEL);
  const reportId = randomUUID();
  const generatedBy = [membership.user.firstName, membership.user.lastName]
    .filter(Boolean)
    .join(" ")
    .trim() || membership.user.email || "SchoolDB authorized user";

  if (!report) {
    return (
      <PageContainer>
        <PageHeader
          title="School Analytics"
          description="Create an academic year to start viewing school analytics."
        />
        <Card>
          <CardContent className="flex min-h-72 flex-col items-center justify-center text-center">
            <CalendarCheck2 className="size-10 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-bold">
              No academic year available
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Add and activate an academic year, then return to this analytics
              dashboard.
            </p>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  const portfolio = membership.role === "SUPER_ADMIN"
    ? await getCachedSchoolPortfolio(membership.userId, {
        from: report.scope.from,
        to: report.scope.to,
      })
    : [];

  const hasCustomAttendanceRange = Boolean(filters.from || filters.to);
  const attendanceTrendStart = new Date(`${report.scope.to}T00:00:00`);
  attendanceTrendStart.setDate(attendanceTrendStart.getDate() - 29);
  const attendanceTrendStartKey = [
    attendanceTrendStart.getFullYear(),
    String(attendanceTrendStart.getMonth() + 1).padStart(2, "0"),
    String(attendanceTrendStart.getDate()).padStart(2, "0"),
  ].join("-");

  const attendanceTrend = hasCustomAttendanceRange
    ? report.attendance.daily
    : report.attendance.daily.filter(
        (day) => day.date >= attendanceTrendStartKey,
      );

  const attendanceTrendAbsences = attendanceTrend.reduce(
    (sum, day) => sum + day.absent,
    0,
  );
  const attendanceTrendAverage = attendanceTrend.length
    ? Math.round(attendanceTrendAbsences / attendanceTrend.length)
    : 0;
  const attendanceTrendHighest = Math.max(
    0,
    ...attendanceTrend.map((day) => day.absent),
  );
  const periodDays = Math.max(
    1,
    Math.round(
      (new Date(`${report.scope.to}T00:00:00`).getTime() -
        new Date(`${report.scope.from}T00:00:00`).getTime()) /
        86_400_000,
    ) + 1,
  );
  const periodTargetFactor = periodDays / 30;
  const collectionTarget = report.settings.monthlyCollectionTarget * periodTargetFactor;
  const expenseBudget = report.settings.monthlyExpenseBudget * periodTargetFactor;
  const admissionsTarget = report.settings.monthlyAdmissionsTarget * periodTargetFactor;

  return (
    <PageContainer>
      <div className="print:hidden">
        <PageHeader
          title="School Decision Intelligence"
          description={`Monitor student strength, attendance, finance, academics and school operations in one place. Updated ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(report.scope.generatedAt))}.`}
          actions={<ReportPageActions schoolSlug={schoolSlug} />}
        />
      </div>

      <header className="mb-6 hidden border-b pb-4 print:block">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-indigo-600">
          SchoolDB · Official school report
        </p>
        <h1 className="mt-2 text-2xl font-black">{membership.school.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {report.scope.academicYearName} · {report.scope.className} ·{" "}
          {report.scope.sectionName} · {shortDate(report.scope.from)} to{" "}
          {shortDate(report.scope.to)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Report ID: {reportId} · Generated by {generatedBy} · Closed academic years include their historical enrollment cohort; live operations remain current
        </p>
      </header>

      <ReportsFilters
        key={`${report.scope.academicYearId}:${report.scope.classId}:${report.scope.sectionId}:${report.scope.from}:${report.scope.to}`}
        schoolSlug={schoolSlug}
        routePath="management-analytics"
        initial={{
          academicYearId: report.scope.academicYearId,
          classId: report.scope.classId,
          sectionId: report.scope.sectionId,
          from: report.scope.from,
          to: report.scope.to,
        }}
      />

      <AnalyticsTabsShell
        hasAssistant={canUseAssistant}
        overview={
          <>
            <section className="rounded-2xl border border-border/80 bg-card px-4 py-3.5 sm:px-5 sm:py-4 print:bg-white print:shadow-none">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
                    Reporting scope
                  </p>
                  <h2 className="mt-0.5 text-xl font-black tracking-tight text-foreground sm:text-2xl">
                    {report.scope.className}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {report.scope.sectionName} · {report.scope.academicYearName} ·{" "}
                    {shortDate(report.scope.from)} – {shortDate(report.scope.to)}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <HeroMetric
                    label="Students"
                    value={report.students.total.toLocaleString("en-IN")}
                  />
                  <HeroMetric
                    label="Attendance"
                    value={`${report.attendance.percentage}%`}
                  />
                  <HeroMetric
                    label="Collected"
                    value={currency(report.fees.collected)}
                  />
                  <HeroMetric
                    label="Exam average"
                    value={`${report.academics.averagePercentage}%`}
                  />
                </div>
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                icon={UsersRound}
                label="Student strength"
                value={report.students.total.toLocaleString("en-IN")}
                detail={`${report.students.classes.length} class${report.students.classes.length === 1 ? "" : "es"} in scope`}
                tone="indigo"
                href={`/${schoolSlug}/students`}
              />
              <MetricCard
                icon={CalendarCheck2}
                label="Attendance"
                value={`${report.attendance.percentage}%`}
                detail={`${report.attendance.percentagePointChange >= 0 ? "+" : ""}${report.attendance.percentagePointChange} pts vs previous period`}
                tone="emerald"
                href={`/${schoolSlug}/attendance/dashboard`}
              />
              <MetricCard
                icon={IndianRupee}
                label="Fees collected"
                value={currency(report.fees.collected)}
                detail={report.fees.collectionChangePercentage === null ? `${report.fees.payments} payments · selected period` : `${report.fees.collectionChangePercentage >= 0 ? "+" : ""}${report.fees.collectionChangePercentage}% vs previous period`}
                tone="blue"
                href={`/${schoolSlug}/fees/payments`}
              />
              <MetricCard
                icon={WalletCards}
                label="Outstanding fees"
                value={currency(report.fees.outstanding)}
                detail={`${report.fees.collectionEfficiency}% · academic-year ledger`}
                tone={report.fees.outstanding > 0 ? "amber" : "emerald"}
                href={`/${schoolSlug}/fees/outstanding?academicYearId=${encodeURIComponent(report.scope.academicYearId)}`}
              />
            </section>

            <div>
              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <TargetCard
                  icon={CalendarCheck2}
                  label="Attendance goal"
                  value={report.attendance.percentage}
                  target={report.settings.attendanceTarget}
                  suffix="%"
                  higherIsBetter
                />
                <TargetCard
                  icon={CircleDollarSign}
                  label="Collection goal"
                  value={report.fees.collected}
                  target={collectionTarget}
                  formatter={currency}
                  higherIsBetter
                  disabled={report.settings.monthlyCollectionTarget === 0}
                />
                <TargetCard
                  icon={WalletCards}
                  label="Expense budget"
                  value={report.finance.expenses}
                  target={expenseBudget}
                  formatter={currency}
                  higherIsBetter={false}
                  disabled={report.settings.monthlyExpenseBudget === 0}
                />
                <TargetCard
                  icon={UsersRound}
                  label="Admissions goal"
                  value={report.admissions.converted}
                  target={admissionsTarget}
                  higherIsBetter
                  disabled={report.settings.monthlyAdmissionsTarget === 0}
                />
                <TargetCard
                  icon={Goal}
                  label="Academic goal"
                  value={report.academics.passPercentage}
                  target={report.settings.academicPassTarget}
                  suffix="%"
                  higherIsBetter
                />
              </section>
              <p className="mt-2 text-right text-[11px] text-muted-foreground">
                Monthly financial and admissions goals are prorated to this {periodDays}-day reporting period.
              </p>
            </div>

            <section className="premium-card space-y-3 rounded-2xl bg-card p-4 sm:p-5 print:hidden">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-600 dark:text-amber-400">Action Signals</p>
                <h2 className="mt-0.5 text-base font-bold text-foreground">Management action centre</h2>
                <p className="text-xs text-muted-foreground">Signals from the selected report scope. Operational workspaces may require matching filters.</p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "Low attendance", value: report.attendance.lowCount, route: "attendance/reports/low", accent: "border-l-amber-500 bg-amber-50/35 dark:bg-amber-500/8" },
                  { label: "Overdue fee installments", value: report.fees.overdueAlert.count, route: "fees/outstanding", accent: "border-l-rose-500 bg-rose-50/35 dark:bg-rose-500/8" },
                  { label: "Admissions under review", value: report.admissions.underReview, route: "admissions/reviews", accent: "border-l-indigo-500 bg-indigo-50/35 dark:bg-indigo-500/8" },
                  { label: "Overdue library loans", value: report.operations.overdueLoans, route: "library", accent: "border-l-violet-500 bg-violet-50/35 dark:bg-violet-500/8" },
                ]
                  .filter((item) => isRouteAllowed(membership.school, item.route) && isMemberRouteAllowed(membership, item.route))
                  .map((item) => (
                    <Link key={item.route} href={`/${schoolSlug}/${item.route}`} className={`group rounded-xl border border-border/80 border-l-4 p-3.5 transition-all hover:border-indigo-300/70 hover:shadow-xs dark:hover:border-indigo-400/30 ${item.accent}`}>
                      <p className="text-2xl font-black tracking-tight tabular-nums text-foreground">{item.value.toLocaleString("en-IN")}</p>
                      <p className="mt-0.5 text-xs font-semibold text-foreground">{item.label}</p>
                      <p className="mt-2 text-[11px] font-semibold text-indigo-600 group-hover:underline dark:text-indigo-400">Open workspace →</p>
                    </Link>
                  ))}
              </div>
            </section>

            <section className="premium-card rounded-2xl bg-card p-4 sm:p-5 print:hidden">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">Executive Workspaces</p>
              <h2 className="mt-0.5 text-base font-bold text-foreground">Principal review workspace</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Open the enabled workspaces to review evidence and agree next actions. These workspaces use their own academic-year scope.</p>
              <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  { route: "strategic-workflows", title: "Student support & interventions", detail: "Review observed exam and attendance signals and assign follow-ups." },
                  { route: "compliance", title: "Compliance & identity", detail: "Review identity readiness, consent, deadlines and attendance notices." },
                  { route: "timetable", title: "Timetable & staffing", detail: "Review class schedules and teacher allocation conflicts." },
                ]
                  .filter(({ route }) => isRouteAllowed(membership.school, route) && isMemberRouteAllowed(membership, route))
                  .map(({ route, title, detail }) => (
                    <Link key={route} href={`/${schoolSlug}/${route}`} className="group rounded-xl border border-border/80 bg-muted/20 p-3.5 transition-all hover:border-indigo-300/70 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-primary dark:hover:border-indigo-400/30">
                      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
                      <p className="mt-2.5 text-[11px] font-semibold text-indigo-600 group-hover:underline dark:text-indigo-400">Open workspace →</p>
                    </Link>
                  ))}
              </div>
            </section>

            {portfolio.length > 1 && (
              <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_35px_rgba(15,23,42,0.045)] print:break-inside-avoid print:shadow-none">
                <div className="flex flex-col gap-3 border-b bg-gradient-to-r from-white via-indigo-50/40 to-violet-50/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                      <Building2 className="size-5" />
                    </div>
                    <div>
                      <h2 className="font-bold">Multi-school portfolio</h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Compare your authorized schools over the same reporting dates.
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline">{portfolio.length} schools</Badge>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.12em] text-slate-400">
                      <tr>
                        <th className="px-5 py-3">School</th>
                        <th className="px-5 py-3 text-right">Students</th>
                        <th className="px-5 py-3 text-right">Attendance</th>
                        <th className="px-5 py-3 text-right">Collected</th>
                        <th className="px-5 py-3 text-right">Outstanding</th>
                        <th className="px-5 py-3 text-right">Efficiency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {portfolio.map((item) => (
                        <tr key={item.id} className={item.slug === schoolSlug ? "bg-indigo-50/35" : "hover:bg-slate-50/70"}>
                          <td className="px-5 py-4">
                            <Link
                              href={`/${item.slug}/management-analytics?from=${encodeURIComponent(report.scope.from)}&to=${encodeURIComponent(report.scope.to)}`}
                              className="font-bold text-slate-900 hover:text-indigo-700"
                            >
                              {item.name}
                            </Link>
                            {item.slug === schoolSlug && <Badge className="ml-2" variant="secondary">Current</Badge>}
                          </td>
                          <td className="px-5 py-4 text-right font-semibold">{item.students.toLocaleString("en-IN")}</td>
                          <td className="px-5 py-4 text-right font-semibold">{item.attendancePercentage}%</td>
                          <td className="px-5 py-4 text-right font-semibold">{currency(item.collected)}</td>
                          <td className="px-5 py-4 text-right font-semibold text-amber-700">{currency(item.outstanding)}</td>
                          <td className="px-5 py-4 text-right font-semibold">{item.collectionEfficiency}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        }
        academics={
          <>
            {assistantTopics.includes("academics") && canUseAssistant && (
              <DecisionIntelligencePanel
                schoolId={membership.schoolId}
                schoolSlug={schoolSlug}
                academicYearId={report.scope.academicYearId}
                classId={report.scope.classId}
                sectionId={report.scope.sectionId}
                from={report.scope.from}
                to={report.scope.to}
                canReviewFollowUps={isRouteAllowed(membership.school, "student-follow-ups") && isMemberRouteAllowed(membership, "student-follow-ups")}
              />
            )}
            <ReportCard
              title="Academic performance"
              description="Exam performance within the selected dates"
              badge={`${report.academics.marks} marks`}
            >
              <div className="mb-5 grid grid-cols-3 gap-3">
                <MiniMetric label="Average" value={`${report.academics.averagePercentage}%`} />
                <MiniMetric label="Pass rate" value={`${report.academics.passPercentage}%`} />
                <MiniMetric label="Homework" value={report.academics.homework} />
              </div>
              <BarList
                rows={report.academics.subjects.map((item) => ({
                  label: item.name,
                  value: item.averagePercentage,
                  suffix: "%",
                }))}
                maximum={100}
                empty="No exam marks recorded for this period."
              />
            </ReportCard>
            {canReadBrief && (
              <MultiYearPanel
                schoolId={membership.schoolId}
                schoolSlug={schoolSlug}
                academicYearId={report.scope.academicYearId}
                classId={report.scope.classId}
                sectionId={report.scope.sectionId}
                from={report.scope.from}
                to={report.scope.to}
                permissions={{
                  students: canRead("students", "STUDENTS"),
                  attendance: canRead("attendance/reports/low", "ATTENDANCE"),
                  academics: canRead("exams", "LEARNING"),
                  finance: canRead("fees/outstanding", "FEES"),
                }}
              />
            )}
          </>
        }
        finance={
          <>
            <section className="grid gap-6 xl:grid-cols-2">
              <ReportCard
                title="Fee position"
                description="Academic-year assigned ledger compared with all successful payments"
                badge={`${report.fees.payments} payments`}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <MoneyBlock label="Total payable" value={report.fees.payable} />
                  <MoneyBlock label="Total paid" value={report.fees.paid} />
                  <MoneyBlock label="Concessions" value={report.fees.concession} />
                  <MoneyBlock label="Outstanding" value={report.fees.outstanding} alert={report.fees.outstanding > 0} />
                </div>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                    style={{
                      width: `${Math.min(100, report.fees.payable > 0 ? (report.fees.paid / report.fees.payable) * 100 : 0)}%`,
                    }}
                  />
                </div>
                <p className="mt-2 text-right text-xs font-semibold text-muted-foreground">
                  {report.fees.payable > 0 ? ((report.fees.paid / report.fees.payable) * 100).toFixed(1) : "0.0"}% collected against assigned fees
                </p>
              </ReportCard>

              <ReportCard
                title="Income versus expenses"
                description="Selected-period fee collections compared with selected-period posted expenses"
                badge={`${report.finance.expenseCount} expenses`}
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  <MoneyBlock label="Fee income" value={report.finance.income} />
                  <MoneyBlock label="Expenses" value={report.finance.expenses} alert={report.finance.expenses > report.finance.income} />
                  <MoneyBlock label="Net cash flow" value={report.finance.netCashFlow} alert={report.finance.netCashFlow < 0} />
                </div>
              </ReportCard>
            </section>

            <ReportCard
              title="Outstanding fee ageing"
              description="Active-student balances grouped by how long they have been overdue"
              badge={`${report.fees.collectionEfficiency}% collected`}
            >
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MoneyBlock label={`1–30 days · ${report.fees.ageing.days1To30.count}`} value={report.fees.ageing.days1To30.amount} />
                <MoneyBlock label={`31–60 days · ${report.fees.ageing.days31To60.count}`} value={report.fees.ageing.days31To60.amount} />
                <MoneyBlock label={`61–90 days · ${report.fees.ageing.days61To90.count}`} value={report.fees.ageing.days61To90.amount} alert={report.fees.ageing.days61To90.amount > 0} />
                <MoneyBlock label={`Over 90 days · ${report.fees.ageing.over90.count}`} value={report.fees.ageing.over90.amount} alert={report.fees.ageing.over90.amount > 0} />
              </div>
              <div className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${report.fees.overdueAlert.count ? "border-amber-200 bg-amber-50/70 text-amber-900" : "border-emerald-200 bg-emerald-50/70 text-emerald-900"}`}>
                <span className="font-bold">
                  {report.fees.overdueAlert.count
                    ? `${report.fees.overdueAlert.count} installments · ${currency(report.fees.overdueAlert.amount)}`
                    : "No balances"}
                </span>{" "}
                {report.fees.overdueAlert.count ? "have" : "have not"} crossed the configured {report.settings.feeOverdueAlertDays}-day alert threshold.
              </div>
            </ReportCard>

            {canReadBrief && (
              <OperationalIntelligencePanel
                schoolId={membership.schoolId}
                schoolSlug={schoolSlug}
                academicYearId={report.scope.academicYearId}
                classId={report.scope.classId}
                sectionId={report.scope.sectionId}
                from={report.scope.from}
                to={report.scope.to}
                permissions={{
                  finance: canRead("fees/outstanding", "FEES"),
                  admissions: canRead("admissions/reviews", "ADMISSIONS") && canRead("admissions", "ADMISSIONS"),
                  staff: canRead("timetable/teacher", "TIMETABLE") && canRead("teacher-allocations", "ACADEMICS"),
                  daily: canRead("student-follow-ups", "LEARNING"),
                }}
              />
            )}
          </>
        }
        operations={
          <>
            <section className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
              <ReportCard
                accent
                title="Absentees trend"
                description={
                  hasCustomAttendanceRange
                    ? "Daily absent student count for the selected period"
                    : "Daily absent student count for the last 30 days"
                }
                badge={`${attendanceTrendAbsences.toLocaleString("en-IN")} absences`}
              >
                <AbsenteesChart data={attendanceTrend} />
                <div className="mt-5 grid grid-cols-3 gap-3">
                  <MiniMetric label="Latest absentees" value={attendanceTrend.at(-1)?.absent ?? 0} className="text-rose-700" />
                  <MiniMetric label="Daily average" value={attendanceTrendAverage} />
                  <MiniMetric label="Highest absences" value={attendanceTrendHighest} className="text-amber-700" />
                </div>
              </ReportCard>

              <ReportCard
                title="Student distribution"
                description="Current enrollment strength by class"
                badge={`${report.students.total} students`}
              >
                <BarList
                  rows={report.students.classes.map((item) => ({
                    label: item.name,
                    value: item.count,
                  }))}
                  empty="No enrolled students in this scope."
                />
                {report.students.gender.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
                    {report.students.gender.map((item) => (
                      <Badge key={item.label} variant="outline">
                        {item.label.toLowerCase().replace(/^./, (letter) => letter.toUpperCase())}: {item.count}
                      </Badge>
                    ))}
                  </div>
                )}
              </ReportCard>
            </section>

            <ReportCard
              title="Admissions funnel"
              description="Applications submitted during the selected reporting period"
              badge={`${report.admissions.total} applications`}
            >
              <BarList
                rows={[
                  { label: "Submitted", value: report.admissions.submitted },
                  { label: "Under review", value: report.admissions.underReview },
                  { label: "Approved", value: report.admissions.approved },
                  { label: "Waitlisted", value: report.admissions.waitlisted },
                  { label: "Converted", value: report.admissions.converted },
                  { label: "Rejected", value: report.admissions.rejected },
                ]}
                empty="No admission applications in this period."
              />
            </ReportCard>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <OperationCard icon={BookOpenCheck} label="Homework published" value={report.academics.homework} detail="Within the selected period" />
              <OperationCard
                icon={LibraryBig}
                label="Overdue library loans"
                value={report.operations.overdueLoans}
                detail={report.operations.overdueLoans ? "Requires follow-up" : "No overdue loans"}
                alert={report.operations.overdueLoans > 0}
              />
              <OperationCard icon={BusFront} label="Transport assignments" value={report.operations.transportAssignments} detail="Active students in scope" />
              <OperationCard
                icon={UsersRound}
                label="Data quality issues"
                value={report.dataQuality.totalIssues}
                detail={`${report.dataQuality.studentsMissingContacts} student contacts · ${report.dataQuality.enrollmentsMissingRollNumbers} roll numbers · ${report.dataQuality.teachersMissingContacts} staff contacts`}
                alert={report.dataQuality.totalIssues > 0}
              />
            </section>

            <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_35px_rgba(15,23,42,0.045)] print:break-before-page print:shadow-none">
              <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-white via-slate-50/50 to-amber-50/30 px-5 py-4">
                <div>
                  <h2 className="font-bold">Low attendance attention list</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Students below {report.settings.lowAttendanceThreshold}% during the selected reporting period. Showing the 8 lowest records.
                  </p>
                </div>
                <Badge variant={report.attendance.lowCount ? "warning" : "success"}>
                  {report.attendance.lowCount} students
                </Badge>
              </div>
              {report.attendance.low.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.12em] text-slate-400">
                      <tr>
                        <th className="px-5 py-3">Student</th>
                        <th className="px-5 py-3">Admission no.</th>
                        <th className="px-5 py-3">Class</th>
                        <th className="px-5 py-3">Present</th>
                        <th className="px-5 py-3 text-right">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {report.attendance.low.map((student) => (
                        <tr key={student.studentId} className="transition-colors hover:bg-indigo-50/25">
                          <td className="px-5 py-4 font-semibold">{student.fullName}</td>
                          <td className="px-5 py-4 text-muted-foreground">{student.admissionNo}</td>
                          <td className="px-5 py-4 text-muted-foreground">{student.className} - {student.sectionName}</td>
                          <td className="px-5 py-4 text-muted-foreground">{student.present} / {student.total}</td>
                          <td className="px-5 py-4 text-right">
                            <Badge variant="warning">{student.percentage}%</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex min-h-44 flex-col items-center justify-center text-center">
                  <TrendingUp className="size-8 text-emerald-600" />
                  <p className="mt-3 font-bold">No low-attendance students</p>
                  <p className="mt-1 text-sm text-muted-foreground">There is nothing requiring attention in this scope.</p>
                </div>
              )}
            </section>
          </>
        }
        assistant={
          <>
            {canUseAssistant && (
              <SchoolAssistantPanel
                schoolSlug={schoolSlug}
                availableTopics={["overview", ...assistantTopics]}
                aiAvailable={assistantAiAvailable}
              />
            )}
            <AnalyticsSettingsPanel initial={report.settings} />
          </>
        }
      />

      <footer className="mt-8 hidden border-t pt-3 text-xs text-muted-foreground print:flex print:justify-between">
        <span>Generated from SchoolDB Analytics</span>
        <span>{membership.school.name}</span>
      </footer>
    </PageContainer>
  );
}

function HeroMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-28 rounded-xl border border-border/80 bg-muted/30 px-3.5 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-base font-black tracking-tight tabular-nums text-foreground">{value}</p>
    </div>
  );
}

function TargetCard({
  icon: Icon,
  label,
  value,
  target,
  suffix = "",
  formatter,
  higherIsBetter,
  disabled = false,
}: {
  icon: typeof Goal;
  label: string;
  value: number;
  target: number;
  suffix?: string;
  formatter?: (value: number) => string;
  higherIsBetter: boolean;
  disabled?: boolean;
}) {
  const achieved = !disabled && (higherIsBetter ? value >= target : value <= target);
  const progress = disabled || target <= 0
    ? 0
    : Math.min(100, Math.max(0, (value / target) * 100));
  const display = (amount: number) => formatter
    ? formatter(amount)
    : `${Number(amount.toFixed(1)).toLocaleString("en-IN")}${suffix}`;

  return (
    <div className={`rounded-2xl border bg-card p-3.5 ${disabled ? "border-dashed border-border/80" : achieved ? "border-emerald-200/80 dark:border-emerald-500/25" : "border-amber-200/80 dark:border-amber-500/25"}`}>
      <div className="flex items-start justify-between gap-2.5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="mt-1 text-lg font-black tabular-nums text-foreground">{display(value)}</p>
        </div>
        <div className={`flex size-8 items-center justify-center rounded-lg ${disabled ? "bg-muted text-muted-foreground" : achieved ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"}`}>
          <Icon className="size-4" />
        </div>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${achieved ? "bg-emerald-500" : "bg-amber-500"}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] font-medium text-muted-foreground">
        {disabled ? "Set a target above" : `${higherIsBetter ? "Target" : "Budget"}: ${display(target)}`}
      </p>
    </div>
  );
}

const tones = {
  indigo: "bg-indigo-50 text-indigo-600 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25",
  blue: "bg-blue-50 text-blue-600 ring-blue-200/70 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/25",
  amber: "bg-amber-50 text-amber-600 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25",
};

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
  href,
}: {
  icon: typeof UsersRound;
  label: string;
  value: string;
  detail: string;
  tone: keyof typeof tones;
  href: string;
}) {
  return (
    <Link href={href} className="group flex items-center justify-between gap-3.5 rounded-2xl border border-border/80 bg-card px-4 py-3.5 transition-all hover:border-indigo-300/70 hover:shadow-sm dark:hover:border-indigo-400/30 print:shadow-none">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-black tracking-tight tabular-nums text-foreground">
          {value}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{detail}</p>
      </div>
      <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ${tones[tone]}`}>
        <Icon className="size-4.5" />
      </div>
    </Link>
  );
}

function ReportCard({
  title,
  description,
  badge,
  children,
  accent = false,
}: {
  title: string;
  description: string;
  badge: string;
  children: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <section className={`premium-card overflow-hidden rounded-2xl border bg-card p-4 sm:p-5 print:break-inside-avoid print:shadow-none ${accent ? "border-rose-200/70 dark:border-rose-500/25" : "border-border/80"}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold tracking-tight text-foreground">{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
        <Badge variant="outline">{badge}</Badge>
      </div>
      <div>{children}</div>
    </section>
  );
}

function MiniMetric({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string | number;
  className?: string;
}) {
  return (
    <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={`mt-1 text-lg font-black tabular-nums ${className}`}>
        {typeof value === "number" ? value.toLocaleString("en-IN") : value}
      </p>
    </div>
  );
}

function MoneyBlock({
  label,
  value,
  alert = false,
}: {
  label: string;
  value: number;
  alert?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-3.5 transition-colors ${alert ? "border-amber-200/80 bg-amber-50/50 dark:border-amber-500/25 dark:bg-amber-500/10" : "border-border/80 bg-muted/30"}`}
    >
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className={`mt-1.5 text-xl font-black tabular-nums ${alert ? "text-amber-700 dark:text-amber-300" : "text-foreground"}`}>
        {currency(value)}
      </p>
    </div>
  );
}

function OperationCard({
  icon: Icon,
  label,
  value,
  detail,
  alert = false,
}: {
  icon: typeof LibraryBig;
  label: string;
  value: number;
  detail: string;
  alert?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3.5 rounded-2xl border bg-card p-4 print:shadow-none ${alert ? "border-amber-200/80 dark:border-amber-500/25" : "border-border/80"}`}
    >
      <div
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ${alert ? "bg-amber-50 text-amber-600 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25" : "bg-indigo-50 text-indigo-600 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25"}`}
      >
        {alert ? (
          <AlertTriangle className="size-4.5" />
        ) : (
          <Icon className="size-4.5" />
        )}
      </div>
      <div className="min-w-0">
        <p className="text-xl font-black tabular-nums text-foreground">{value.toLocaleString("en-IN")}</p>
        <p className="text-xs font-bold text-foreground">{label}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

function BarList({
  rows,
  maximum,
  empty,
}: {
  rows: Array<{ label: string; value: number; suffix?: string }>;
  maximum?: number;
  empty: string;
}) {
  if (!rows.length)
    return (
      <div className="flex min-h-44 items-center justify-center rounded-xl bg-muted/30 px-4 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  const max = maximum ?? Math.max(...rows.map((row) => row.value), 1);
  return (
    <div className="space-y-3">
      {rows.slice(0, 10).map((row) => (
        <div key={row.label}>
          <div className="mb-1.5 flex justify-between gap-3 text-xs">
            <span className="truncate font-semibold">{row.label}</span>
            <span className="font-bold text-muted-foreground">
              {row.value.toLocaleString("en-IN")}
              {row.suffix}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-cyan-400"
              style={{
                width: `${Math.max(2, Math.min(100, (row.value / max) * 100))}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function AbsenteesChart({
  data,
}: {
  data: Array<{ date: string; absent: number; percentage: number }>;
}) {
  if (!data.length)
    return (
      <div className="flex h-56 items-center justify-center rounded-xl bg-muted/30 text-sm text-muted-foreground">
        No attendance records for this period.
      </div>
    );

  const width = 800;
  const height = 245;
  const paddingX = 28;
  const paddingTop = 18;
  const paddingBottom = 24;
  const usableWidth = width - paddingX * 2;
  const usableHeight = height - paddingTop - paddingBottom;
  const highest = Math.max(1, ...data.map((item) => item.absent));
  const axisMax = Math.max(4, Math.ceil(highest / 4) * 4);
  const ticks = [0, axisMax / 4, axisMax / 2, (axisMax * 3) / 4, axisMax];

  const coordinates = data.map((item, index) => {
    const x =
      paddingX +
      (data.length === 1
        ? usableWidth / 2
        : (index / (data.length - 1)) * usableWidth);
    const y =
      paddingTop +
      usableHeight -
      (item.absent / axisMax) * usableHeight;

    return { ...item, x, y };
  });

  const points = coordinates.map((item) => `${item.x},${item.y}`).join(" ");
  const area = `${paddingX},${height - paddingBottom} ${points} ${width - paddingX},${height - paddingBottom}`;

  return (
    <div>
      <svg
        role="img"
        aria-label="Daily absentee count trend"
        viewBox={`0 0 ${width} ${height}`}
        className="h-60 w-full overflow-visible"
      >
        <defs>
          <linearGradient id="absenteesArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id="absenteesLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#f97316" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => {
          const y =
            paddingTop +
            usableHeight -
            (tick / axisMax) * usableHeight;

          return (
            <g key={tick}>
              <line
                x1={paddingX}
                x2={width - paddingX}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.08"
              />
              <text
                x={paddingX}
                y={y - 5}
                fontSize="10"
                fill="currentColor"
                opacity="0.45"
              >
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        <polygon points={area} fill="url(#absenteesArea)" />
        <polyline
          points={points}
          fill="none"
          stroke="url(#absenteesLine)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coordinates.map((item) => (
          <g key={item.date}>
            <circle
              cx={item.x}
              cy={item.y}
              r="5"
              fill="white"
              stroke="#e11d48"
              strokeWidth="3"
            >
              <title>{`${shortDate(item.date)}: ${item.percentage}% attendance, ${item.absent} absent`}</title>
            </circle>
          </g>
        ))}
      </svg>

      <div className="mt-1 flex justify-between text-[10px] font-semibold text-muted-foreground">
        <span>{shortDate(data[0].date)}</span>
        <span>{shortDate(data[data.length - 1].date)}</span>
      </div>
    </div>
  );
}
