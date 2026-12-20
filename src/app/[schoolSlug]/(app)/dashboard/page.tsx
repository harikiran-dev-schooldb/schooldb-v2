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
  Sparkles,
  Activity,
} from "lucide-react";

import { UnifiedOperationsPanel } from "@/features/unified-operations/UnifiedOperationsPanel";
import { canReviewStudentConcern } from "@/features/students/confidential-care-policy";
import { ContactAccessWorkspace } from "@/features/contact-access/ContactAccessWorkspace";
import { PersonalDashboardLayout } from "@/components/layout/PersonalDashboardLayout";
import { PersonalWorkspaceShortcuts } from "@/components/layout/PersonalWorkspaceShortcuts";
import { PageHeader } from "@/components/common/PageHeader";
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
        title: `${data.outstandingCount} fee installments need attention`,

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

  return (
    <div className="space-y-4 pb-8 sm:space-y-5 sm:pb-10">
      <PageHeader
        title="School Command Center"
        description={`${school.name ?? "School"} · ${data.academicYear?.name ?? "No active academic year"}${data.dataAsOf ? ` · Updated ${formatDateTime(data.dataAsOf)}` : ""}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canOpenConfidentialCare && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-border bg-card px-3 shadow-sm hover:bg-muted print:hidden"
              >
                <Link prefetch={false} href={`/${school.slug}/students/care`}>
                  <ShieldAlert className="size-4 text-indigo-600 dark:text-indigo-400" />
                  Confidential care
                </Link>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDashboard()}
              disabled={loading || refreshing}
              className="h-9 rounded-xl border-border bg-card px-3 shadow-sm hover:bg-muted"
            >
              <RefreshCw
                className={refreshing ? "size-4 animate-spin" : "size-4"}
              />
              Refresh
            </Button>
          </div>
        }
      />

      <PersonalWorkspaceShortcuts />
      <ContactAccessWorkspace key={dashboardCacheKey} />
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

      <PersonalDashboardLayout key={dashboardCacheKey} storageKey={`schooldb:dashboard-layout:v1:${encodeURIComponent(school.slug)}:${encodeURIComponent(membership.id)}`} widgets={[
{id:"overview",title:"School overview",wide:true,content:(<section className="relative overflow-hidden rounded-2xl border bg-card px-4 py-3 sm:px-5 sm:py-4">

        <div className="relative z-10 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl sm:size-12 sm:rounded-2xl bg-secondary text-primary">
              <Activity className="size-5 sm:size-6" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Sparkles className="size-3 text-indigo-500" />
                <p className="text-[10px] font-bold tracking-[0.2em] text-indigo-600 uppercase dark:text-indigo-400">
                  School Operations
                </p>
              </div>
              <h2 className="mt-1.5 text-xl font-bold tracking-[-0.025em] text-foreground md:text-2xl">
                Today at {school.name ?? "your school"}
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-5 text-muted-foreground">
                A live view of attendance, students, staff and collections for {data.academicYear?.name ?? "the current academic year"}.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            <HeroMetric
              icon={GraduationCap}
              label="Students"
              value={loading ? "—" : data.students.toLocaleString("en-IN")}
              detail={canReadStaff ? `${data.teachers.toLocaleString("en-IN")} teachers` : `${data.classes} classes`}
            />
            {canReadAttendance && (
              <HeroMetric
                icon={CalendarCheck}
                label="Attendance"
                value={loading ? "—" : `${attendance?.summary.attendancePercentage ?? 0}%`}
                detail={`${data.analyticsSettings.attendanceTarget}% target · ${attendance?.summary.absent ?? 0} absent`}
              />
            )}
            {canReadFees && (
              <HeroMetric
                icon={IndianRupee}
                label="This Month"
                value={fees ? formatCurrency(fees.collection.thisMonth) : "—"}
                detail={fees
                  ? data.analyticsSettings.monthlyCollectionTarget > 0
                    ? `${Math.round((fees.collection.thisMonth / data.analyticsSettings.monthlyCollectionTarget) * 100)}% of target`
                    : `${fees.collection.thisMonthPaymentCount} payments`
                  : "Fee collection"}
              />
            )}
          </div>
        </div>
      </section>)},
...(canReadAttendance?[{id:"attendance",title:"Attendance",wide:false,content:(<Card className="premium-card overflow-hidden rounded-2xl bg-card">
            <CardHeader className="border-b border-border/70 bg-card px-4 py-3.5 sm:px-5 sm:py-4 md:px-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] text-indigo-600 uppercase dark:text-indigo-400">Attendance Today</p>
                  <CardTitle className="mt-1 text-lg text-card-foreground">Daily attendance position</CardTitle>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/${school.slug}/attendance`}>Open attendance <ArrowRight className="size-4" /></Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-3.5 sm:p-4 md:p-5">
              <div className="grid gap-3 sm:grid-cols-[140px_1fr] sm:items-center md:grid-cols-[150px_1fr] md:gap-4">
                <div className="rounded-2xl bg-indigo-50/60 px-4 py-4 text-center ring-1 ring-indigo-100/70 dark:bg-indigo-500/10 dark:ring-indigo-400/20">
                  <p className="text-3xl font-black tracking-[-0.04em] text-foreground">
                    {loading ? "—" : `${attendance?.summary.attendancePercentage ?? 0}%`}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Overall</p>
                  <p className="mt-1 text-[9px] leading-3 text-muted-foreground">
                    {attendance?.alerts.countingRule ?? "Present and late records count as attended"}
                  </p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-400/15">
                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(100, attendance?.summary.attendancePercentage ?? 0)}%` }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 xs:grid-cols-4 sm:grid-cols-2 md:grid-cols-4">
                  <AttendanceCount label="Present" value={attendance?.summary.present ?? 0} />
                  <AttendanceCount label="Absent" value={attendance?.summary.absent ?? 0} />
                  <AttendanceCount label="Late" value={attendance?.summary.late ?? 0} />
                  <AttendanceCount label="Leave" value={attendance?.summary.leave ?? 0} />
                </div>
              </div>

              {attendance?.topClasses?.length ? (
                <div className="mt-4 border-t border-border/70 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-bold tracking-[0.16em] text-muted-foreground uppercase">Top 3 classes today</p>
                    <p className="text-[11px] text-muted-foreground">Highest attendance</p>
                  </div>
                  <div className="grid gap-2 md:grid-cols-3">
                    {attendance.topClasses.map((item, index) => (
                      <div key={item.classId} className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/35 px-3 py-2">
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[11px] font-black text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/20">
                          {index + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-foreground">{item.className}</p>
                          <p className="mt-0.5 text-[10px] text-muted-foreground">{item.present} of {item.totalStudents} present</p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          {item.attendancePercentage}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : <EmptyState text="No class attendance is available for today." />}
            </CardContent>
          </Card>)}]:[]),
{id:"inbox",title:"Action inbox",wide:false,content:(<Card className="premium-card overflow-hidden rounded-2xl bg-card">
          <CardHeader className="border-b border-border/70 bg-card px-4 py-3.5 sm:px-5 sm:py-4 md:px-6">
            <p className="text-[10px] font-bold tracking-[0.18em] text-amber-600 uppercase dark:text-amber-400">Needs Attention</p>
            <div className="mt-1 flex items-center justify-between gap-3">
              <CardTitle className="text-lg text-card-foreground">Action inbox</CardTitle>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">{loading || error ? "—" : actionItems.filter(item => item.tone !== "success").length} items</span>
            </div>
          </CardHeader>
          <CardContent className="p-2.5">
            {loading ? <p className="px-3 py-3 text-sm text-muted-foreground" role="status">Loading actions…</p> : error ? <p className="px-3 py-3 text-sm text-muted-foreground">Actions unavailable. Refresh to retry.</p> : actionItems.map((item) => (
              <Link key={item.title} href={item.href} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/60">
                <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                  item.tone === "danger" ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300" :
                  item.tone === "warning" ? "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" :
                  item.tone === "success" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" :
                  "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300"
                }`}>
                  {item.tone === "success" ? <CheckCircle2 className="size-3.5" /> : <CircleAlert className="size-3.5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">{item.title}</p>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{item.description}</p>
                </div>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </CardContent>
        </Card>)},
