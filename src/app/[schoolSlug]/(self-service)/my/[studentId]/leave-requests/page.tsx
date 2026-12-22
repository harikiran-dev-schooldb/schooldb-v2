import { CalendarClock, CalendarDays, CheckCircle2, Clock3, MessageSquareText, XCircle } from "lucide-react";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { CancelLeaveRequest } from "@/features/leave-requests/CancelLeaveRequest";
import { LeaveRequestForm } from "@/features/leave-requests/LeaveRequestForm";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/self-service-format";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";
import { WorkspaceFilters, WorkspacePagination } from "@/components/self-service/WorkspaceFilters";
import { workspacePage, selectWorkspaceOption } from "@/lib/workspace-filter-policy";

const statusStyle: Record<string, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200",
  REJECTED: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200",
  CANCELLED: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300",
};

const statusIcon = {
  PENDING: Clock3,
  APPROVED: CheckCircle2,
  REJECTED: XCircle,
  CANCELLED: XCircle,
};

export default async function StudentLeaveRequestsPage({ params, searchParams }: { params: Promise<{ schoolSlug: string; studentId: string }>; searchParams: Promise<{ academicYearId?: string; status?: string; page?: string }> }) {
  const { schoolSlug, studentId } = await params;
  const query = await searchParams;
  const context = await studentWorkspaceYear(schoolSlug, studentId, query.academicYearId);
  const options = ["ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED"].map(value => ({ value, label: value === "ALL" ? "All statuses" : value.charAt(0) + value.slice(1).toLowerCase() }));
  const status = selectWorkspaceOption(options.map(option => option.value), query.status);
  const where = { schoolId: context.membership.schoolId, studentId,
    enrollment: { schoolId: context.membership.schoolId, academicYearId: context.enrollment?.academicYearId ?? "__none__" },
    ...(status !== "ALL" ? { status } : {}) };
  const total = await prisma.leaveRequest.count({ where });
  const pagination = workspacePage(query.page, total, 12);
  const requests = await prisma.leaveRequest.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: pagination.skip, take: pagination.take });

  return (
    <SelfServicePage title="Leave requests" description="Request an absence and follow the school’s decision.">
      {context.currentEnrollment && <LeaveRequestForm schoolSlug={schoolSlug} studentId={studentId} />}
      <WorkspaceFilters filters={[
        { name: "academicYearId", label: "History academic year", value: context.enrollment?.academicYearId ?? "", options: context.years, reset: ["status"] },
        { name: "status", label: "Status", value: status, options },
      ]} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">Your requests</p><h2 className="mt-1 text-xl font-bold tracking-[-0.02em]">Leave history</h2></div>
          {requests.length > 0 && <div className="rounded-full border border-border/60 bg-card/80 px-3 py-1.5 text-xs font-semibold text-muted-foreground shadow-sm">{total} matching</div>}
        </div>
        <div>
          <p className="mt-1 text-sm text-muted-foreground">Approved leave is recorded here for reference; attendance remains based on the school’s daily register.</p>
        </div>
        {requests.length === 0 ? (
          <SelfServiceEmptyState icon={CalendarClock} title="No leave requests" description="Your submitted requests and their status will appear here." />
        ) : (
          requests.map((request) => {
            const StatusIcon = statusIcon[request.status as keyof typeof statusIcon] ?? Clock3;
            const duration = Math.floor((request.endDate.getTime() - request.startDate.getTime()) / 86_400_000) + 1;
            return (
            <article key={request.id} className="premium-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 ring-1 ring-indigo-500/10 dark:text-indigo-400"><CalendarDays className="size-5" /></div>
                  <div>
                  <p className="font-bold tracking-[-0.01em]">{formatDate(request.startDate)}{request.endDate.getTime() !== request.startDate.getTime() ? ` – ${formatDate(request.endDate)}` : ""}</p>
                  <p className="mt-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">{duration} {duration === 1 ? "day" : "days"} leave</p>
                  <p className="mt-1 text-xs text-muted-foreground">Requested {formatDate(request.createdAt)}</p>
                  </div>
                </div>
                <Badge variant="outline" className={`gap-1.5 rounded-full px-3 py-1 ${statusStyle[request.status]}`}><StatusIcon className="size-3.5" />{request.status}</Badge>
              </div>
              <div className="mt-5 rounded-2xl border border-border/60 bg-muted/35 p-4"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Reason for leave</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{request.reason}</p></div>
              {request.decisionNote && (
                <div className="mt-4 rounded-2xl bg-muted/35 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"><MessageSquareText className="size-4" />School decision note</div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{request.decisionNote}</p>
                </div>
              )}
              {request.status === "PENDING" && <div className="mt-4"><CancelLeaveRequest schoolSlug={schoolSlug} studentId={studentId} requestId={request.id} /></div>}
            </article>
          );})
        )}
      </section>
      <WorkspacePagination page={pagination.page} pages={pagination.pages} total={total} />
    </SelfServicePage>
  );
}
