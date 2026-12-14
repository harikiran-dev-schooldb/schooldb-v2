import { CalendarCheck2, CheckCircle2, Clock3, ShieldCheck } from "lucide-react";

import {
  SelfServiceEmptyState,
  SelfServicePage,
} from "@/components/self-service/SelfServicePage";
import { Card, CardContent } from "@/components/ui/card";
import { studentAttendanceSummary, studentAttendanceMonth } from "@/features/attendance/services/student-attendance-self-service";
import { attendanceMonthKey, boundedAttendanceMonth } from "@/features/attendance/services/student-attendance-month";
import { SelfServiceAttendanceCalendar } from "@/features/attendance/components/SelfServiceAttendanceCalendar";
import { schoolExamToday } from "@/features/exams/services/student-exam-selection";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";


export default async function StudentAttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ month?: string | string[]; academicYearId?: string | string[] }>;
}) {
  const { schoolSlug, studentId } = await params;
  const query = await searchParams;
  const { membership, enrollment, years } = await studentWorkspaceYear(schoolSlug, studentId, query.academicYearId);
  const academicYear = enrollment?.academicYear ?? null;
  const month = academicYear ? boundedAttendanceMonth(query.month, academicYear.startDate, academicYear.endDate) : null;
  const [report, records] = academicYear && month
    ? await Promise.all([
        studentAttendanceSummary(membership.schoolId, studentId, academicYear.id, academicYear.attendanceMode),
        studentAttendanceMonth(membership.schoolId, studentId, academicYear.id, month),
      ])
    : [null, []] as const;

  return (
    <SelfServicePage
      title="Attendance"
      description="Academic year totals and monthly attendance details."
    >
      {years.length > 0 && <WorkspaceFilters filters={[{ name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years, reset: ["exam", "month", "subject", "status"] }]} />}
      {report && academicYear && month ? (
        <>
          <section aria-label="Academic year attendance" className="premium-card p-4 sm:p-5">
            <div className="relative grid gap-7 lg:grid-cols-[auto_1fr] lg:items-center">
              <div className="flex items-center gap-5">
                <div className="grid size-20 shrink-0 place-items-center rounded-full bg-[conic-gradient(var(--primary)_var(--attendance-angle),var(--secondary)_0)] p-1.5 sm:size-24" style={{ "--attendance-angle": `${Math.min(report.summary.attendancePercentage, 100) * 3.6}deg` } as CSSProperties}>
                  <div className="grid size-full place-items-center rounded-full bg-card text-lg font-bold text-foreground tabular-nums sm:text-xl">{report.summary.attendancePercentage}%</div>
                </div>
                <div>
                  <h2 className="text-base font-semibold">Academic year attendance</h2>
                  <p className="mt-1 text-xl font-bold tracking-tight tabular-nums">{report.summary.present} sessions present</p>
                  <p className="mt-1 text-sm text-muted-foreground">Across {report.summary.total} recorded sessions</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Present", value: report.summary.present, icon: CheckCircle2, color: "text-emerald-600" },
                  { label: "Absent", value: report.summary.absent, icon: CalendarCheck2, color: "text-rose-600" },
                  { label: "Late", value: report.summary.late, icon: Clock3, color: "text-orange-600" },
                  { label: "Leave", value: report.summary.leave, icon: ShieldCheck, color: "text-yellow-600" },
                ].map(({ label, value, icon: Icon, color }) => (
                  <div key={label} className="rounded-xl border border-border/70 bg-background/50 p-3">
                    <Icon aria-hidden="true" className={`size-4 ${color}`} />
                    <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <SelfServiceAttendanceCalendar
            key={academicYear.id + ":" + month}
            academicYearId={academicYear.id}
            today={schoolExamToday().toISOString().slice(0, 10)}
            month={month}
            firstMonth={attendanceMonthKey(academicYear.startDate)}
            lastMonth={attendanceMonthKey(academicYear.endDate)}
            currentMonth={boundedAttendanceMonth(undefined, academicYear.startDate, academicYear.endDate)}
            records={[...records]}
          />
        </>
      ) : (
        <Card>
          <CardContent className="p-0">
            <SelfServiceEmptyState
              icon={CalendarCheck2}
              title="No enrollment"
              description="Attendance becomes available after enrollment."
            />
          </CardContent>
        </Card>
      )}
    </SelfServicePage>
  );
}
import type { CSSProperties } from "react";
