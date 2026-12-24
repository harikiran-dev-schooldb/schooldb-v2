import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  ChartNoAxesCombined,
  ClipboardCheck,
  Clock3,
  FileClock,
  FileText,
  Inbox,
  IndianRupee,
  RefreshCcw,
  Settings2,
  Target,
  TrendingUp,
  UserRoundCheck,
  UsersRound,
} from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import {
  AdmissionAction,
  AdmissionMetric,
} from "@/features/admissions/AdmissionSurface";
import {
  AdmissionPanel,
  AdmissionSelect,
} from "@/features/admissions/AdmissionWorkspaceUI";
import { requireRole } from "@/lib/auth";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { prisma } from "@/lib/prisma";
import { isRouteAllowed } from "@/lib/route-access";
import { admissionReviewWhere } from "@/features/admissions/review-queue";

const actions = [
  {
    title: "Smart Pipeline",
    route: "admissions/pipeline",
    icon: ChartNoAxesCombined,
    description: "Move applications through every stage.",
  },
  {
    title: "Enquiries",
    route: "admissions/intake",
    icon: Inbox,
    description: "Capture interest and parent conversations.",
  },
  {
    title: "Applications",
    route: "admissions",
    icon: FileText,
    description: "Review, approve and enroll applicants.",
  },
  {
    title: "Entrance & Interviews",
    route: "admissions/reviews",
    icon: ClipboardCheck,
    description: "Record entrance and interview decisions.",
  },
  {
    title: "Parent Follow-ups",
    route: "admissions/follow-ups",
    icon: UsersRound,
    description: "Keep every parent contact accountable.",
  },
  {
    title: "Parent Inbox",
    route: "admissions/parent-inbox",
    icon: Inbox,
    description: "Review incoming parent enquiries.",
    adminOnly: true,
  },
  {
    title: "Admission Recovery",
    route: "admissions/recovery",
    icon: RefreshCcw,
    description: "Revisit closed opportunities worth recovering.",
  },
  {
    title: "Admissions Analytics",
    route: "admissions/analytics",
    icon: BarChart3,
    description: "Understand conversion, demand and sources.",
    adminOnly: true,
  },
  {
    title: "Fee Structure",
    route: "admissions/fees",
    icon: IndianRupee,
    description: "Publish clear class-wise admission quotes.",
  },
  {
    title: "Seat Capacity",
    route: "admissions/planning",
    icon: Target,
    description: "Plan targets and monitor availability.",
    adminOnly: true,
  },
  {
    title: "Setup Checklist",
    route: "admissions/setup",
    icon: CalendarCheck2,
    description: "Confirm readiness before opening intake.",
    adminOnly: true,
  },
  {
    title: "Admission Settings",
    route: "admissions/settings",
    icon: Settings2,
    description: "Control years, age rules and numbering.",
    adminOnly: true,
  },
] as const;

type Props = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ year?: string }>;
};

