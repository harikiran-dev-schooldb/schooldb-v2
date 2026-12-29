"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Cake,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Clock3,
  GraduationCap,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  WalletCards,
} from "lucide-react";

import { PersonalDashboardLayout } from "@/components/layout/PersonalDashboardLayout";
import { PersonalWorkspaceShortcuts } from "@/components/layout/PersonalWorkspaceShortcuts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSchool } from "@/contexts/school-context";
import {
  InteractiveAreaTrendCard,
  InteractiveBarChartCard,
  InteractiveSemiGaugeCard,
  RadialProgressRing,
  type AreaPoint,
} from "@/features/dashboard/ExecutiveBentoCharts";
import { HouseStrengthCard } from "@/features/dashboard/HouseStrengthCard";
import { TermCollectionChartCard } from "@/features/dashboard/TermCollectionChartCard";
import { PaymentModesCard } from "@/features/fees/components/PaymentModesCard";
import {
  sliceTrendWindow,
  type DailyAttendancePoint,
  type DailyCollectionPoint,
  type DashboardAttendanceInsights,
  type DashboardComplianceSummary,
  type DashboardFeeAgeing,
} from "@/features/dashboard/dashboard-metrics.core";
import type { FeeStudentHealthSummary } from "@/features/fees/services/fee-student-health.core";
import { canReviewStudentConcern } from "@/features/students/confidential-care-policy";
import { UnifiedOperationsPanel } from "@/features/unified-operations/UnifiedOperationsPanel";
import { isMemberSchoolPathAllowed } from "@/lib/navigation-access";
import { hasModuleAccess } from "@/lib/staff-permissions";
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
  ageing?: DashboardFeeAgeing;
  paymentModes?: Record<string, { count: number; amount: number }>;
  studentHealth?: FeeStudentHealthSummary;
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
      class: { name: string };
      section: { name: string };
    };
  }>;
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
  todayIso: string;
  students: number;
  teachers: number;
  classes: number;
  attendance: AttendanceDashboard | null;
  attendanceInsights: DashboardAttendanceInsights | null;
  fees: FeeDashboard | null;
  lowAttendanceCount: number;
  outstandingCount: number;
  outstandingAmount: number;
  houses: HouseSummary[];
  birthdays: BirthdaySummary[];
  compliance: DashboardComplianceSummary | null;
  admissionsThisMonth: number;
  hasFeePlans: boolean;
  trends: {
    attendance: DailyAttendancePoint[];
    fees: DailyCollectionPoint[];
  };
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
  todayIso: "",
  students: 0,
  teachers: 0,
  classes: 0,
  attendance: null,
  attendanceInsights: null,
  fees: null,
  lowAttendanceCount: 0,
  outstandingCount: 0,
  outstandingAmount: 0,
  houses: [],
  birthdays: [],
  compliance: null,
  admissionsThisMonth: 0,
  hasFeePlans: false,
  trends: {
    attendance: [],
    fees: [],
  },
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
    const response = await fetch(url, { cache: "no-store" });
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
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00.000Z`
    : value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: /^\d{4}-\d{2}-\d{2}$/.test(value) ? "UTC" : "Asia/Kolkata",
  }).format(new Date(normalized));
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

  const canOpenPath = useCallback(
    (path: string) => {
      const cleanPath = path.split("?")[0];
      return (
        isMemberSchoolPathAllowed(school, membership, cleanPath, school.slug) &&
        (role !== "TEACHER" ||
          isTeacherRouteAllowed(
            teacherAccess,
            cleanPath.slice(school.slug.length + 2),
          ))
      );
    },
    [membership, role, school, teacherAccess],
  );

  const canReadStudents =
    hasModuleAccess(membership, "STUDENTS") &&
    canOpenPath(`/${school.slug}/students`);
  const canReadAttendance =
    hasModuleAccess(membership, "ATTENDANCE") &&
    (canOpenPath(`/${school.slug}/attendance`) ||
      canOpenPath(`/${school.slug}/attendance/dashboard`));
  const canReadFees =
    hasModuleAccess(membership, "FEES") &&
    (canOpenPath(`/${school.slug}/fees/dashboard`) ||
      canOpenPath(`/${school.slug}/fees/collection`) ||
      canOpenPath(`/${school.slug}/fees/outstanding`));
  const canReadStaff = hasModuleAccess(membership, "STAFF");
  const isAdministrator = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(role);
  const canOpenPrivacy =
    isAdministrator && canOpenPath(`/${school.slug}/privacy-security`);
  const canReadAdmissions =
    isAdministrator && canOpenPath(`/${school.slug}/admissions`);
  const canReadCompliance =
    isAdministrator && canOpenPath(`/${school.slug}/compliance`);
  const canReadBirthdays =
    isAdministrator && canOpenPath(`/${school.slug}/birthdays`);
  const canReadHouses =
    isAdministrator && canOpenPath(`/${school.slug}/student-houses`);
  const canOpenExpenses = canOpenPath(`/${school.slug}/expenses`);

  const [data, setData] = useState<DashboardData>(
    initialDashboard ?? EMPTY_DASHBOARD_DATA,
  );
  const [loading, setLoading] = useState(!initialDashboard);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFeeTerm, setSelectedFeeTerm] = useState("ALL");

  useEffect(() => {
    let active = true;

    const loadInitialDashboard = async () => {
      try {
        setError(null);
        const dashboardData = await fetchDashboard(dashboardCacheKey);
        if (!active) return;
        setData(dashboardData);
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
  const attendanceInsights = data.attendanceInsights;
  const fees = data.fees;
  const academicYearId = data.academicYear?.id;
  const outstandingHref = `/${school.slug}/fees/outstanding${academicYearId ? `?academicYearId=${encodeURIComponent(academicYearId)}` : ""}`;

  const unmarkedSectionsCount =
    attendanceInsights?.unmarkedSectionsCount ??
    attendance?.recentSessions.filter((session) => !session.completed).length ??
    0;
  const lowAttendanceThreshold =
    attendance?.alerts.threshold ?? data.analyticsSettings.lowAttendanceThreshold;

  /* ==========================================================================
     ACTION INBOX (prioritized, deduplicated, accurate counts)
     ========================================================================== */

  const actionItems = useMemo(() => {
    const items: Array<{
      title: string;
      description: string;
      href: string;
      tone: "warning" | "danger" | "info" | "success";
    }> = [];

    if (data.lowAttendanceCount > 0 && academicYearId) {
      items.push({
        title: `${data.lowAttendanceCount} students below ${lowAttendanceThreshold}% attendance`,
        description: "Review the intervention list and follow up with families.",
        href: `/${school.slug}/attendance/reports/low?academicYearId=${encodeURIComponent(academicYearId)}&threshold=${encodeURIComponent(lowAttendanceThreshold)}`,
        tone: "warning",
      });
    }

    if (data.outstandingCount > 0 && academicYearId) {
      items.push({
        title: `${data.outstandingCount.toLocaleString("en-IN")} fee installments need attention`,
        description: `${formatCurrency(data.outstandingAmount)} is currently outstanding.`,
        href: outstandingHref,
        tone: "danger",
      });
    }

    if (unmarkedSectionsCount > 0) {
      const preview = attendanceInsights?.unmarkedSections[0];
      items.push({
        title: `${unmarkedSectionsCount} class-section${unmarkedSectionsCount === 1 ? "" : "s"} unmarked today`,
        description: preview
          ? `${preview.className} - ${preview.sectionName}${unmarkedSectionsCount > 1 ? ` and ${unmarkedSectionsCount - 1} more` : ""} awaiting today's register.`
          : "Open the register to complete today's attendance.",
        href: `/${school.slug}/attendance`,
        tone: "info",
      });
    } else if ((attendanceInsights?.incompleteSessionsToday ?? 0) > 0) {
      const count = attendanceInsights!.incompleteSessionsToday;
      items.push({
        title: `${count} attendance session${count === 1 ? "" : "s"} still unlocked today`,
        description: "Verify and lock today's marked sessions.",
        href: `/${school.slug}/attendance`,
        tone: "info",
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
      { count: data.actions.overCapacityRoutes, title: "transport routes at capacity warning", description: "Review assignments before the route becomes overloaded.", href: `/${school.slug}/transport`, tone: "danger" as const },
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

    const permitted = items.filter((item) => canOpenPath(item.href));
    if (permitted.length === 0 && !loading && !error) {
      permitted.push({
        title: "No accessible pending actions",
        description: "All accessible queues are currently clear.",
        href: `/${school.slug}/dashboard`,
        tone: "success",
      });
    }

    const priority = { danger: 0, warning: 1, info: 2, success: 3 };
    return permitted.sort((a, b) => priority[a.tone] - priority[b.tone]);
  }, [
    academicYearId,
    attendanceInsights,
    canOpenPath,
    data.actions,
    data.lowAttendanceCount,
    data.outstandingAmount,
    data.outstandingCount,
    error,
    loading,
    lowAttendanceThreshold,
    outstandingHref,
    school.slug,
    unmarkedSectionsCount,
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
  ].filter((action) => action.visible && canOpenPath(action.href));

  /* ==========================================================================
     SETUP GUIDE STEPS (dynamic count)
     ========================================================================== */

  const hasTodayAttendance = Boolean(
    attendance &&
      attendance.summary.present +
        attendance.summary.absent +
        attendance.summary.late +
        attendance.summary.leave >
        0,
  );
  const setupSteps = [
    {
      key: "classes",
      title: "Academic structure",
      description:
        data.classes > 0
          ? `${data.classes} classes configured`
          : "Add syllabi, branches & classes",
      href: `/${school.slug}/classes`,
      done: data.classes > 0,
      visible: canOpenPath(`/${school.slug}/classes`),
    },
    {
      key: "students",
      title: "Enroll students",
      description: "Add or import student roster",
      href: `/${school.slug}/students`,
      done: data.students > 0,
      visible: canOpenPath(`/${school.slug}/students`),
    },
    {
      key: "fees",
      title: "Configure fees",
      description: data.hasFeePlans
        ? "Fee plans configured"
        : "Create fee plans & installments",
      href: `/${school.slug}/fees/plans`,
      done: data.hasFeePlans,
      visible: canReadFees && canOpenPath(`/${school.slug}/fees/plans`),
    },
    {
      key: "attendance",
      title: "Mark attendance",
      description:
        hasTodayAttendance || data.trends.attendance.length > 0
          ? "Attendance history active"
          : "Open daily class register",
      href: `/${school.slug}/attendance`,
      done: hasTodayAttendance || data.trends.attendance.length > 0,
      visible: canReadAttendance && canOpenPath(`/${school.slug}/attendance`),
    },
  ].filter((step) => step.visible);
  const completedSetupSteps = setupSteps.filter((step) => step.done).length;

  const canOpenConfidentialCare =
    canReviewStudentConcern(membership) && canOpenPath(`/${school.slug}/students`);

  /* ==========================================================================
     RENDER
     ========================================================================== */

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
              {data.dataAsOf
                ? ` · Updated ${formatDateTime(data.dataAsOf)}`
                : loading
                  ? " · Loading overview…"
                  : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canReadStudents && (
              <Link
                href={`/${school.slug}/students`}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary/35 hover:bg-secondary/50 sm:h-9 sm:px-3"
              >
                <GraduationCap className="size-3.5 text-primary" aria-hidden="true" />
                Students
              </Link>
            )}
            {canOpenPrivacy && (
              <Link
                href={`/${school.slug}/privacy-security`}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary/35 hover:bg-secondary/50 sm:h-9 sm:px-3"
              >
                <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
                Privacy
              </Link>
            )}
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

      {!loading && !error && data.students === 0 && isAdministrator && setupSteps.length > 0 ? (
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
              {completedSetupSteps > 0
                ? `${completedSetupSteps} of ${setupSteps.length} complete`
                : "Get started"}
            </span>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {setupSteps.map((step, index) => (
              <Link
                key={step.key}
                href={step.href}
                className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3 transition-all hover:border-primary/35 hover:shadow-xs"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    {step.done ? (
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                        {index + 1}
                      </span>
                    )}
                    {step.title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {step.description}
                  </p>
                </div>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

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

      <PersonalDashboardLayout
        key={`dashboard-layout:${dashboardCacheKey}`}
        storageKey={`schooldb:dashboard-layout:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`}
        widgets={[
          {
            id: "overview",
            title: "School overview",
            wide: true,
            content: (() => {
              const anchorDate =
                data.todayIso ||
                data.trends.attendance[data.trends.attendance.length - 1]?.date ||
                data.trends.fees[data.trends.fees.length - 1]?.date ||
                new Date().toISOString().slice(0, 10);

              const toAttendanceAreaPoints = (
                rows: DailyAttendancePoint[],
              ): AreaPoint[] =>
                rows.map((row) => ({
                  label: formatDate(row.date),
                  axisLabel: `${formatDate(row.date)} · ${row.attended}/${row.total} attended`,
                  value: row.percentage,
                  displayValue: `${row.percentage}%`,
                }));

              const toFeeAreaPoints = (rows: DailyCollectionPoint[]): AreaPoint[] =>
                rows.map((row) => ({
                  label: formatDate(row.date),
                  axisLabel: `${formatDate(row.date)} · ${row.count} payment${row.count === 1 ? "" : "s"}`,
                  value: row.amount,
                  displayValue: formatCurrency(row.amount),
                }));

              const att30 = toAttendanceAreaPoints(data.trends.attendance);
              const att7 = toAttendanceAreaPoints(
                sliceTrendWindow(data.trends.attendance, anchorDate, 7),
              );
              const fee30 = toFeeAreaPoints(data.trends.fees);
              const fee7 = toFeeAreaPoints(
                sliceTrendWindow(data.trends.fees, anchorDate, 7),
              );

              const latestRecordedAttendance =
                data.trends.attendance[data.trends.attendance.length - 1] ?? null;
              const displayedAttendancePct = hasTodayAttendance
                ? (attendance?.summary.attendancePercentage ?? 0)
                : (latestRecordedAttendance?.percentage ?? null);

              const collectionDeltaPct =
                fees && fees.collection.previousMonth > 0
                  ? Math.round(
                      ((fees.collection.thisMonth - fees.collection.previousMonth) /
                        fees.collection.previousMonth) *
                        100,
                    )
                  : null;

              const studentHealth = fees?.studentHealth;
              const feeTermOptions = studentHealth?.terms ?? [];
              const activeTermBucket =
                studentHealth && selectedFeeTerm !== "ALL"
                  ? (feeTermOptions.find((term) => term.key === selectedFeeTerm) ??
                      studentHealth.all)
                  : (studentHealth?.all ?? null);
              const termQuery =
                activeTermBucket && activeTermBucket.key !== "ALL"
                  ? `${academicYearId ? "&" : "?"}installmentName=${encodeURIComponent(activeTermBucket.key)}`
                  : "";
              const termOutstandingHref = `${outstandingHref}${termQuery}`;

              const donutSlices = fees
                ? [
                    {
                      id: "paid",
                      label: "Paid",
                      value: activeTermBucket
                        ? activeTermBucket.paidCount
                        : fees.summary.paidCount,
                      color: "var(--success)",
                      gradientTo: "var(--success)",
                      href: `/${school.slug}/fees/payments`,
                    },
                    {
                      id: "partial",
                      label: "Partial",
                      value: activeTermBucket
                        ? activeTermBucket.partialCount
                        : fees.summary.partialCount,
                      color: "#F59E0B",
                      gradientTo: "#FBBF24",
                      href: termOutstandingHref,
                    },
                    {
                      id: "pending",
                      label: "Pending",
                      value: activeTermBucket
                        ? activeTermBucket.pendingCount
                        : fees.summary.pendingCount,
                      color: "#E11D48",
                      gradientTo: "#FB7185",
                      href: termOutstandingHref,
                    },
                    {
                      id: "waived",
                      label: "Waived",
                      value: activeTermBucket
                        ? activeTermBucket.waivedCount
                        : fees.summary.waivedCount,
                      color: "var(--info)",
                      gradientTo: "var(--info)",
                      href: `/${school.slug}/fees/dashboard`,
                    },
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
                      href: `/${school.slug}/fees/payments`,
                    },
                    {
                      id: "curr",
                      label: "This month",
                      value: fees.collection.thisMonth,
                      displayValue: formatCurrency(fees.collection.thisMonth),
                      color: "var(--primary)",
                      note:
                        data.analyticsSettings.monthlyCollectionTarget > 0
                          ? `${Math.round((fees.collection.thisMonth / data.analyticsSettings.monthlyCollectionTarget) * 100)}% of target`
                          : `${fees.collection.thisMonthPaymentCount.toLocaleString("en-IN")} payments`,
                      href: `/${school.slug}/fees/payments`,
                    },
                    {
                      id: "exp",
                      label: "Expenses",
                      value: fees.collection.thisMonthExpenses,
                      displayValue: formatCurrency(fees.collection.thisMonthExpenses),
                      color: "#F59E0B",
                      note: `${fees.collection.thisMonthExpenseCount.toLocaleString("en-IN")} entries`,
                      href: canOpenExpenses
                        ? `/${school.slug}/expenses`
                        : `/${school.slug}/fees/dashboard`,
                    },
                    {
                      id: "today",
                      label: "Today",
                      value: fees.collection.today,
                      displayValue: formatCurrency(fees.collection.today),
                      color: "var(--brand-accent)",
                      note: `${fees.collection.todayPaymentCount.toLocaleString("en-IN")} payments`,
                      href: `/${school.slug}/fees/collection`,
                    },
                  ]
                : [];

              const expenseBudget = data.analyticsSettings.monthlyExpenseBudget;
              const expensePct =
                fees && expenseBudget > 0
                  ? Math.round(
                      (fees.collection.thisMonthExpenses / expenseBudget) * 100,
                    )
                  : null;
              const admissionsTarget = data.analyticsSettings.monthlyAdmissionsTarget;
              const admissionsPct =
                admissionsTarget > 0
                  ? Math.min(
                      100,
                      Math.round((data.admissionsThisMonth / admissionsTarget) * 100),
                    )
                  : null;

              return (
                <section aria-label="Executive bento overview" className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {canReadFees ? (
                      <InteractiveSemiGaugeCard
                        className="lg:col-span-4"
                        eyebrow="Fee Health"
                        title={activeTermBucket ? "Students by fee status" : "Installment status"}
                        headerControl={
                          feeTermOptions.length > 0 ? (
                            <Select
                              value={activeTermBucket?.key ?? "ALL"}
                              onValueChange={setSelectedFeeTerm}
                            >
                              <SelectTrigger
                                aria-label="Filter fee health by term"
                                className="h-8 w-auto min-w-[112px] max-w-[160px] rounded-lg border-border/80 bg-card px-2.5 text-xs font-semibold shadow-xs sm:h-8 sm:text-xs"
                              >
                                <SelectValue placeholder="All terms" />
                              </SelectTrigger>
                              <SelectContent align="end">
                                <SelectItem value="ALL">All terms</SelectItem>
                                {feeTermOptions.map((term) => (
                                  <SelectItem key={term.key} value={term.key}>
                                    {term.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : undefined
                        }
                        centerValue={
                          activeTermBucket
                            ? `${Math.round(activeTermBucket.collectionEfficiency)}%`
                            : fees
                              ? `${Math.round(fees.summary.collectionEfficiency)}%`
                              : "—"
                        }
                        centerLabel={
                          activeTermBucket
                            ? `collected · ${activeTermBucket.totalStudents.toLocaleString("en-IN")} students`
                            : "collected"
                        }
                        slices={donutSlices}
                        emptyActionLabel="Set up fee plans"
                        emptyActionHref={`/${school.slug}/fees/plans`}
                        footer={
                          fees ? (
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-muted-foreground">
                                  {activeTermBucket && activeTermBucket.key !== "ALL"
                                    ? `${activeTermBucket.label} progress`
                                    : "Academic year progress"}
                                </span>
                                <span className="font-bold tabular-nums text-foreground">
                                  {formatCurrency(
                                    activeTermBucket
                                      ? activeTermBucket.totalPaid
                                      : fees.summary.totalPaid,
                                  )}{" "}
                                  /{" "}
                                  {formatCurrency(
                                    activeTermBucket
                                      ? activeTermBucket.totalPayable
                                      : fees.summary.totalPayable,
                                  )}
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.max(
                                        0,
                                        activeTermBucket
                                          ? activeTermBucket.collectionEfficiency
                                          : fees.summary.collectionEfficiency,
                                      ),
                                    )}%`,
                                    background: "linear-gradient(90deg, var(--brand-accent) 0%, var(--primary) 100%)",
                                  }}
                                />
                              </div>
                            </div>
                          ) : null
                        }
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
                          collectionDeltaPct === null
                            ? "flat"
                            : collectionDeltaPct >= 0
                              ? "up"
                              : "down"
                        }
                        bars={revenueBars}
                        target={
                          data.analyticsSettings.monthlyCollectionTarget > 0
                            ? {
                                value: data.analyticsSettings.monthlyCollectionTarget,
                                label: `Goal ${formatCurrency(data.analyticsSettings.monthlyCollectionTarget)}`,
                              }
                            : undefined
                        }
                        href={`/${school.slug}/fees/dashboard`}
                        ctaLabel="Ledger"
                        footer={
                          fees ? (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="text-muted-foreground">
                                  Net cash flow:{" "}
                                  <strong
                                    className={`tabular-nums ${
                                      fees.collection.netCashFlow >= 0
                                        ? "text-emerald-700 dark:text-emerald-400"
                                        : "text-rose-700 dark:text-rose-400"
                                    }`}
                                  >
                                    {formatCurrency(fees.collection.netCashFlow)}
                                  </strong>
                                </span>
                                <span className="text-muted-foreground">
                                  Outstanding:{" "}
                                  <strong className="tabular-nums text-foreground">
                                    {formatCurrency(fees.summary.outstanding)}
                                  </strong>
                                </span>
                              </div>
                              {expensePct !== null ? (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <span className="font-medium text-muted-foreground">
                                      Expenses vs budget ({formatCurrency(expenseBudget)})
                                    </span>
                                    <span
                                      className={`font-bold tabular-nums ${
                                        expensePct > 100
                                          ? "text-rose-600 dark:text-rose-400"
                                          : expensePct >= 80
                                            ? "text-amber-600 dark:text-amber-400"
                                            : "text-emerald-700 dark:text-emerald-400"
                                      }`}
                                    >
                                      {expensePct}% used
                                    </span>
                                  </div>
                                  <div className="h-1.5 overflow-hidden rounded-full bg-border/80">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        expensePct > 100
                                          ? "bg-rose-500"
                                          : expensePct >= 80
                                            ? "bg-amber-500"
                                            : "bg-emerald-500"
                                      }`}
                                      style={{ width: `${Math.min(100, expensePct)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          ) : null
                        }
                      />
                    ) : null}

                    <section
                      className={`premium-card flex min-w-0 flex-col justify-between divide-y divide-border overflow-hidden border-t-[3px] border-t-primary ${
                        canReadFees ? "lg:col-span-3" : "lg:col-span-12"
                      }`}
                    >
                      <div className="space-y-3 p-4">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                              Enrollment
                            </p>
                            {canOpenPath(`/${school.slug}/students`) ? (
                              <Link
                                href={`/${school.slug}/students`}
                                className="text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
                              >
                                Directory →
                              </Link>
                            ) : null}
                          </div>
                          <p className="mt-1.5 text-3xl font-black tracking-[-0.03em] tabular-nums text-foreground">
                            {loading ? "—" : data.students.toLocaleString("en-IN")}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {canReadStaff
                              ? `${data.teachers.toLocaleString("en-IN")} teachers · ${data.classes} classes`
                              : `${data.classes} active classes`}
                          </p>
                        </div>

                        {canReadAdmissions ? (
                          <Link
                            href={`/${school.slug}/admissions`}
                            className="block rounded-xl border border-border/70 bg-muted/25 p-2.5 transition-colors hover:border-primary/35 hover:bg-muted/45"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-muted-foreground">
                                Admissions this month
                              </span>
                              <span className="font-bold tabular-nums text-foreground">
                                {data.admissionsThisMonth.toLocaleString("en-IN")}
                                {admissionsTarget > 0
                                  ? ` / ${admissionsTarget.toLocaleString("en-IN")}`
                                  : ""}
                              </span>
                            </div>
                            {admissionsPct !== null ? (
                              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border/80">
                                <div
                                  className="h-full rounded-full bg-primary transition-all"
                                  style={{ width: `${admissionsPct}%` }}
                                />
                              </div>
                            ) : (
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {data.actions.pendingAdmissions} awaiting review
                              </p>
                            )}
                          </Link>
                        ) : null}

                        {data.students > 0 &&
                        ((canReadStaff && data.teachers > 0) ||
                          data.classes > 0) ? (
                          <div className="grid grid-cols-2 gap-2">
                            {canReadStaff && data.teachers > 0 ? (
                              <div className="rounded-xl border border-border/70 bg-muted/20 px-2.5 py-2">
                                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                                  Ratio
                                </p>
                                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-foreground">
                                  {Math.round(data.students / data.teachers)}:1
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  students / teacher
                                </p>
                              </div>
                            ) : null}
                            {data.classes > 0 ? (
                              <div className="rounded-xl border border-border/70 bg-muted/20 px-2.5 py-2">
                                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                                  Avg class
                                </p>
                                <p className="mt-0.5 text-sm font-extrabold tabular-nums text-foreground">
                                  {Math.round(data.students / data.classes)}
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  students / class
                                </p>
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        {canReadAttendance ? (
                          (() => {
                            if (
                              hasTodayAttendance &&
                              attendance &&
                              attendance.summary.totalStudents > 0
                            ) {
                              const total = attendance.summary.totalStudents;
                              const segments = [
                                {
                                  label: "Present",
                                  value: attendance.summary.present,
                                  color: "bg-emerald-500",
                                },
                                {
                                  label: "Late",
                                  value: attendance.summary.late,
                                  color: "bg-amber-500",
                                },
                                {
                                  label: "Leave",
                                  value: attendance.summary.leave,
                                  color: "bg-info",
                                },
                                {
                                  label: "Absent",
                                  value: attendance.summary.absent,
                                  color: "bg-rose-500",
                                },
                              ];
                              return (
                                <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                                    <span>Today breakdown</span>
                                    <span className="tabular-nums text-foreground">
                                      {total.toLocaleString("en-IN")} marked
                                    </span>
                                  </div>
                                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                                    {segments.map((seg) =>
                                      seg.value > 0 ? (
                                        <div
                                          key={seg.label}
                                          title={`${seg.label}: ${seg.value}`}
                                          className={seg.color}
                                          style={{
                                            width: `${(seg.value / total) * 100}%`,
                                          }}
                                        />
                                      ) : null,
                                    )}
                                  </div>
                                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] tabular-nums text-muted-foreground">
                                    {segments.map((seg) => (
                                      <span
                                        key={seg.label}
                                        className="inline-flex items-center gap-1.5"
                                      >
                                        <span
                                          className={`size-1.5 shrink-0 rounded-full ${seg.color}`}
                                          aria-hidden="true"
                                        />
                                        <span className="truncate">{seg.label}</span>
                                        <strong className="ml-auto text-foreground">
                                          {seg.value.toLocaleString("en-IN")}
                                        </strong>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              );
                            }

                            if (
                              latestRecordedAttendance &&
                              latestRecordedAttendance.total > 0
                            ) {
                              const total = latestRecordedAttendance.total;
                              const attended = latestRecordedAttendance.attended;
                              const missed = Math.max(0, total - attended);
                              return (
                                <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-2.5">
                                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                                    <span>
                                      {formatDate(latestRecordedAttendance.date)} mix
                                    </span>
                                    <span className="tabular-nums text-foreground">
                                      {total.toLocaleString("en-IN")} marked
                                    </span>
                                  </div>
                                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                                    {attended > 0 ? (
                                      <div
                                        title={`Attended: ${attended}`}
                                        className="bg-emerald-500"
                                        style={{
                                          width: `${(attended / total) * 100}%`,
                                        }}
                                      />
                                    ) : null}
                                    {missed > 0 ? (
                                      <div
                                        title={`Not attended: ${missed}`}
                                        className="bg-rose-500"
                                        style={{
                                          width: `${(missed / total) * 100}%`,
                                        }}
                                      />
                                    ) : null}
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums text-muted-foreground">
                                    <span className="inline-flex items-center gap-1.5">
                                      <span
                                        className="size-1.5 rounded-full bg-emerald-500"
                                        aria-hidden="true"
                                      />
                                      Attended{" "}
                                      <strong className="text-foreground">
                                        {attended.toLocaleString("en-IN")}
                                      </strong>
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                      <span
                                        className="size-1.5 rounded-full bg-rose-500"
                                        aria-hidden="true"
                                      />
                                      Not attended{" "}
                                      <strong className="text-foreground">
                                        {missed.toLocaleString("en-IN")}
                                      </strong>
                                    </span>
                                  </div>
                                </div>
                              );
                            }

                            return null;
                          })()
                        ) : null}
                      </div>

                      {canReadAttendance ? (
                        <div className="flex items-center justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
                              {hasTodayAttendance ? "Today" : "Last Recorded"}
                            </p>
                            <p className="mt-1 text-base font-bold text-foreground">
                              {hasTodayAttendance
                                ? "Attendance live"
                                : latestRecordedAttendance
                                  ? formatDate(latestRecordedAttendance.date)
                                  : "Today pending"}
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
                              displayedAttendancePct !== null &&
                              displayedAttendancePct <
                                data.analyticsSettings.attendanceTarget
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
                      eyebrow="Daily Trends"
                      title="Attendance & fee collections"
                      rangeOptions={[
                        { id: "7d", label: "7D" },
                        { id: "30d", label: "30D" },
                      ]}
                      defaultRangeId="30d"
                      tabs={[
                        ...(canReadAttendance
                          ? [
                              {
                                id: "attendance",
                                label: "Attendance",
                                color: "var(--primary)",
                                points: att30,
                                pointsByRange: { "7d": att7, "30d": att30 },
                                targetValue: data.analyticsSettings.attendanceTarget,
                                targetLabel: `Target ${data.analyticsSettings.attendanceTarget}%`,
                                emptyText:
                                  "Mark attendance on at least 2 days to unlock the daily trend.",
                                emptyActionLabel: "Open attendance register",
                                emptyActionHref: `/${school.slug}/attendance`,
                              },
                            ]
                          : []),
                        ...(canReadFees
                          ? [
                              {
                                id: "payments",
                                label: "Fee Receipts",
                                color: "#059669",
                                points: fee30,
                                pointsByRange: { "7d": fee7, "30d": fee30 },
                                emptyText:
                                  "Record fee payments across at least 2 days to unlock the daily collection trend.",
                                emptyActionLabel: "Collect fee payment",
                                emptyActionHref: `/${school.slug}/fees/collection`,
                              },
                            ]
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
                            {loading || error
                              ? "—"
                              : actionItems.filter((item) => item.tone !== "success")
                                  .length}{" "}
                            items
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="max-h-[290px] flex-1 divide-y divide-border/60 overflow-y-auto p-2">
                        {loading ? (
                          <p
                            className="px-3 py-3 text-sm text-muted-foreground"
                            role="status"
                          >
                            Loading actions…
                          </p>
                        ) : error ? (
                          <p className="px-3 py-3 text-sm text-muted-foreground">
                            Actions unavailable. Refresh to retry.
                          </p>
                        ) : (
                          actionItems.map((item) => (
                            <Link
                              key={item.title}
                              href={item.href}
                              className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-muted/60"
                            >
                              <div
                                className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                                  item.tone === "danger"
                                    ? "bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/25"
                                    : item.tone === "warning"
                                      ? "bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/25"
                                      : item.tone === "success"
                                        ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25"
                                        : "bg-primary/10 text-primary ring-1 ring-primary/15"
                                }`}
                              >
                                {item.tone === "success" ? (
                                  <CheckCircle2 className="size-3.5" />
                                ) : (
                                  <CircleAlert className="size-3.5" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-foreground">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
                                  {item.description}
                                </p>
                              </div>
                              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                            </Link>
                          ))
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </section>
              );
            })(),
          },
          ...(canReadFees && (fees?.studentHealth?.terms.length ?? 0) > 0
            ? [
                {
                  id: "term-collection",
                  title: "Collection by term",
                  wide: false,
                  content: (
                    <TermCollectionChartCard
                      terms={fees!.studentHealth!.terms}
                      outstandingHref={outstandingHref}
                      hasYearQuery={Boolean(academicYearId)}
                      ledgerHref={`/${school.slug}/fees/dashboard`}
                    />
                  ),
                },
                {
                  id: "payment-modes",
                  title: "Payment modes",
                  wide: false,
                  content: (
                    <PaymentModesCard
                      eyebrow="Payment Channels"
                      paymentModes={fees?.paymentModes ?? {}}
                      className="h-full"
                    />
                  ),
                },
              ]
            : canReadFees && fees?.paymentModes
              ? [
                  {
                    id: "payment-modes",
                    title: "Payment modes",
                    wide: true,
                    content: (
                      <PaymentModesCard
                        eyebrow="Payment Channels"
                        paymentModes={fees.paymentModes}
                      />
                    ),
                  },
                ]
              : []),
          ...(canReadAttendance
            ? [
                {
                  id: "attendance",
                  title: "Attendance watchlist",
                  wide: true,
                  content: (() => {
                    const topClasses =
                      attendanceInsights?.topClasses ?? attendance?.topClasses ?? [];
                    const lowestClasses = attendanceInsights?.lowestClasses ?? [];
                    const unmarkedSections =
                      attendanceInsights?.unmarkedSections ?? [];

                    return (
                      <Card className="premium-card overflow-hidden rounded-2xl bg-card">
                        <CardHeader className="border-b border-border/70 bg-card px-5 py-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">
                                Attendance Watchlist
                              </p>
                              <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
                                Today&apos;s class breakdown &amp; unmarked registers
                              </CardTitle>
                            </div>
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08] hover:text-primary"
                            >
                              <Link href={`/${school.slug}/attendance`}>
                                Open register <ArrowRight className="size-3.5" />
                              </Link>
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4 p-4 sm:p-5">
                          {hasTodayAttendance ? (
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              <AttendanceCount
                                label="Present"
                                value={attendance?.summary.present ?? 0}
                                tone="emerald"
                              />
                              <AttendanceCount
                                label="Absent"
                                value={attendance?.summary.absent ?? 0}
                                tone="rose"
                              />
                              <AttendanceCount
                                label="Late"
                                value={attendance?.summary.late ?? 0}
                                tone="amber"
                              />
                              <AttendanceCount
                                label="Leave"
                                value={attendance?.summary.leave ?? 0}
                                tone="sky"
                              />
                            </div>
                          ) : null}

                          <div className="grid gap-3 lg:grid-cols-3">
                            {/* Top classes */}
                            <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5">
                              <p className="mb-2.5 text-[11px] font-bold tracking-[0.14em] text-emerald-700 uppercase dark:text-emerald-400">
                                Top classes today
                              </p>
                              {topClasses.length ? (
                                <div className="space-y-2">
                                  {topClasses.map((item, index) => (
                                    <ClassStatRow
                                      key={item.classId}
                                      rank={index + 1}
                                      className={item.className}
                                      present={item.present}
                                      totalStudents={item.totalStudents}
                                      percentage={item.attendancePercentage}
                                      tone="emerald"
                                    />
                                  ))}
                                </div>
                              ) : (
                                <p className="py-4 text-xs text-muted-foreground">
                                  No classes marked yet today.
                                </p>
                              )}
                            </div>

                            {/* Lowest classes */}
                            <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5">
                              <p className="mb-2.5 text-[11px] font-bold tracking-[0.14em] text-amber-700 uppercase dark:text-amber-400">
                                Lowest attendance today
                              </p>
                              {lowestClasses.length ? (
                                <div className="space-y-2">
                                  {lowestClasses.map((item, index) => (
                                    <ClassStatRow
                                      key={item.classId}
                                      rank={index + 1}
                                      className={item.className}
                                      present={item.present}
                                      totalStudents={item.totalStudents}
                                      percentage={item.attendancePercentage}
                                      tone={
                                        item.attendancePercentage <
                                        data.analyticsSettings.lowAttendanceThreshold
                                          ? "rose"
                                          : "amber"
                                      }
                                    />
                                  ))}
                                </div>
                              ) : (
                                <p className="py-4 text-xs text-muted-foreground">
                                  {topClasses.length > 0
                                    ? "All marked classes are already shown in Top classes."
                                    : "Waiting for today's class attendance."}
                                </p>
                              )}
                            </div>

                            {/* Unmarked sections */}
                            <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5">
                              <div className="mb-2.5 flex items-center justify-between gap-2">
                                <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">
                                  Unmarked registers
                                </p>
                                <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-bold tabular-nums text-foreground ring-1 ring-border/70">
                                  {unmarkedSectionsCount}
                                </span>
                              </div>
                              {unmarkedSections.length ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {unmarkedSections.map((section) => (
                                    <Link
                                      key={`${section.classId}:${section.sectionId}`}
                                      href={`/${school.slug}/attendance`}
                                      className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/35 hover:text-primary"
                                    >
                                      <span>
                                        {section.className} - {section.sectionName}
                                      </span>
                                      <span className="text-[10px] font-medium text-muted-foreground">
                                        ({section.studentCount})
                                      </span>
                                    </Link>
                                  ))}
                                  {unmarkedSectionsCount > unmarkedSections.length ? (
                                    <Link
                                      href={`/${school.slug}/attendance`}
                                      className="inline-flex items-center rounded-lg bg-primary/[0.08] px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/15"
                                    >
                                      +{unmarkedSectionsCount - unmarkedSections.length} more
                                    </Link>
                                  ) : null}
                                </div>
                              ) : (
                                <p className="flex items-center gap-1.5 py-4 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="size-3.5 shrink-0" />
                                  All active sections marked for today.
                                </p>
                              )}
                            </div>
                          </div>

                          <p className="text-[11px] text-muted-foreground">
                            {attendance?.alerts.countingRule ??
                              "Attendance target rule applies across daily charts and watchlist."}{" "}
                            · Goal {data.analyticsSettings.attendanceTarget}%
                          </p>
                        </CardContent>
                      </Card>
                    );
                  })(),
                },
              ]
            : []),
          ...(canReadFees
            ? [
                {
                  id: "overdue-aging",
                  title: "Overdue aging",
                  wide: false,
                  content: (() => {
                    const ageing = fees?.ageing;
                    const buckets = ageing
                      ? [
                          {
                            id: "current",
                            label: "1–30 days",
                            color: "#D97706",
                            count: ageing.current.count,
                            amount: ageing.current.amount,
                          },
                          {
                            id: "d31",
                            label: "31–60 days",
                            color: "#EA580C",
                            count: ageing.days31To60.count,
                            amount: ageing.days31To60.amount,
                          },
                          {
                            id: "d61",
                            label: "61–90 days",
                            color: "#DC2626",
                            count: ageing.days61To90.count,
                            amount: ageing.days61To90.amount,
                          },
                          {
                            id: "over90",
                            label: "90+ days",
                            color: "#991B1B",
                            count: ageing.over90.count,
                            amount: ageing.over90.amount,
                          },
                        ]
                      : [];
                    const overdueTotal = buckets.reduce(
                      (sum, bucket) => sum + bucket.amount,
                      0,
                    );
                    const overdueCount = buckets.reduce(
                      (sum, bucket) => sum + bucket.count,
                      0,
                    );

                    return (
                      <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
                        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/80 bg-card px-4 py-3.5 sm:px-5">
                          <div>
                            <p className="text-[11px] font-bold tracking-[0.16em] text-rose-600 uppercase dark:text-rose-400">
                              Receivables Aging
                            </p>
                            <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
                              Overdue installments
                            </CardTitle>
                          </div>
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08]"
                          >
                            <Link href={outstandingHref}>
                              Follow up <ArrowRight className="size-3.5" />
                            </Link>
                          </Button>
                        </CardHeader>
                        <CardContent className="flex flex-1 flex-col justify-between space-y-4 p-4 sm:p-5">
                          {overdueTotal > 0 ? (
                            <>
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <p className="text-2xl font-black tracking-tight tabular-nums text-foreground">
                                  {formatCurrency(overdueTotal)}
                                </p>
                                <span className="text-xs font-medium text-muted-foreground">
                                  {overdueCount.toLocaleString("en-IN")} past-due · alert at{" "}
                                  {data.analyticsSettings.feeOverdueAlertDays}d
                                </span>
                              </div>

                              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                                {buckets.map((bucket) =>
                                  bucket.amount > 0 ? (
                                    <div
                                      key={bucket.id}
                                      title={`${bucket.label}: ${formatCurrency(bucket.amount)}`}
                                      style={{
                                        width: `${(bucket.amount / overdueTotal) * 100}%`,
                                        backgroundColor: bucket.color,
                                      }}
                                    />
                                  ) : null,
                                )}
                              </div>

                              <div className="grid grid-cols-2 gap-2.5">
                                {buckets.map((bucket) => (
                                  <Link
                                    key={bucket.id}
                                    href={outstandingHref}
                                    className="rounded-xl border border-border/75 bg-muted/25 p-3 transition-colors hover:border-primary/35 hover:bg-card"
                                  >
                                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                                      <span
                                        className="size-2 rounded-full"
                                        style={{ backgroundColor: bucket.color }}
                                        aria-hidden="true"
                                      />
                                      {bucket.label}
                                    </p>
                                    <p className="mt-1 text-base font-bold tabular-nums text-foreground">
                                      {formatCurrency(bucket.amount)}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground">
                                      {bucket.count.toLocaleString("en-IN")} installment
                                      {bucket.count === 1 ? "" : "s"}
                                    </p>
                                  </Link>
                                ))}
                              </div>
                            </>
                          ) : (
                            <EmptyState text="No overdue fee installments right now." />
                          )}
                        </CardContent>
                      </Card>
                    );
                  })(),
                },
                {
                  id: "receipts",
                  title: "Recent fee receipts",
                  wide: false,
                  content: (
                    <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
                      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/80 bg-card px-4 py-3.5 sm:px-5">
                        <div>
                          <p className="text-[11px] font-bold tracking-[0.16em] text-emerald-700 uppercase dark:text-emerald-400">
                            Recent activity
                          </p>
                          <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
                            Latest fee receipts
                          </CardTitle>
                        </div>
                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          className="h-8 rounded-lg px-2.5 text-xs text-emerald-700 hover:bg-emerald-100/70 hover:text-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
                        >
                          <Link href={`/${school.slug}/fees/payments`}>
                            All receipts <ArrowRight className="size-3.5" />
                          </Link>
                        </Button>
                      </CardHeader>
                      <CardContent className="p-2 sm:p-3">
                        {fees?.recentPayments?.length ? (
                          <div className="divide-y divide-border/60">
                            {fees.recentPayments.slice(0, 5).map((payment) => {
                              const name = payment.studentEnrollment.student.fullName;
                              const initials =
                                name
                                  .split(/\s+/)
                                  .filter(Boolean)
                                  .slice(0, 2)
                                  .map((part) => part[0]?.toUpperCase() ?? "")
                                  .join("") || "S";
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
                    </Card>
                  ),
                },
              ]
            : []),
          ...(canReadCompliance && data.compliance
            ? [
                {
                  id: "compliance",
                  title: "Compliance & identity",
                  wide: true,
                  content: (() => {
                    const comp = data.compliance!;
                    const total = Math.max(1, comp.totalStudents);
                    const metrics = [
                      {
                        label: "UDISE+ core ready",
                        value: comp.udiseCoreReady,
                        pct: comp.readinessPercent,
                        color: "bg-primary",
                      },
                      {
                        label: "APAAR ID ready",
                        value: comp.apaarReady,
                        pct: comp.totalStudents
                          ? Math.round((comp.apaarReady / total) * 100)
                          : 0,
                        color: "bg-emerald-500",
                      },
                      {
                        label: "PEN recorded",
                        value: comp.penReady,
                        pct: comp.totalStudents
                          ? Math.round((comp.penReady / total) * 100)
                          : 0,
                        color: "bg-amber-500",
                      },
                    ];
                    return (
                      <Card className="premium-card overflow-hidden rounded-2xl bg-card">
                        <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-card px-5 py-3.5 sm:flex-row">
                          <div className="flex items-center gap-2.5">
                            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                              <ShieldCheck className="size-4" />
                            </div>
                            <div>
                              <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">
                                Statutory Readiness
                              </p>
                              <CardTitle className="mt-0.5 text-base font-bold text-card-foreground">
                                Compliance &amp; student identity
                              </CardTitle>
                            </div>
                          </div>
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08]"
                          >
                            <Link href={`/${school.slug}/compliance`}>
                              Open hub <ArrowRight className="size-3.5" />
                            </Link>
                          </Button>
                        </CardHeader>
                        <CardContent className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[1fr_280px] lg:items-center">
                          <div className="grid gap-3 sm:grid-cols-3">
                            {metrics.map((metric) => (
                              <div
                                key={metric.label}
                                className="rounded-xl border border-border/75 bg-muted/25 p-3.5"
                              >
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-xs font-semibold text-muted-foreground">
                                    {metric.label}
                                  </span>
                                  <span className="text-lg font-black tabular-nums text-foreground">
                                    {metric.pct}%
                                  </span>
                                </div>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/80">
                                  <div
                                    className={`h-full rounded-full transition-all ${metric.color}`}
                                    style={{ width: `${Math.min(100, metric.pct)}%` }}
                                  />
                                </div>
                                <p className="mt-1.5 text-[11px] text-muted-foreground">
                                  {metric.value.toLocaleString("en-IN")} /{" "}
                                  {comp.totalStudents.toLocaleString("en-IN")} students
                                </p>
                              </div>
                            ))}
                          </div>
                          <Link
                            href={`/${school.slug}/compliance`}
                            className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/25 p-3.5 transition-colors hover:border-primary/35 hover:bg-card"
                          >
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:text-amber-300">
                              <CalendarClock className="size-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                Next deadline
                              </p>
                              {comp.nextDeadline ? (
                                <>
                                  <p className="mt-0.5 truncate text-sm font-bold text-foreground">
                                    {comp.nextDeadline.title}
                                  </p>
                                  <p className="mt-0.5 text-xs text-muted-foreground">
                                    {comp.nextDeadline.category} · Due{" "}
                                    {formatDate(comp.nextDeadline.dueDate)}
                                  </p>
                                </>
                              ) : (
                                <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                                  No upcoming statutory deadlines scheduled.
                                </p>
                              )}
                            </div>
                          </Link>
                        </CardContent>
                      </Card>
                    );
                  })(),
                },
              ]
            : []),
          ...(role !== "TEACHER"
            ? [
                {
                  id: "priority-ops",
                  title: "Evidence & audit checks",
                  wide: true,
                  content: (
                    <UnifiedOperationsPanel
                      key={dashboardCacheKey}
                      schoolSlug={school.slug}
                    />
                  ),
                },
              ]
            : []),
          {
            id: "operations",
            title: "Quick launch",
            wide: true,
            content: (
              <section className="premium-card overflow-hidden rounded-2xl bg-card">
                <div className="flex flex-col gap-3 border-b border-border/70 bg-card px-4 py-3.5 sm:px-5 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-[11px] font-bold tracking-[0.16em] text-primary uppercase">
                      Quick Launch
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-foreground">
                      Move directly into the work
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    {quickActions.map((action) => {
                      const Icon = action.icon;
                      return (
                        <Button
                          key={action.label}
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 w-full justify-start rounded-xl border-border/80 bg-card text-xs font-medium shadow-[0_1px_2px_rgb(15_23_42/0.03)] transition-colors hover:border-primary/35 hover:bg-primary/[0.05] hover:text-primary sm:w-auto"
                        >
                          <Link href={action.href}>
                            <Icon className="size-3.5 text-primary" />
                            {action.label}
                          </Link>
                        </Button>
                      );
                    })}
                  </div>
                </div>
                <div
                  className={`grid divide-y divide-border/70 border-t border-border/70 sm:grid-cols-2 sm:divide-x sm:divide-y-0 ${
                    canReadFees ? "lg:grid-cols-4" : "lg:grid-cols-3"
                  }`}
                >
                  <OperationMetric
                    label="Unmarked today"
                    value={canReadAttendance ? unmarkedSectionsCount.toLocaleString("en-IN") : "—"}
                    hint={
                      canReadAttendance
                        ? "Active sections remaining"
                        : "Attendance disabled"
                    }
                    tone="indigo"
                  />
                  <OperationMetric
                    label="Low attendance"
                    value={data.lowAttendanceCount.toLocaleString("en-IN")}
                    hint={`Below ${attendance?.alerts.threshold ?? data.analyticsSettings.lowAttendanceThreshold}%`}
                    tone="amber"
                  />
                  {canReadFees && (
                    <OperationMetric
                      label="Outstanding items"
                      value={data.outstandingCount.toLocaleString("en-IN")}
                      hint={formatCurrency(data.outstandingAmount)}
                      tone="rose"
                    />
                  )}
                  <OperationMetric
                    label="Classes"
                    value={data.classes.toLocaleString("en-IN")}
                    hint="Active structure"
                    tone="emerald"
                  />
                </div>
              </section>
            ),
          },
          ...(canReadBirthdays
            ? [
                {
                  id: "birthdays",
                  title: "Birthdays",
                  wide: false,
                  content:
                    data.birthdays.length > 0 ? (
                      <Card className="premium-card flex h-full flex-col overflow-hidden rounded-2xl bg-card">
                        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/80 bg-card px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-inset ring-primary/15">
                              <Cake className="size-4" />
                            </div>
                            <div>
                              <p className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">
                                Today
                              </p>
                              <CardTitle className="mt-0.5 text-base font-bold">
                                Birthdays
                              </CardTitle>
                            </div>
                          </div>
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/[0.08]"
                          >
                            <Link href={`/${school.slug}/birthdays`}>
                              View all <ArrowRight className="size-3.5" />
                            </Link>
                          </Button>
                        </CardHeader>
                        <CardContent className="flex flex-1 flex-col justify-between p-2 sm:p-3">
                          <div className="divide-y divide-border/60">
                            {data.birthdays.slice(0, 4).map((student) => {
                              const enrollment = student.enrollments?.[0];
                              return (
                                <Link
                                  key={student.id}
                                  href={`/${school.slug}/students/${student.id}`}
                                  className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-secondary/40"
                                >
                                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 text-sm font-bold text-primary ring-1 ring-inset ring-primary/15">
                                    {student.fullName?.charAt(0) || "S"}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-foreground">
                                      {student.fullName || "Unnamed Student"}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {student.admissionNo}
                                      {enrollment
                                        ? ` · ${enrollment.class.name} - ${enrollment.section.name}`
                                        : ""}
                                    </p>
                                  </div>
                                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                                </Link>
                              );
                            })}
                          </div>
                          <Link
                            href={`/${school.slug}/birthdays`}
                            className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/25 px-3.5 py-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
                          >
                            <span>
                              {data.birthdays.length} birthday{data.birthdays.length === 1 ? "" : "s"} today · View calendar &amp; send wishes
                            </span>
                            <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                          </Link>
                        </CardContent>
                      </Card>
                    ) : (
                      <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
                        No birthdays today.
                      </div>
                    ),
                },
              ]
            : []),
          ...(canReadHouses
            ? [
                {
                  id: "houses",
                  title: "House strength",
                  wide: false,
                  content: (
                    <HouseStrengthCard
                      schoolSlug={school.slug}
                      houses={data.houses}
                      totalSchoolStudents={data.students}
                    />
                  ),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}

function ClassStatRow({
  rank,
  className,
  present,
  totalStudents,
  percentage,
  tone,
}: {
  rank: number;
  className: string;
  present: number;
  totalStudents: number;
  percentage: number;
  tone: "emerald" | "amber" | "rose";
}) {
  const barColor = {
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
  }[tone];
  const textColor = {
    emerald: "text-emerald-700 dark:text-emerald-400",
    amber: "text-amber-700 dark:text-amber-400",
    rose: "text-rose-700 dark:text-rose-400",
  }[tone];

  return (
    <div className="rounded-lg border border-border/60 bg-card p-2.5">
      <div className="flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-[10px] font-bold text-foreground">
          {rank}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-foreground">{className}</p>
          <p className="text-[11px] tabular-nums text-muted-foreground">
            {present}/{totalStudents} attended
          </p>
        </div>
        <span className={`shrink-0 text-xs font-bold tabular-nums ${textColor}`}>
          {percentage}%
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border/75">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
        />
      </div>
    </div>
  );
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
  const dot = {
    emerald: "bg-emerald-500",
    rose: "bg-rose-500",
    amber: "bg-amber-500",
    sky: "bg-info",
  }[tone];

  return (
    <div className="rounded-xl border border-border/80 bg-card px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
        <span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />
        {label}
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
  const dots = {
    indigo: "bg-primary",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    emerald: "bg-emerald-500",
  }[tone];

  return (
    <div className={`border-t-2 bg-card px-4 py-3.5 sm:px-5 ${colors}`}>
      <div className="flex items-center gap-2">
        <span className={`size-2 shrink-0 rounded-full ${dots}`} />
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
      </div>
      <p className="mt-1.5 text-xl font-black tracking-tight tabular-nums text-foreground">
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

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
