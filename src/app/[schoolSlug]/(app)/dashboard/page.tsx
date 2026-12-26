"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cake,
  CalendarCheck,
  CheckCircle2,
  CircleAlert,
  Clock3,
  GraduationCap,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
  WalletCards,
  Activity,
} from "lucide-react";

import { UnifiedOperationsPanel } from "@/features/unified-operations/UnifiedOperationsPanel";
import { canReviewStudentConcern } from "@/features/students/confidential-care-policy";
import { ContactAccessWorkspace } from "@/features/contact-access/ContactAccessWorkspace";
import { PersonalDashboardLayout } from "@/components/layout/PersonalDashboardLayout";
import { PersonalWorkspaceShortcuts } from "@/components/layout/PersonalWorkspaceShortcuts";
import {
  InteractiveAreaTrendCard,
  InteractiveBarChartCard,
  InteractiveDonutCard,
  RadialProgressRing,
} from "@/features/dashboard/ExecutiveBentoCharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useSchool } from "@/contexts/school-context";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isMemberSchoolPathAllowed } from "@/lib/navigation-access";
import { isTeacherRouteAllowed } from "@/lib/teacher-access";

/* ==========================================================================
   TYPES
   ========================================================================== */

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

type AcademicYear = {
  id: string;
  name: string;
  active?: boolean;
};

type AttendanceDashboard = {
  summary: {
    totalStudents: number;
    present: number;
    absent: number;
    late: number;
    leave: number;
    attendancePercentage: number;
  };

  topClasses: Array<{
    classId: string;
    className: string;
    totalStudents: number;
    present: number;
    attendancePercentage: number;
  }>;

  recentSessions: Array<{
    id: string;
    attendanceDate: string;
    sessionType: string;
    className: string;
    sectionName: string;
    totalStudents: number;
    present: number;
    absent: number;
    completed: boolean;
  }>;

  alerts: {
    lowAttendanceCount: number;
    threshold: number;
    countingRule: string;
  };
};

type FeeDashboard = {
  summary: {
    totalPayable: number;
    totalPaid: number;
    outstanding: number;
    pendingCount: number;
    partialCount: number;
    paidCount: number;
    waivedCount: number;
    installmentCount: number;
    collectionEfficiency: number;
  };

  collection: {
    today: number;
    todayPaymentCount: number;
    thisMonth: number;
    thisMonthPaymentCount: number;
    previousMonth: number;
    previousMonthPaymentCount: number;
    thisMonthExpenses: number;
    thisMonthExpenseCount: number;
    netCashFlow: number;
  };

  recentPayments: Array<{
    id: string;
    receiptNo: string | null;
    paymentDate: string;
    amount: number | string;
    paymentMode: string;
    studentEnrollment: {
      student: {
        admissionNo: string | null;
        fullName: string;
      };
      class: {
        name: string;
      };
      section: {
        name: string;
      };
    };
  }>;
};

type LowAttendanceRow = {
  studentId: string;
  rollNo: number | string | null;
  admissionNo: string | null;
  fullName: string;
  total: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
  attendancePercentage: number;
};

type OutstandingRow = {
  id: string;
  installmentName: string;
  dueDate: string;
  outstanding: number;
  status: string;

  student: {
    id: string;
    admissionNo: string | null;
    fullName: string;
  };

  class: {
    id: string;
    name: string;
  };

  section: {
    id: string;
    name: string;
  };
};

type HouseSummary = {
  id: string;
  name: string;
  code: string | null;
  color: string | null;
  _count: { students: number };
};
type BirthdaySummary = {
  id: string;
  admissionNo: string;
  fullName: string | null;
  imageUrl: string | null;
  whatsappOptIn: boolean;
  enrollments: Array<{ class: { name: string }; section: { name: string } }>;
};

type DashboardData = {
  academicYear: AcademicYear | null;
  students: number;
  teachers: number;
  classes: number;
  attendance: AttendanceDashboard | null;
  fees: FeeDashboard | null;
  lowAttendance: LowAttendanceRow[];
  lowAttendanceCount: number;
  outstanding: OutstandingRow[];
  outstandingCount: number;
  outstandingAmount: number;
  houses: HouseSummary[];
  birthdays: BirthdaySummary[];
  dataAsOf: string | null;
  analyticsSettings: {
    lowAttendanceThreshold: number;
    attendanceTarget: number;
    academicPassTarget: number;
    monthlyCollectionTarget: number;
    monthlyExpenseBudget: number;
    monthlyAdmissionsTarget: number;
    lateCountsAsPresent: boolean;
    feeOverdueAlertDays: number;
    routeCapacityWarningPercent: number;
  };
  actions: {
    pendingAdmissions: number;
    pendingStudentLeaves: number;
    pendingStaffLeaves: number;
    pendingUpiPayments: number;
    openSupportTickets: number;
    overdueLibraryLoans: number;
    staffAttendanceExceptions: number;
    overCapacityRoutes: number;
  };
};

const EMPTY_DASHBOARD_DATA: DashboardData = {
  academicYear: null,
  students: 0,
  teachers: 0,
  classes: 0,
  attendance: null,
  fees: null,
  lowAttendance: [],
  lowAttendanceCount: 0,
  outstanding: [],
  outstandingCount: 0,
  outstandingAmount: 0,
  houses: [],
  birthdays: [],
  dataAsOf: null,
  analyticsSettings: {
    lowAttendanceThreshold: 75,
    attendanceTarget: 90,
    academicPassTarget: 75,
    monthlyCollectionTarget: 0,
    monthlyExpenseBudget: 0,
    monthlyAdmissionsTarget: 0,
    lateCountsAsPresent: false,
    feeOverdueAlertDays: 30,
    routeCapacityWarningPercent: 100,
  },
  actions: {
    pendingAdmissions: 0,
    pendingStudentLeaves: 0,
    pendingStaffLeaves: 0,
    pendingUpiPayments: 0,
    openSupportTickets: 0,
    overdueLibraryLoans: 0,
    staffAttendanceExceptions: 0,
    overCapacityRoutes: 0,
  },
};