...(role !== "TEACHER" ? [{id:"priority-ops",title:"Priority operations review",wide:true,content:<UnifiedOperationsPanel key={dashboardCacheKey} schoolSlug={school.slug} />}] : []),
{id:"operations",title:"Quick operations",wide:true,content:(<section className="premium-card overflow-hidden rounded-2xl bg-card">
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:px-5 sm:py-4 md:flex-row md:items-center md:justify-between md:px-6">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-indigo-600 uppercase dark:text-indigo-400">Today&apos;s Operations</p>
            <h3 className="mt-0.5 text-base font-bold text-foreground">Move directly into the work</h3>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Button key={action.label} asChild variant="outline" size="sm" className="h-8 w-full justify-start rounded-xl bg-background text-xs sm:w-auto">
                  <Link href={action.href}><Icon className="size-3.5" />{action.label}</Link>
                </Button>
              );
            })}
          </div>
        </div>
        <div className={`grid divide-y divide-border/70 border-t border-border/70 sm:grid-cols-2 sm:divide-x sm:divide-y-0 ${canReadFees ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <OperationMetric label="Attendance sessions" value={attendance ? attendance.recentSessions.length.toString() : "—"} hint={`${incompleteSessions} need marking`} />
          <OperationMetric label="Low attendance" value={data.lowAttendanceCount.toLocaleString("en-IN")} hint={`Below ${attendance?.alerts.threshold ?? 75}%`} />
          {canReadFees && <OperationMetric label="Outstanding items" value={data.outstandingCount.toLocaleString("en-IN")} hint={formatCurrency(totalOutstanding)} />}
          <OperationMetric label="Classes" value={data.classes.toLocaleString("en-IN")} hint="Active structure" />
        </div>
      </section>)},
...(canReadFees?[{id:"collections",title:"Fee collections",wide:false,content:(<Card className="premium-card overflow-hidden rounded-2xl bg-card">
            <CardHeader className="px-4 py-4 sm:px-5 md:px-6">
              <p className="text-[11px] font-bold tracking-[0.16em] text-indigo-600 uppercase dark:text-indigo-400">
                Fee position
              </p>
              <CardTitle className="mt-1.5 text-xl text-card-foreground">
                Collections
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-5 pb-5">
              <Metric
                label="Collected today"
                value={fees ? formatCurrency(fees.collection.today) : "—"}
                hint={
                  fees ? `${fees.collection.todayPaymentCount} payments` : "—"
                }
              />
              <Metric
                label="Collected this month"
                value={fees ? formatCurrency(fees.collection.thisMonth) : "—"}
                hint={
                  fees
                    ? data.analyticsSettings.monthlyCollectionTarget > 0
                      ? `${Math.round((fees.collection.thisMonth / data.analyticsSettings.monthlyCollectionTarget) * 100)}% of ${formatCurrency(data.analyticsSettings.monthlyCollectionTarget)} target`
                      : `${fees.collection.thisMonthPaymentCount} payments`
                    : "—"
                }
              />
              <Metric
                label="Outstanding"
                value={fees ? formatCurrency(fees.summary.outstanding) : "—"}
                hint={
                  fees
                    ? `${fees.summary.pendingCount} pending installments`
                    : "—"
                }
              />
            </CardContent>
          </Card>)},{id:"receipts",title:"Recent fee receipts",wide:false,content:(<Card className="premium-card overflow-hidden rounded-2xl bg-card">
            <CardHeader className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 md:px-6">
              <div>
                <p className="text-[11px] font-bold tracking-[0.16em] text-muted-foreground uppercase">
                  Recent activity
                </p>
                <CardTitle className="mt-1.5 text-xl text-card-foreground">
                  Latest fee receipts
                </CardTitle>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/${school.slug}/fees/dashboard`}>
                  Fee dashboard <ArrowRight className="size-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              {fees?.recentPayments?.length ? (
                <div className="divide-y divide-border/70">
                  {fees.recentPayments.slice(0, 5).map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center gap-4 py-3"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <IndianRupee className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {payment.studentEnrollment.student.fullName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {payment.studentEnrollment.class.name} -{" "}
                          {payment.studentEnrollment.section.name} ·{" "}
                          {formatDate(payment.paymentDate)}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-foreground">
                        {formatCurrency(payment.amount)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState text="No recent fee payments are available." />
              )}
            </CardContent>
          </Card>)}]:[]),