export default async function Page({ params, searchParams }: Props) {
  const { schoolSlug } = await params;
  const query = await searchParams;
  const actor = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"],
    schoolSlug,
  );
  const admin = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role);
  const years = await prisma.academicYear.findMany({
    where: { schoolId: actor.schoolId, admissionsEnabled: true },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true },
  });
  const year = years.find((item) => item.id === query.year) ?? years[0];
  const visibleActions = actions.filter(
    (item) =>
      isRouteAllowed(actor.school, item.route) &&
      isMemberRouteAllowed(actor, item.route) &&
      (!("adminOnly" in item) || !item.adminOnly || admin),
  );

  // Rolling operational windows intentionally use the request time.
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const scope = { schoolId: actor.schoolId, academicYearId: year?.id ?? "" };
  const dashboard = year
    ? await Promise.all([
        prisma.admissionEnquiry.count({
          where: { ...scope, state: { in: ["OPEN", "LINKED"] } },
        }),
        prisma.admissionApplication.count({ where: scope }),
        prisma.admissionApplication.count({
          where: { ...scope, status: "CONVERTED" },
        }),
        prisma.admissionApplication.count({
          where: {
            ...scope,
            status: { in: ["SUBMITTED", "UNDER_REVIEW", "WAITLISTED"] },
          },
        }),
        prisma.admissionContactTask.count({
          where: {
            schoolId: actor.schoolId,
            completedAt: null,
            dueAt: { lte: now },
            OR: [
              { application: { academicYearId: year.id } },
              { enquiry: { academicYearId: year.id } },
            ],
          },
        }),
        prisma.admissionApplication.count({
          where: { ...scope, ...admissionReviewWhere("documents", now) },
        }),
        prisma.admissionApplication.count({
          where: { ...scope, ...admissionReviewWhere("stalled", now) },
        }),
        prisma.admissionEnquiry.count({
          where: { ...scope, createdAt: { gte: weekAgo } },
        }),
        prisma.admissionApplication.findMany({
          where: scope,
          orderBy: { updatedAt: "desc" },
          take: 6,
          select: {
            id: true,
            applicationNo: true,
            studentName: true,
            status: true,
            updatedAt: true,
            applyingClass: { select: { name: true } },
          },
        }),
        prisma.admissionApplication.count({
          where: { ...scope, ...admissionReviewWhere("entrance-today", now) },
        }),
        prisma.admissionApplication.count({
          where: { ...scope, ...admissionReviewWhere("interview-today", now) },
        }),
        prisma.admissionApplication.count({
          where: { ...scope, ...admissionReviewWhere("approved", now) },
        }),
        prisma.admissionApplication.count({
          where: { ...scope, ...admissionReviewWhere("waitlisted", now) },
        }),
      ])
    : null;

  const href = (route: string, extra?: Record<string, string>) => {
    const search = new URLSearchParams({
      ...(year ? { year: year.id } : {}),
      ...extra,
    });
    return `/${schoolSlug}/admissions${route}${search.size ? `?${search}` : ""}`;
  };
  const enquiries = dashboard?.[0] ?? 0;
  const applications = dashboard?.[1] ?? 0;
  const converted = dashboard?.[2] ?? 0;
  const needsReview = dashboard?.[3] ?? 0;
  const overdue = dashboard?.[4] ?? 0;
  const pendingDocuments = dashboard?.[5] ?? 0;
  const stalled = dashboard?.[6] ?? 0;
  const newEnquiries = dashboard?.[7] ?? 0;
  const recentApplications = dashboard?.[8] ?? [];
  const enquiryToApplication =
    enquiries + applications
      ? Math.round((applications / (enquiries + applications)) * 100)
      : 0;
  const applicationToEnrollment = applications
    ? Math.round((converted / applications) * 100)
    : 0;
  const hasAdmissionsActivity = Boolean(
    enquiries ||
    applications ||
    overdue ||
    pendingDocuments ||
    stalled ||
    newEnquiries ||
    dashboard?.[9] ||
    dashboard?.[10] ||
    dashboard?.[11] ||
    dashboard?.[12],
  );

  return (
    <PageContainer>
      <PageHeader
        title="Admissions Dashboard"
        description={`${actor.school.name} · Intake overview`}
        actions={
          year ? (
            <>
              <form className="flex items-center gap-2">
                <AdmissionSelect
                  key={year.id}
                  name="year"
                  label="Academic year"
                  defaultValue={year.id}
                  options={years}
                  className="h-9 min-w-32"
                />
                <Button type="submit" size="sm">
                  Apply
                </Button>
              </form>
              {admin ? (
                <Button asChild size="sm" variant="outline">
                  <Link href={href("/analytics")}>
                    <BarChart3 className="size-4" />
                    View analytics
                  </Link>
                </Button>
              ) : null}
            </>
          ) : null
        }
      />

      {!year ? (
        <div className="premium-card rounded-2xl border-dashed p-8 text-center">
          <p className="font-semibold">No admissions year enabled</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Ask an administrator to enable a year in Admission Settings.
          </p>
        </div>
      ) : null}

      {dashboard ? (
        <>
          <section
            aria-label="Admissions summary"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <AdmissionMetric
              icon={Inbox}
              label="Active enquiries"
              value={enquiries}
              helper="Parents currently in the funnel"
            />
            <AdmissionMetric
              icon={FileText}
              label="Applications"
              value={applications}
              helper={`Recorded for ${year?.name}`}
            />
            <AdmissionMetric
              icon={UserRoundCheck}
              label="Enrolled"
              value={converted}
              helper="Successfully converted students"
              tone="success"
            />
            <AdmissionMetric
              icon={ClipboardCheck}
              label="Needs review"
              value={needsReview}
              helper="Submitted, reviewing or waitlisted"
              tone={needsReview ? "warning" : "success"}
            />
          </section>

          {hasAdmissionsActivity ? (
            <>
              <section
                aria-labelledby="admissions-pulse"
                className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-5 sm:px-6">
                  <div>
                    <p className="section-label">Live operations</p>
                    <h2
                      id="admissions-pulse"
                      className="mt-1 text-lg font-black tracking-tight"
                    >
                      Admissions pulse
                    </h2>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Current action queues · {year?.name}
                  </p>
                </div>
                <div className="grid gap-px bg-border/60 sm:grid-cols-2 xl:grid-cols-4">
                  <PulseCard
                    icon={Clock3}
                    label="Overdue follow-ups"
                    value={overdue}
                    helper="Due now"
                    href={href("/follow-ups", { taskFilter: "overdue" })}
                    tone={overdue ? "warning" : "success"}
                  />
                  <PulseCard
                    icon={FileClock}
                    label="Document review"
                    value={pendingDocuments}
                    helper="Applications awaiting verification"
                    href={href("/reviews", { attention: "documents" })}
                    tone={pendingDocuments ? "warning" : "primary"}
                  />
                  <PulseCard
                    icon={AlertTriangle}
                    label="Stalled applications"
                    value={stalled}
                    helper="No update for 3+ days"
                    href={href("/reviews", { attention: "stalled" })}
                    tone={stalled ? "warning" : "success"}
                  />
                  <PulseCard
                    icon={CalendarCheck2}
                    label="Entrance today"
                    value={dashboard[9]}
                    helper="Scheduled today (IST)"
                    href={href("/reviews", { attention: "entrance-today" })}
                    tone="primary"
                  />
                  <PulseCard
                    icon={UsersRound}
                    label="Interviews today"
                    value={dashboard[10]}
                    helper="Scheduled today (IST)"
                    href={href("/reviews", { attention: "interview-today" })}
                    tone="primary"
                  />
                  <PulseCard
                    icon={UserRoundCheck}
                    label="Approved, not enrolled"
                    value={dashboard[11]}
                    helper="Enrollment pending"
                    href={href("/reviews", { attention: "approved" })}
                    tone={dashboard[11] ? "warning" : "success"}
                  />
                  <PulseCard
                    icon={ClipboardCheck}
                    label="Waitlisted"
                    value={dashboard[12]}
                    helper="Awaiting seat or decision"
                    href={href("/reviews", { attention: "waitlisted" })}
                    tone="primary"
                  />
                  <PulseCard
                    icon={TrendingUp}
                    label="New enquiries"
                    value={newEnquiries}
                    helper="Last 7 days"
                    href={href("/intake")}
                    tone="primary"
                  />
                </div>
              </section>

              <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
                <AdmissionPanel
                  title="Admission funnel"
                  description="Current year progression"
                  action={
                    admin ? (
                      <Button asChild size="sm" variant="outline">
                        <Link href={href("/analytics")}>Full analytics</Link>
                      </Button>
                    ) : undefined
                  }
                >
                  <FunnelStep
                    label="Active enquiries"
                    value={enquiries}
                    detail="Open or linked parent interest"
                  />
                  <FunnelStep
                    label="Applications"
                    value={applications}
                    detail={`${enquiryToApplication}% of the active enquiry + application funnel`}
                    tone="violet"
                  />
                  <FunnelStep
                    label="Enrolled"
                    value={converted}
                    detail={`${applicationToEnrollment}% application conversion`}
                    tone="emerald"
                  />
                </AdmissionPanel>

                <AdmissionPanel
                  title="Recent application movement"
                  description="Latest records updated in this admission year"
                  action={
                    <Button asChild size="sm" variant="outline">
                      <Link href={href("")}>Application register</Link>
                    </Button>
                  }
                >
                  {recentApplications.length ? (
                    <div className="divide-y divide-border/60">
                      {recentApplications.map((item) => (
                        <Link
                          key={item.id}
                          href={href("", { search: item.applicationNo })}
                          className="group flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                            <FileText className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold group-hover:text-primary">
                              {item.studentName}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {item.applicationNo} · {item.applyingClass.name}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                              {item.status.replaceAll("_", " ")}
                            </p>
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              {formatDate(item.updatedAt)}
                            </p>
                          </div>
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Applications will appear here after intake begins.
                    </p>
                  )}
                </AdmissionPanel>
              </section>
            </>
          ) : (
            <section className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 text-center">
              <h2 className="text-base font-semibold">
                No admissions activity for {year?.name} yet
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose an action below to start intake, or select another
                academic year above.
              </p>
            </section>
          )}
        </>
      ) : null}

      <section>
        <div className="mb-4">
          <p className="section-label">Admission operations</p>
          <h2 className="mt-1 text-xl font-black tracking-tight">
            Choose your next action
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {visibleActions.map((item) => (
            <AdmissionAction
              key={item.route}
              href={`/${schoolSlug}/${item.route}${year ? `?year=${encodeURIComponent(year.id)}` : ""}`}
              icon={item.icon}
              title={item.title}
              description={item.description}
            />
          ))}
        </div>
      </section>
    </PageContainer>
  );
}

function PulseCard({
  icon: Icon,
  label,
  value,
  helper,
  href,
  tone,
}: {
  icon: typeof Clock3;
  label: string;
  value: number;
  helper: string;
  href: string;
  tone: "primary" | "warning" | "success";
}) {
  const color =
    tone === "warning"
      ? "bg-amber-500/10 text-amber-600 dark:text-amber-300"
      : tone === "success"
        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
        : "bg-primary/10 text-primary";
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 bg-card p-4 transition hover:bg-muted/30 sm:p-5"
    >
      <div
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}
      >
        <Icon className="size-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 text-2xl font-black tabular-nums">{value}</p>
        <p className="text-[11px] text-muted-foreground">{helper}</p>
      </div>
      <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}

function FunnelStep({
  label,
  value,
  detail,
  tone = "primary",
}: {
  label: string;
  value: number;
  detail: string;
  tone?: "primary" | "violet" | "emerald";
}) {
  const colors = {
    primary: "bg-primary",
    violet: "bg-primary/70",
    emerald: "bg-emerald-600",
  };
  return (
    <div className="rounded-2xl border border-border/60 bg-muted/15 p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <p className="text-3xl font-black tabular-nums">{value}</p>
      </div>
      <div className={`mt-3 h-1.5 rounded-full ${colors[tone]}`} />
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(value);
}