/* ==========================================================================
   API
   ========================================================================== */

async function getJson<T>(url: string): Promise<T> {
  const startedAt = performance.now();

  try {
    const response = await fetch(url, {
      cache: "no-store",
    });

    const result = (await response.json()) as ApiEnvelope<T>;

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load dashboard data.");
    }

    return result.data;
  } finally {
    if (process.env.NODE_ENV === "development") {
      const duration = Math.round(performance.now() - startedAt);
      console.info(`[Dashboard] ${url} — ${duration}ms`);
    }
  }
}

const DASHBOARD_CACHE_TTL_MS = 15_000;
const dashboardCache = new Map<
  string,
  { data: DashboardData; expiresAt: number }
>();
const dashboardRequests = new Map<string, Promise<DashboardData>>();

function readCachedDashboard(cacheKey: string) {
  const cached = dashboardCache.get(cacheKey);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    dashboardCache.delete(cacheKey);
    return null;
  }
  return cached.data;
}

function fetchDashboard(cacheKey: string, force = false) {
  if (!force) {
    const cached = readCachedDashboard(cacheKey);
    if (cached) return Promise.resolve(cached);
  }

  const pending = dashboardRequests.get(cacheKey);
  if (pending) return pending;

  const request = getJson<DashboardData>(
    force ? "/api/v1/dashboard?refresh=1" : "/api/v1/dashboard",
  )
    .then((data) => {
      dashboardCache.set(cacheKey, {
        data,
        expiresAt: Date.now() + DASHBOARD_CACHE_TTL_MS,
      });
      return data;
    })
    .finally(() => dashboardRequests.delete(cacheKey));

  dashboardRequests.set(cacheKey, request);
  return request;
}

/* ==========================================================================
   FORMATTERS
   ========================================================================== */