...(isAdministrator?[{id:"birthdays",title:"Birthdays",wide:false,content:(data.birthdays.length>0?<Card className="premium-card overflow-hidden rounded-2xl bg-card">
                <CardHeader className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 md:px-6">
                  <div>
                    <p className="text-[11px] font-bold tracking-[0.16em] text-violet-600 uppercase">
                      Today
                    </p>
                    <CardTitle className="mt-1 text-lg">Birthdays</CardTitle>
                  </div>
                  <Cake className="size-5 text-violet-500" />
                </CardHeader>
                <CardContent className="space-y-2 px-6 pb-6">
                  {data.birthdays.slice(0, 4).map((student) => (
                    <Link
                      key={student.id}
                      href={`/${school.slug}/students/${student.id}`}
                      className="flex items-center gap-3 rounded-xl p-2 hover:bg-muted/60"
                    >
                      <div className="flex size-9 items-center justify-center rounded-xl bg-violet-50 font-bold text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
                        {student.fullName?.charAt(0) || "S"}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {student.fullName || "Unnamed Student"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {student.admissionNo}
                        </p>
                      </div>
                    </Link>
                  ))}
                </CardContent>
              </Card>:<div className="rounded-xl border bg-card p-4 text-sm">No birthdays today.</div>)},{id:"houses",title:"House strength",wide:false,content:(data.houses.length>0?<Card className="premium-card overflow-hidden rounded-2xl bg-card">
                <CardHeader className="px-4 py-4 sm:px-5 md:px-6">
                  <p className="text-[11px] font-bold tracking-[0.16em] text-indigo-600 uppercase dark:text-indigo-400">
                    Student houses
                  </p>
                  <CardTitle className="mt-1 text-lg">House strength</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 px-6 pb-6">
                  {data.houses.slice(0, 4).map((house) => (
                    <Link
                      key={house.id}
                      href={`/${school.slug}/student-houses?houseId=${encodeURIComponent(house.id)}`}
                      className="rounded-2xl border border-border/70 p-4 hover:bg-muted/60"
                    >
                      <p className="text-sm font-semibold text-foreground">
                        {house.name}
                      </p>
                      <p className="mt-1 text-2xl font-black text-foreground">
                        {house._count.students.toLocaleString("en-IN")}
                      </p>
                    </Link>
                  ))}
                </CardContent>
              </Card>:<div className="rounded-xl border bg-card p-4 text-sm">No houses available.</div>)}]:[])
      ]} />
    </div>
  );
}