function formatCurrency(value: number | string | undefined) {
  return `₹${Number(value ?? 0).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

/* ==========================================================================
   DASHBOARD
   ========================================================================== */

export default function DashboardPage() {
  const { school, role, membership, teacherAccess } = useSchool();
  const dashboardCacheKey = `${school.slug}:${membership.id}:${new Date(
    membership.updatedAt,
  ).getTime()}`;
  const initialDashboard = readCachedDashboard(dashboardCacheKey);
  const canReadAttendance = hasModuleAccess(membership, "ATTENDANCE");
  const canReadFees = hasModuleAccess(membership, "FEES");
  const canReadStaff = hasModuleAccess(membership, "STAFF");
  const isAdministrator = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(role);

  const [data, setData] = useState<DashboardData>(
    initialDashboard ?? EMPTY_DASHBOARD_DATA,
  );

  const [loading, setLoading] = useState(!initialDashboard);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* ------------------------------------------------------------------------
     INITIAL LOAD
     ------------------------------------------------------------------------ */

  useEffect(() => {
    let active = true;

    const loadInitialDashboard = async () => {
      try {
        setError(null);

        const dashboardData = await fetchDashboard(dashboardCacheKey);

        if (!active) return;

        setData(dashboardData);
        setLoading(false);

      } catch (loadError) {
        if (!active) return;

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load dashboard data.",
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadInitialDashboard();

    return () => {
      active = false;
    };
  }, [dashboardCacheKey]);

  /* ------------------------------------------------------------------------
     REFRESH
     ------------------------------------------------------------------------ */

  const loadDashboard = useCallback(async () => {
    setRefreshing(true);
    setError(null);

    try {
      const dashboardData = await fetchDashboard(dashboardCacheKey, true);
      setData(dashboardData);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to refresh dashboard data.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [dashboardCacheKey]);

  const attendance = data.attendance;
  const fees = data.fees;

  /* ==========================================================================
     ACTION CENTER
     ========================================================================== */

  const actionItems = useMemo(() => {
    const items: Array<{
      title: string;
      description: string;
      href: string;
      tone: "warning" | "danger" | "info" | "success";
    }> = [];

    const academicYearId = data.academicYear?.id;

    /* LOW ATTENDANCE */

    if (data.lowAttendanceCount > 0 && academicYearId) {
      items.push({
        title: `${data.lowAttendanceCount} students below ${attendance?.alerts.threshold ?? 75}% attendance`,
        description: "Review the complete intervention list and follow up with families.",

        href:
          `/${school.slug}` +
          `/attendance/reports/low` +
          `?academicYearId=${encodeURIComponent(academicYearId)}` +
          `&threshold=${encodeURIComponent(attendance?.alerts.threshold ?? 75)}`,

        tone: "warning",
      });
    }

    /* OUTSTANDING FEES */

    if (data.outstandingCount > 0 && academicYearId) {
      items.push({
        title: `${data.outstandingCount.toLocaleString("en-IN")} fee installments need attention`,

        description: `${formatCurrency(
          data.outstandingAmount,
        )} is currently outstanding.`,

        href:
          `/${school.slug}` +
          `/fees/outstanding` +
          `?academicYearId=${encodeURIComponent(academicYearId)}`,

        tone: "danger",
      });
    }

    /* INCOMPLETE ATTENDANCE */

    const incompleteAttendanceSessions =
      attendance?.recentSessions.filter((session) => !session.completed) ?? [];

    if (incompleteAttendanceSessions.length > 0) {
      const first = incompleteAttendanceSessions[0];

      items.push({
        title: `${incompleteAttendanceSessions.length} attendance sessions need marking`,

        description: `${first.className} - ${first.sectionName} has an incomplete attendance session.`,

        href: `/${school.slug}/attendance`,

        tone: "info",
      });
    }

    /* PARTIAL PAYMENTS */

    if ((fees?.summary.partialCount ?? 0) > 0) {
      items.push({
        title: `${fees?.summary.partialCount ?? 0} installments are partially paid`,

        description:
          "Review partial payments and follow up on remaining balances.",

        href: `/${school.slug}/fees/outstanding`,

        tone: "warning",
      });
    }

    const operationalActions = [
      { count: data.actions.pendingAdmissions, title: "admission applications awaiting review", description: "Review submitted and under-review applications.", href: `/${school.slug}/admissions`, tone: "info" as const },
      { count: data.actions.pendingStudentLeaves, title: "student leave requests awaiting decision", description: "Approve or reject pending student requests.", href: `/${school.slug}/leave-requests`, tone: "warning" as const },
      { count: data.actions.pendingStaffLeaves, title: "staff leave requests awaiting decision", description: "Complete pending staff leave decisions.", href: `/${school.slug}/staff-operations`, tone: "warning" as const },
      { count: data.actions.pendingUpiPayments, title: "UPI payments awaiting verification", description: "Verify submitted payment references before posting receipts.", href: `/${school.slug}/fees/upi-verification`, tone: "danger" as const },
      { count: data.actions.openSupportTickets, title: "support tickets still open", description: "Review unresolved parent and school support requests.", href: `/${school.slug}/queries`, tone: "warning" as const },
      { count: data.actions.overdueLibraryLoans, title: "overdue library loans", description: "Follow up on books that have not been returned.", href: `/${school.slug}/library`, tone: "warning" as const },
      { count: data.actions.staffAttendanceExceptions, title: "staff attendance exceptions today", description: "Review absent, late, leave, and other exceptions.", href: `/${school.slug}/staff-operations`, tone: "info" as const },
      { count: data.actions.overCapacityRoutes, title: "transport routes at the capacity warning level", description: "Review assignments before the route becomes overloaded.", href: `/${school.slug}/transport`, tone: "danger" as const },
    ];
    for (const item of operationalActions) {
      if (item.count > 0) {
        items.push({
          title: `${item.count} ${item.title}`,
          description: item.description,
          href: item.href,
          tone: item.tone,
        });
      }
    }

    const permitted = items.filter(item => {
      const path = item.href.split("?")[0];
      return isMemberSchoolPathAllowed(school, membership, path, school.slug) && (role !== "TEACHER" || isTeacherRouteAllowed(teacherAccess, path.slice(school.slug.length + 2)));
    });

    /* EVERYTHING OK */

    if (permitted.length === 0 && !loading && !error) {
      permitted.push({
        title: "No accessible pending actions",

        description: "No pending items were returned for your accessible workflows.",

        href: `/${school.slug}/dashboard`,

        tone: "success",
      });
    }

    const priority = { danger: 0, warning: 1, info: 2, success: 3 };
    return permitted.sort((a, b) => priority[a.tone] - priority[b.tone]);
  }, [
    attendance,
    data.academicYear?.id,
    data.lowAttendanceCount,
    data.actions,
    data.outstandingAmount,
    data.outstandingCount,
    fees,
    school, membership, role, teacherAccess, loading, error,
  ]);

  /* ==========================================================================
     QUICK ACTIONS
     ========================================================================== */

  const quickActions = [
    {
      label: "Daily decision brief",
      href: `/${school.slug}/management-analytics`,
      icon: Activity,
      visible: isAdministrator && hasModuleAccess(membership, "REPORTS"),
    },
    {
      label: "Students",
      href: `/${school.slug}/students`,
      icon: GraduationCap,
      visible: ["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"].includes(role),
    },
    {
      label: "Mark Attendance",
      href: `/${school.slug}/attendance`,
      icon: CalendarCheck,
      visible: canReadAttendance,
    },
    {
      label: "Fee Dashboard",
      href: `/${school.slug}/fees/dashboard`,
      icon: WalletCards,
      visible: canReadFees,
    },
    {
      label: "Reports",
      href: `/${school.slug}/reports`,
      icon: Clock3,
      visible: isAdministrator,
    },
  ].filter((action) => action.visible && isMemberSchoolPathAllowed(school, membership, action.href, school.slug) && (role !== "TEACHER" || isTeacherRouteAllowed(teacherAccess, action.href.slice(school.slug.length + 2))));

  /* ==========================================================================
     RENDER
     ========================================================================== */

  const incompleteSessions =
    attendance?.recentSessions.filter((session) => !session.completed).length ??
    0;
  const totalOutstanding = data.outstandingAmount;

  const canOpenConfidentialCare =
    canReviewStudentConcern(membership) &&
    isMemberSchoolPathAllowed(school, membership, `/${school.slug}/students`, school.slug);
  const hasTodayAttendance = Boolean(
    attendance && (
      attendance.summary.present + attendance.summary.absent +
      attendance.summary.late + attendance.summary.leave
    ) > 0
  );

  return (
    <div className="space-y-4 pb-8 sm:space-y-5 sm:pb-10">
      <header className="workspace-page-header relative overflow-hidden rounded-2xl px-4 py-4 sm:px-5 sm:py-4">
        <div className="relative flex flex-wrap items-center justify-between gap-3.5 pl-1.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-[-0.025em] text-foreground sm:text-2xl">
                School Command Center
              </h1>
              {data.academicYear?.name ? (
                <span className="rounded-full border border-primary/25 bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                  {data.academicYear.name}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
              {school.name ?? "School"}
              {data.dataAsOf ? ` · Updated ${formatDateTime(data.dataAsOf)}` : loading ? " · Loading overview…" : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canReadAttendance && (
              <Link
                href={`/${school.slug}/attendance`}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary/35 hover:bg-secondary/50 sm:h-9 sm:px-3"
              >
                <CalendarCheck className="size-3.5 text-primary" aria-hidden="true" />
                Attendance
              </Link>
            )}
            {canReadFees && (
              <Link
                href={`/${school.slug}/fees/dashboard`}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground shadow-xs transition-colors hover:opacity-90 sm:h-9 sm:px-3"
              >
                <IndianRupee className="size-3.5" aria-hidden="true" />
                Fees
              </Link>
            )}
            {canOpenConfidentialCare && (
              <Link
                prefetch={false}
                href={`/${school.slug}/students/care`}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary/35 hover:bg-secondary/50 sm:h-9 sm:px-3 print:hidden"
              >
                <ShieldAlert className="size-3.5 text-primary" aria-hidden="true" />
                Care
              </Link>
            )}
            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading || refreshing}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary/35 hover:bg-secondary/50 disabled:opacity-50 sm:h-9 sm:px-3"
            >
              <RefreshCw
                className={refreshing ? "size-3.5 animate-spin" : "size-3.5"}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <PersonalWorkspaceShortcuts />
      {!loading && !error && data.students === 0 && isAdministrator ? (
        <section
          aria-label="Workspace setup guide"
          className="premium-card overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] via-card to-card p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                Workspace setup
              </p>
              <h2 className="mt-0.5 text-base font-bold tracking-tight text-foreground">
                Finish setting up {school.name ?? "your school"}
              </h2>
            </div>
            <span className="rounded-full border border-primary/20 bg-primary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary">
              {data.classes > 0 ? "1 of 4 complete" : "Get started"}
            </span>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href={`/${school.slug}/classes`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3 transition-all hover:border-primary/35 hover:shadow-xs"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                  {data.classes > 0 ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">1</span>
                  )}
                  Academic structure
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {data.classes > 0 ? `${data.classes} classes configured` : "Add syllabi, branches & classes"}
                </p>
              </div>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
            <Link
              href={`/${school.slug}/students`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3 transition-all hover:border-primary/35 hover:shadow-xs"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">2</span>
                  Enroll students
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  Add or import student roster
                </p>
              </div>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
            {canReadFees ? (
              <Link
                href={`/${school.slug}/fees/structures`}
                className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3 transition-all hover:border-primary/35 hover:shadow-xs"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">3</span>
                    Configure fees
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    Create fee heads & installments
                  </p>
                </div>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ) : null}
            {canReadAttendance ? (
              <Link
                href={`/${school.slug}/attendance`}
                className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3 transition-all hover:border-primary/35 hover:shadow-xs"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">4</span>
                    Mark attendance
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    Open daily class register
                  </p>
                </div>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}
      <ContactAccessWorkspace key={`contact-access:${dashboardCacheKey}`} />
      {error && (
        <Card className="rounded-2xl border-red-200 bg-red-50/70 shadow-none dark:border-red-500/25 dark:bg-red-500/10">
          <CardContent className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-xl bg-red-100 dark:bg-red-500/15">
                <CircleAlert className="size-4 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="font-semibold text-foreground">
                  Dashboard data could not be loaded
                </p>
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void loadDashboard()}
              disabled={refreshing}
              className="bg-card"
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      )}

      <PersonalDashboardLayout key={`dashboard-layout:${dashboardCacheKey}`} storageKey={`schooldb:dashboard-layout:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`} widgets={[
{id:"overview",title:"School overview",wide:true,content:(() => {
        const recentMarkedSessions = attendance?.recentSessions
          ? [...attendance.recentSessions]
              .filter((session) => session.totalStudents > 0)
              .reverse()
          : [];
        const attendancePoints = recentMarkedSessions.slice(-10).map((session) => {
          const pct = Math.round((session.present / session.totalStudents) * 100);
          return {
            label: formatDate(session.attendanceDate),
            axisLabel: `${formatDate(session.attendanceDate)} · ${session.className}-${session.sectionName} · ${session.sessionType}`,
            sublabel: `${session.className}-${session.sectionName}`,
            value: pct,
            displayValue: `${pct}%`,
          };
        });
        const lastMarkedPct = attendancePoints.length
          ? attendancePoints[attendancePoints.length - 1].value
          : null;
        const displayedAttendancePct = hasTodayAttendance
          ? (attendance?.summary.attendancePercentage ?? 0)
          : lastMarkedPct;

        const paymentPoints = fees?.recentPayments
          ? [...fees.recentPayments]
              .reverse()
              .slice(-10)
              .map((payment) => ({
                label: formatDate(payment.paymentDate),
                axisLabel: `${formatDate(payment.paymentDate)} · ${payment.studentEnrollment.student.fullName}`,
                sublabel: payment.studentEnrollment.student.fullName,
                value: Number(payment.amount) || 0,
                displayValue: formatCurrency(payment.amount),
              }))
          : [];

        const collectionDeltaPct = fees && fees.collection.previousMonth > 0
          ? Math.round(((fees.collection.thisMonth - fees.collection.previousMonth) / fees.collection.previousMonth) * 100)
          : null;

        const donutSlices = fees
          ? [
              { id: "paid", label: "Paid", value: fees.summary.paidCount, color: "#059669" },
              { id: "partial", label: "Partial", value: fees.summary.partialCount, color: "#D97706" },
              { id: "pending", label: "Pending", value: fees.summary.pendingCount, color: "#C81E2B" },
              { id: "waived", label: "Waived", value: fees.summary.waivedCount, color: "#64748B" },
            ]
          : [];

        const revenueBars = fees
          ? [
              {
                id: "prev",
                label: "Last month",
                value: fees.collection.previousMonth,
                displayValue: formatCurrency(fees.collection.previousMonth),
                color: "#64748B",
                note: `${fees.collection.previousMonthPaymentCount.toLocaleString("en-IN")} payments`,
              },
              {
                id: "curr",
                label: "This month",
                value: fees.collection.thisMonth,
                displayValue: formatCurrency(fees.collection.thisMonth),
                color: "#4338CA",
                note: `${fees.collection.thisMonthPaymentCount.toLocaleString("en-IN")} payments`,
              },
              {
                id: "exp",
                label: "Expenses",
                value: fees.collection.thisMonthExpenses,
                displayValue: formatCurrency(fees.collection.thisMonthExpenses),
                color: "#D97706",
                note: `${fees.collection.thisMonthExpenseCount.toLocaleString("en-IN")} entries`,
              },
              ...(data.analyticsSettings.monthlyCollectionTarget > 0
                ? [{
                    id: "target",
                    label: "Target",
                    value: data.analyticsSettings.monthlyCollectionTarget,
                    displayValue: formatCurrency(data.analyticsSettings.monthlyCollectionTarget),
                    color: "#059669",
                    note: `${Math.round((fees.collection.thisMonth / data.analyticsSettings.monthlyCollectionTarget) * 100)}% reached`,
                  }]
                : [{
                    id: "today",
                    label: "Today",
                    value: fees.collection.today,
                    displayValue: formatCurrency(fees.collection.today),
                    color: "#059669",
                    note: `${fees.collection.todayPaymentCount.toLocaleString("en-IN")} payments`,
                  }]),
            ]
          : [];

        const houseTotal = data.houses.reduce((sum, h) => sum + h._count.students, 0);

        return (
          <section aria-label="Executive bento overview" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {canReadFees ? (
                <InteractiveDonutCard
                  className="lg:col-span-4"
                  eyebrow="Fee Health"
                  title="Installment status"
                  centerValue={fees ? `${Math.round(fees.summary.collectionEfficiency)}%` : "—"}
                  centerLabel="of payable value collected"
                  slices={donutSlices}
                  href={`/${school.slug}/fees/outstanding${data.academicYear?.id ? `?academicYearId=${encodeURIComponent(data.academicYear.id)}` : ""}`}
                  ctaLabel="Collect"
                  emptyActionLabel="Set up fee structures"
                  emptyActionHref={`/${school.slug}/fees/structures`}
                />
              ) : null}

              {canReadFees ? (
                <InteractiveBarChartCard
                  className="lg:col-span-5"
                  eyebrow="Cash Flow Pulse"
                  title="Monthly comparison"
                  deltaText={
                    collectionDeltaPct !== null
                      ? collectionDeltaPct >= 0
                        ? `${collectionDeltaPct}% vs last mo`
                        : `${Math.abs(collectionDeltaPct)}% lower`
                      : undefined
                  }
                  deltaDirection={
                    collectionDeltaPct === null ? "flat" : collectionDeltaPct >= 0 ? "up" : "down"
                  }
                  bars={revenueBars}
                  href={`/${school.slug}/fees/dashboard`}
                  ctaLabel="Ledger"
                />
              ) : null}

              <section className={`premium-card flex min-w-0 flex-col justify-between divide-y divide-border overflow-hidden border-t-[3px] border-t-primary ${canReadFees ? "lg:col-span-3" : "lg:col-span-12"}`}>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                      Enrollment
                    </p>
                    <Link
                      href={`/${school.slug}/students`}
                      className="text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
                    >
                      Directory →
                    </Link>
                  </div>
                  <p className="mt-1.5 text-3xl font-black tracking-[-0.03em] tabular-nums text-foreground">
                    {loading ? "—" : data.students.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {canReadStaff ? `${data.teachers.toLocaleString("en-IN")} teachers · ${data.classes} classes` : `${data.classes} active classes`}
                  </p>
                  {houseTotal > 0 ? (
                    <div className="mt-3 space-y-1.5">
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                        {data.houses.slice(0, 4).map((house, index) => (
                          <div
                            key={house.id}
                            title={`${house.name}: ${house._count.students}`}
                            style={{
                              width: `${(house._count.students / houseTotal) * 100}%`,
                              backgroundColor: resolveHouseAccent(house.name, house.color, index),
                            }}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-2.5 gap-y-1">
                        {data.houses.slice(0, 4).map((house, index) => (
                          <span key={house.id} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <span
                              className="size-1.5 rounded-full"
                              style={{ backgroundColor: resolveHouseAccent(house.name, house.color, index) }}
                            />
                            {house._count.students}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {canReadAttendance ? (
                  <div className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
                        {hasTodayAttendance ? "Today" : "Last Session"}
                      </p>
                      <p className="mt-1 text-base font-bold text-foreground">
                        {hasTodayAttendance ? "Attendance live" : "Today pending"}
                      </p>
                      <Link
                        href={`/${school.slug}/attendance`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        {hasTodayAttendance ? "Open register" : "Mark now"}
                        <ArrowRight className="size-3" aria-hidden="true" />
                      </Link>
                    </div>
                    <RadialProgressRing
                      value={displayedAttendancePct ?? 0}
                      target={data.analyticsSettings.attendanceTarget}
                      color={
                        displayedAttendancePct !== null && displayedAttendancePct < data.analyticsSettings.attendanceTarget
                          ? "#D97706"
                          : "#059669"
                      }
                      size={68}
                    />
                  </div>
                ) : null}
              </section>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <InteractiveAreaTrendCard
                className="lg:col-span-7"
                eyebrow="Live Trends"
                title="Performance & receipts over time"
                tabs={[
                  ...(canReadAttendance
                    ? [{
                        id: "attendance",
                        label: "Attendance",
                        color: "#2345C8",
                        points: attendancePoints,
                        emptyText: "Mark at least 2 class sessions to unlock the attendance trend chart.",
                        emptyActionLabel: "Open attendance register",
                        emptyActionHref: `/${school.slug}/attendance`,
                      }]
                    : []),
                  ...(canReadFees
                    ? [{
                        id: "payments",
                        label: "Fee Receipts",
                        color: "#059669",
                        points: paymentPoints,
                        emptyText: "Record at least 2 fee payments to unlock the receipts trend chart.",
                        emptyActionLabel: "Collect fee payment",
                        emptyActionHref: `/${school.slug}/fees/collection`,
                      }]
                    : []),
                ]}
              />

              <Card className="premium-card flex flex-col overflow-hidden rounded-2xl bg-card lg:col-span-5">
                <CardHeader className="border-b border-border/70 bg-card px-5 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold tracking-[0.14em] text-amber-600 uppercase dark:text-amber-400">
                        Needs Attention
                      </p>
                      <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
                        Action inbox
                      </CardTitle>
                    </div>
                  <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-200">
                      {loading || error ? "—" : actionItems.filter(item => item.tone !== "success").length} items
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 divide-y divide-border/60 overflow-y-auto p-2 max-h-[290px]">
                  {loading ? (
                    <p className="px-3 py-3 text-sm text-muted-foreground" role="status">Loading actions…</p>
                  ) : error ? (
                    <p className="px-3 py-3 text-sm text-muted-foreground">Actions unavailable. Refresh to retry.</p>
                  ) : actionItems.map((item) => (
                    <Link
                      key={item.title}
                      href={item.href}
                      className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-muted/60"
                    >
                      <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                        item.tone === "danger" ? "bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/25" :
                        item.tone === "warning" ? "bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25" :
                        item.tone === "success" ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25" :
                        "bg-primary/10 text-primary ring-1 ring-primary/15"
                      }`}>
                        {item.tone === "success" ? <CheckCircle2 className="size-3.5" /> : <CircleAlert className="size-3.5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-foreground">{item.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-muted-foreground">{item.description}</p>
                      </div>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                    </Link>
                  ))}
                </CardContent>
              </Card>
            </div>
          </section>
        );
      })()},