function HeroMetric({ icon: Icon, label, value, detail }: { icon: typeof GraduationCap; label: string; value: string; detail: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-indigo-100 bg-white/85 px-3 py-2.5 shadow-[0_10px_30px_rgba(79,70,229,0.06)] backdrop-blur-xl sm:min-w-[160px] sm:px-4 sm:py-3 dark:border-indigo-400/20 dark:bg-background/75 dark:shadow-[0_12px_35px_rgba(0,0,0,0.18)]">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/20">
        <Icon className="size-4" strokeWidth={2} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
        <p className="mt-0.5 truncate text-base font-bold tracking-tight text-foreground">{value}</p>
        <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

function AttendanceCount({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-foreground">
        {value.toLocaleString("en-IN")}
      </p>
    </div>
  );
}

function OperationMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="px-4 py-4 sm:px-5 md:px-6">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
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
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-border/80 bg-muted/35 p-4 transition-colors hover:border-indigo-200 hover:bg-indigo-50/30 dark:hover:border-indigo-400/20 dark:hover:bg-indigo-500/10">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>

      <p className="mt-2 text-xl font-bold tracking-tight text-foreground">
        {value}
      </p>

      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

/* ==========================================================================
   EMPTY STATE
   ========================================================================== */

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/25 p-6 text-center">
      <div className="flex size-10 items-center justify-center rounded-xl bg-card text-muted-foreground shadow-sm ring-1 ring-border/70">
        <Clock3 className="size-5" />
      </div>

      <p className="mt-3 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