...(canReadAttendance?[{id:"attendance",title:"Attendance",wide:true,content:(<Card className="premium-card overflow-hidden rounded-2xl bg-card">
            <CardHeader className="border-b border-border/70 bg-card px-5 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">Attendance Today</p>
                  <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">Daily attendance position</CardTitle>
                </div>
                <Button asChild variant="ghost" size="sm" className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08] hover:text-primary">
                  <Link href={`/${school.slug}/attendance`}>Open <ArrowRight className="size-3.5" /></Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3.5 p-4 sm:p-5">
              {hasTodayAttendance ? (
                <div className="grid gap-3 sm:grid-cols-[152px_1fr] sm:items-stretch">
                  <div className="flex flex-col justify-between rounded-xl border border-border/80 bg-muted/35 px-3.5 py-3">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
                          {attendance?.summary.attendancePercentage ?? 0}%
                        </p>
                        <span className="rounded-md bg-card px-1.5 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-border/70">
                          {data.analyticsSettings.attendanceTarget}% goal
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                        {attendance?.alerts.countingRule ?? "Present and late records count as attended"}
                      </p>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border/80">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, attendance?.summary.attendancePercentage ?? 0)}%` }} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <AttendanceCount label="Present" value={attendance?.summary.present ?? 0} tone="emerald" />
                    <AttendanceCount label="Absent" value={attendance?.summary.absent ?? 0} tone="rose" />
                    <AttendanceCount label="Late" value={attendance?.summary.late ?? 0} tone="amber" />
                    <AttendanceCount label="Leave" value={attendance?.summary.leave ?? 0} tone="sky" />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/25 p-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08] text-primary ring-1 ring-primary/15">
                      <CalendarCheck className="size-4.5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Today&apos;s attendance hasn&apos;t been marked yet
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {incompleteSessions > 0
                          ? `${incompleteSessions.toLocaleString("en-IN")} incomplete session${incompleteSessions === 1 ? "" : "s"} · Goal ${data.analyticsSettings.attendanceTarget}%`
                          : `Goal ${data.analyticsSettings.attendanceTarget}% · Open register to start marking`}
                      </p>
                    </div>
                  </div>
                  <Button asChild size="sm" className="shrink-0">
                    <Link href={`/${school.slug}/attendance`}>
                      Mark now <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              )}

              {attendance?.topClasses?.length ? (
                <div className={hasTodayAttendance ? "border-t border-border/70 pt-3.5" : "pt-1"}>
                  <div className="mb-2.5 flex items-center justify-between">
                    <p className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">Top 3 classes</p>
                    <p className="text-[11px] text-muted-foreground">Highest attendance rate</p>
                  </div>
                  <div className="grid gap-2.5 md:grid-cols-3">
                    {attendance.topClasses.map((item, index) => (
                      <div key={item.classId} className="rounded-xl border border-border/70 bg-muted/25 p-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[11px] font-bold text-primary ring-1 ring-inset ring-primary/15">
                            {index + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-foreground">{item.className}</p>
                            <p className="text-[11px] tabular-nums text-muted-foreground">{item.present}/{item.totalStudents} present</p>
                          </div>
                          <span className="shrink-0 text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {item.attendancePercentage}%
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/80">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, item.attendancePercentage))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>)}]:[]),
...(role !== "TEACHER" ? [{id:"priority-ops",title:"Priority operations review",wide:true,content:<UnifiedOperationsPanel key={dashboardCacheKey} schoolSlug={school.slug} />}] : []),
{id:"operations",title:"Quick operations",wide:true,content:(<section className="premium-card overflow-hidden rounded-2xl bg-card">
        <div className="flex flex-col gap-3 border-b border-border/70 bg-card px-4 py-3.5 sm:px-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-[0.16em] text-primary uppercase">Today&apos;s Operations</p>
            <h3 className="mt-0.5 text-base font-bold text-foreground">Move directly into the work</h3>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Button key={action.label} asChild variant="outline" size="sm" className="h-8 w-full justify-start rounded-xl border-border/80 bg-card text-xs font-medium shadow-[0_1px_2px_rgb(15_23_42/0.03)] transition-colors hover:border-primary/35 hover:bg-primary/[0.05] hover:text-primary sm:w-auto">
                  <Link href={action.href}><Icon className="size-3.5 text-primary" />{action.label}</Link>
                </Button>
              );
            })}
          </div>
        </div>
        <div className={`grid divide-y divide-border/70 border-t border-border/70 sm:grid-cols-2 sm:divide-x sm:divide-y-0 ${canReadFees ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <OperationMetric label="Attendance sessions" value={attendance ? attendance.recentSessions.length.toString() : "—"} hint={`${incompleteSessions} need marking`} tone="indigo" />
          <OperationMetric label="Low attendance" value={data.lowAttendanceCount.toLocaleString("en-IN")} hint={`Below ${attendance?.alerts.threshold ?? 75}%`} tone="amber" />
          {canReadFees && <OperationMetric label="Outstanding items" value={data.outstandingCount.toLocaleString("en-IN")} hint={formatCurrency(totalOutstanding)} tone="rose" />}
          <OperationMetric label="Classes" value={data.classes.toLocaleString("en-IN")} hint="Active structure" tone="emerald" />
        </div>
      </section>)},
...(canReadFees?[{id:"collections",title:"Fee collections",wide:false,content:(<Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
            <CardHeader className="border-b border-border/80 bg-card px-4 py-3.5 sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.16em] text-primary uppercase">
                    Fee position
                  </p>
                  <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
                    Collections
                  </CardTitle>
                </div>
                {fees && (
                  <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {Math.round(fees.summary.collectionEfficiency)}% of payable value collected
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3 p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <Metric
                  label="Today"
                  value={fees ? formatCurrency(fees.collection.today) : "—"}
                  hint={fees ? `${fees.collection.todayPaymentCount} payments` : "—"}
                  tone="emerald"
                />
                <Metric
                  label="This month"
                  value={fees ? formatCurrency(fees.collection.thisMonth) : "—"}
                  hint={
                    fees
                      ? data.analyticsSettings.monthlyCollectionTarget > 0
                        ? `${Math.round((fees.collection.thisMonth / data.analyticsSettings.monthlyCollectionTarget) * 100)}% of target`
                        : `${fees.collection.thisMonthPaymentCount} payments`
                      : "—"
                  }
                  tone="indigo"
                />
                <Metric
                  label="Outstanding"
                  value={fees ? formatCurrency(fees.summary.outstanding) : "—"}
                  hint={fees ? `${fees.summary.pendingCount.toLocaleString("en-IN")} pending` : "—"}
                  tone="rose"
                />
              </div>
              {fees && (
                <div className="rounded-xl border border-border/70 bg-muted/25 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-foreground">Academic year collection progress</span>
                    <span className="font-bold tabular-nums text-foreground">
                      {formatCurrency(fees.summary.totalPaid)} / {formatCurrency(fees.summary.totalPayable)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-border/80">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, fees.summary.collectionEfficiency))}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      Monthly expenses: <strong className="tabular-nums text-foreground">{formatCurrency(fees.collection.thisMonthExpenses)}</strong>
                    </span>
                    <span>
                      Net cash flow:{" "}
                      <strong className={`tabular-nums ${fees.collection.netCashFlow >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}>
                        {formatCurrency(fees.collection.netCashFlow)}
                      </strong>
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>)},{id:"receipts",title:"Recent fee receipts",wide:false,content:(<Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
            <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/80 bg-card px-4 py-3.5 sm:px-5">
              <div>
                <p className="text-[11px] font-bold tracking-[0.16em] text-emerald-700 uppercase dark:text-emerald-400">
                  Recent activity
                </p>
                <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
                  Latest fee receipts
                </CardTitle>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-8 rounded-lg px-2.5 text-xs text-emerald-700 hover:bg-emerald-100/70 hover:text-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-500/15">
                <Link href={`/${school.slug}/fees/dashboard`}>
                  Fee dashboard <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-2 sm:p-3">
              {fees?.recentPayments?.length ? (
                <div className="divide-y divide-border/60">
                  {fees.recentPayments.slice(0, 5).map((payment) => {
                    const name = payment.studentEnrollment.student.fullName;
                    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "S";
                    return (
                      <div
                        key={payment.id}
                        className="flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-muted/50"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-300">
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {name}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {payment.studentEnrollment.class.name} -{" "}
                            {payment.studentEnrollment.section.name} ·{" "}
                            {formatDate(payment.paymentDate)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(payment.amount)}
                          </p>
                          {payment.paymentMode && (
                            <span className="mt-0.5 inline-flex rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              {payment.paymentMode}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-2">
                  <EmptyState text="No recent fee payments are available." />
                </div>
              )}
            </CardContent>
          </Card>)}]:[]),
...(isAdministrator?[{id:"birthdays",title:"Birthdays",wide:false,content:(data.birthdays.length>0?<Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
                <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/80 bg-card px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                      <Cake className="size-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">
                        Today
                      </p>
                      <CardTitle className="mt-0.5 text-base font-bold">Birthdays</CardTitle>
                    </div>
                  </div>
                  <Button asChild variant="ghost" size="sm" className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08]">
                    <Link href={`/${school.slug}/birthdays`}>
                      View all <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="divide-y divide-border/60 p-2 sm:p-3">
                  {data.birthdays.slice(0, 4).map((student) => {
                    const enrollment = student.enrollments?.[0];
                    return (
                      <Link
                        key={student.id}
                        href={`/${school.slug}/students/${student.id}`}
                        className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-secondary/40"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-sm font-bold text-primary">
                          {student.fullName?.charAt(0) || "S"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {student.fullName || "Unnamed Student"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {student.admissionNo}
                            {enrollment ? ` · ${enrollment.class.name} - ${enrollment.section.name}` : ""}
                          </p>
                        </div>
                        <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    );
                  })}
                </CardContent>
              </Card>:<div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">No birthdays today.</div>)},{id:"houses",title:"House strength",wide:false,content:(data.houses.length>0?(() => {
                const totalHouseStudents = data.houses.reduce((sum, h) => sum + h._count.students, 0);
                return (
                  <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
                    <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/80 bg-card px-5 py-3.5">
                      <div>
                        <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">
                          Student houses
                        </p>
                        <CardTitle className="mt-0.5 text-base font-bold">House strength</CardTitle>
                      </div>
                      <Button asChild variant="ghost" size="sm" className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08]">
                        <Link href={`/${school.slug}/student-houses`}>
                          Manage <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    </CardHeader>
                    <CardContent className="grid flex-1 grid-cols-2 gap-3 p-4 sm:p-5">
                      {data.houses.slice(0, 4).map((house, idx) => {
                        const share = totalHouseStudents > 0 ? Math.round((house._count.students / totalHouseStudents) * 100) : 0;
                        const accent = resolveHouseAccent(house.name, house.color, idx);
                        return (
                          <Link
                            key={house.id}
                            href={`/${school.slug}/student-houses?houseId=${encodeURIComponent(house.id)}`}
                            className="group flex flex-col justify-between rounded-xl border border-border/80 bg-muted/25 p-3.5 transition-[border-color,background-color,box-shadow] hover:border-primary/30 hover:bg-card hover:shadow-sm"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                                <p className="truncate text-xs font-semibold text-foreground">
                                  {house.name}
                                </p>
                              </div>
                              <span className="rounded-md bg-card px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground ring-1 ring-border/70">
                                {share}%
                              </span>
                            </div>
                            <p className="mt-2.5 text-2xl font-black tracking-tight tabular-nums text-foreground">
                              {house._count.students.toLocaleString("en-IN")}
                            </p>
                            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-border/80">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{ width: `${Math.min(100, share)}%`, backgroundColor: accent }}
                              />
                            </div>
                          </Link>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })():<div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">No houses available.</div>)}]:[])
      ]} />
    </div>
  );
}

const HOUSE_FALLBACK_COLORS = ["#e11d48", "#2563eb", "#059669", "#d97706"];

function resolveHouseAccent(name: string, color: string | null, index: number) {
  if (color && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.trim())) {
    return color.trim();
  }
  const normalized = name.toLowerCase();
  if (normalized.includes("ruby") || normalized.includes("red")) return "#e11d48";
  if (normalized.includes("sapphire") || normalized.includes("blue")) return "#2563eb";
  if (normalized.includes("emerald") || normalized.includes("green")) return "#059669";
  if (normalized.includes("topaz") || normalized.includes("yellow") || normalized.includes("gold")) return "#d97706";
  return HOUSE_FALLBACK_COLORS[index % HOUSE_FALLBACK_COLORS.length];
}

function AttendanceCount({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "emerald" | "rose" | "amber" | "sky";
}) {
  const styles = {
    emerald: "bg-emerald-500",
    rose: "bg-rose-500",
    amber: "bg-amber-500",
    sky: "bg-sky-500",
  }[tone];

  return (
    <div className="rounded-xl border border-border/80 bg-card px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
        <span className={`size-1.5 rounded-full ${styles}`} aria-hidden="true" />{label}
      </p>
      <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-foreground">
        {value.toLocaleString("en-IN")}
      </p>
    </div>
  );
}

function OperationMetric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone: "indigo" | "amber" | "rose" | "emerald";
}) {
  const colors = {
    indigo: "border-t-primary text-primary",
    amber: "border-t-amber-500 text-amber-600 dark:text-amber-400",
    rose: "border-t-rose-500 text-rose-600 dark:text-rose-400",
    emerald: "border-t-emerald-500 text-emerald-600 dark:text-emerald-400",
  }[tone];
  const dots = { indigo: "bg-primary", amber: "bg-amber-500", rose: "bg-rose-500", emerald: "bg-emerald-500" }[tone];
  return (
    <div className={`border-t-2 bg-card px-4 py-3.5 sm:px-5 ${colors}`}>
      <div className="flex items-center gap-2">
        <span className={`size-2 shrink-0 rounded-full ${dots}`} />
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
      </div>
      <p className="mt-1.5 text-xl font-black tracking-tight tabular-nums text-foreground">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

/* ==========================================================================
   METRIC
   ========================================================================== */

function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone: "emerald" | "indigo" | "rose";
}) {
  const dot = {
    emerald: "bg-emerald-500",
    indigo: "bg-primary",
    rose: "bg-rose-500",
  }[tone];

  return (
    <div className="min-w-0 rounded-xl border border-border/80 bg-muted/30 px-3.5 py-3">
      <p className="flex items-center gap-1.5 truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span className={`size-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
        {label}
      </p>
      <p className="mt-1.5 truncate text-lg font-bold tracking-tight tabular-nums text-foreground">
        {value}
      </p>
      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

/* ==========================================================================
   EMPTY STATE
   ========================================================================== */

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex min-h-20 items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/25 px-4 py-4 text-center">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground shadow-sm ring-1 ring-border/70">
        <Clock3 className="size-4" />
      </div>
      <p className="text-xs font-medium text-muted-foreground">{text}</p>
    </div>
  );
}
