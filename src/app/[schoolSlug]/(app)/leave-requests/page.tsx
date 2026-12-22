import Link from "next/link";
import { CalendarClock, CalendarDays, CircleCheckBig, Clock3, MessageSquareText, Sparkles } from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { LeaveDecisionControl } from "@/features/leave-requests/LeaveDecisionControl";
import { leaveRequestFilterOptions, listStaffLeaveRequests } from "@/features/leave-requests/service";
import { formatDate } from "@/lib/self-service-format";

const statusStyle: Record<string, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  REJECTED: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
  CANCELLED: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300",
};

const requestTypeLabel: Record<string, string> = {
  LEAVE: "Leave",
  LATE_ARRIVAL: "Late arrival",
  EARLY_DEPARTURE: "Early departure",
  HALF_DAY: "Half day",
  PERMISSION: "Permission",
};

const requestTypeStyle: Record<string, string> = {
  LEAVE: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300",
  LATE_ARRIVAL: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
  EARLY_DEPARTURE: "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300",
  HALF_DAY: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
  PERMISSION: "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300",
};

const filterTypes = ["ALL", "LEAVE", "LATE_ARRIVAL", "EARLY_DEPARTURE", "HALF_DAY", "PERMISSION"] as const;
const PAGE_SIZE = 10;

function requestTime(request: { requestType: string; startTime: string | null; endTime: string | null }) {
  if (request.requestType === "LATE_ARRIVAL" && request.startTime) return `Expected arrival: ${request.startTime}`;
  if (request.requestType === "EARLY_DEPARTURE" && request.startTime) return `Departure: ${request.startTime}`;
  if (request.requestType === "PERMISSION") {
    if (request.startTime && request.endTime) return `${request.startTime} – ${request.endTime}`;
    return request.startTime || request.endTime;
  }
  return null;
}

export default async function LeaveRequestsManagementPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ type?: string; classId?: string; sectionId?: string; from?: string; to?: string; page?: string; donePage?: string }>;
}) {
  const { schoolSlug } = await params;
  const query = await searchParams;
  const selectedType = filterTypes.includes(query.type as (typeof filterTypes)[number]) ? query.type! : "ALL";
  const pendingPage = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);
  const donePage = Math.max(1, Number.parseInt(query.donePage ?? "1", 10) || 1);
  const [allRequests, filterOptions] = await Promise.all([
    listStaffLeaveRequests(schoolSlug, { classId: query.classId, sectionId: query.sectionId, from: query.from, to: query.to }),
    leaveRequestFilterOptions(schoolSlug),
  ]);
  const availableSections = query.classId ? filterOptions.sections.filter((section) => section.classId === query.classId) : filterOptions.sections;
  const requests = selectedType === "ALL" ? allRequests : allRequests.filter((request) => request.requestType === selectedType);
  const pending = requests.filter((request) => request.status === "PENDING");
  const completed = requests.filter((request) => request.status !== "PENDING");
  const buildPageHref = (paramName: "page" | "donePage", nextPage: number) => {
    const next = new URLSearchParams();
    if (selectedType !== "ALL") next.set("type", selectedType);
    if (query.classId) next.set("classId", query.classId);
    if (query.sectionId) next.set("sectionId", query.sectionId);
    if (query.from) next.set("from", query.from);
    if (query.to) next.set("to", query.to);
    if (paramName === "page") {
      if (nextPage > 1) next.set("page", String(nextPage));
      if (donePage > 1) next.set("donePage", String(donePage));
    } else {
      if (pendingPage > 1) next.set("page", String(pendingPage));
      if (nextPage > 1) next.set("donePage", String(nextPage));
    }
    return `/${schoolSlug}/leave-requests${next.size ? `?${next.toString()}` : ""}`;
  };
  const pendingSlice = pending.slice((pendingPage - 1) * PAGE_SIZE, pendingPage * PAGE_SIZE);
  const completedSlice = completed.slice((donePage - 1) * PAGE_SIZE, donePage * PAGE_SIZE);
  return (
    <PageContainer>
      <PageHeader eyebrow="Student care desk" title="Leave & permissions" description="Review student leave, late arrival, early departure, half-day and short permission requests. Teachers only see assigned classes and sections." />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-amber-200/70 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-amber-900/50 dark:bg-slate-900">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-600">Awaiting decision</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">{pending.length}</p>
          </div>
          <Clock3 className="size-5 text-amber-600" />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200/70 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-emerald-900/50 dark:bg-slate-900">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-600">Decisions recorded</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">{completed.length}</p>
          </div>
          <CircleCheckBig className="size-5 text-emerald-600" />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Total matching</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">{requests.length}</p>
          </div>
          <Sparkles className="size-5 text-indigo-600" />
        </div>
      </div>

      <form className="mt-3 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        {selectedType !== "ALL" && <input type="hidden" name="type" value={selectedType} />}
        <label className="grid gap-1.5 text-xs font-bold text-slate-600">Class
          <select name="classId" defaultValue={query.classId ?? ""} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800">
            <option value="">All classes</option>
            {filterOptions.classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-slate-600">Section
          <select name="sectionId" defaultValue={query.sectionId ?? ""} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800">
            <option value="">All sections</option>
            {availableSections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-slate-600">From date
          <input name="from" type="date" defaultValue={query.from ?? ""} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800" />
        </label>
        <label className="grid gap-1.5 text-xs font-bold text-slate-600">To date
          <input name="to" type="date" defaultValue={query.to ?? ""} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800" />
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="h-10 flex-1 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700">Apply</button>
          <Link href={selectedType === "ALL" ? `/${schoolSlug}/leave-requests` : `/${schoolSlug}/leave-requests?type=${selectedType}`} className="flex h-10 items-center rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-600 hover:bg-slate-50">Clear</Link>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {filterTypes.map((filter) => {
          const active = selectedType === filter;
          const filterQuery = new URLSearchParams();
          if (filter !== "ALL") filterQuery.set("type", filter);
          if (query.classId) filterQuery.set("classId", query.classId);
          if (query.sectionId) filterQuery.set("sectionId", query.sectionId);
          if (query.from) filterQuery.set("from", query.from);
          if (query.to) filterQuery.set("to", query.to);
          const href = `/${schoolSlug}/leave-requests${filterQuery.size ? `?${filterQuery.toString()}` : ""}`;
          return <Link key={filter} href={href} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${active ? "border-indigo-600 bg-indigo-600 text-white shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-700"}`}>{filter === "ALL" ? "All" : requestTypeLabel[filter]}</Link>;
        })}
      </div>

      <RequestList title="Pending requests" totalCount={pending.length} requests={pendingSlice} schoolSlug={schoolSlug} />
      <PaginationBar page={pendingPage} pageSize={PAGE_SIZE} totalItems={pending.length} itemLabel="pending requests" buildHref={(next) => buildPageHref("page", next)} />
      {completed.length > 0 && (
        <>
          <RequestList title="Recent decisions" totalCount={completed.length} requests={completedSlice} schoolSlug={schoolSlug} />
          <PaginationBar page={donePage} pageSize={PAGE_SIZE} totalItems={completed.length} itemLabel="decisions" buildHref={(next) => buildPageHref("donePage", next)} />
        </>
      )}
    </PageContainer>
  );
}

function RequestList({ title, totalCount, requests, schoolSlug }: { title: string; totalCount: number; requests: Awaited<ReturnType<typeof listStaffLeaveRequests>>; schoolSlug: string }) {
  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold tracking-[-0.02em]">{title}</h2><span className="rounded-full border bg-card px-3 py-1 text-xs font-bold text-muted-foreground shadow-sm">{totalCount}</span></div>
      {requests.length === 0 && (
        <div className="rounded-2xl border bg-card p-10 text-center">
          <CalendarClock className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-semibold">No matching requests</p>
          <p className="mt-1 text-sm text-muted-foreground">New student leave and permission requests will appear here.</p>
        </div>
      )}
      {requests.map((request) => {
        const studentName = request.student.fullName || `Student ${request.student.admissionNo}`;
        const time = requestTime(request);
        return (
          <article key={request.id} className="relative overflow-hidden rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-[0_16px_45px_rgba(15,23,42,0.07)] transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[0_24px_55px_rgba(79,70,229,0.1)] sm:p-6">
            <div className={`absolute inset-y-0 left-0 w-1.5 ${request.status === "APPROVED" ? "bg-emerald-400" : request.status === "PENDING" ? "bg-amber-400" : request.status === "REJECTED" ? "bg-rose-400" : "bg-slate-300"}`} />
            <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div className="flex gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-100 font-black text-indigo-700 ring-1 ring-indigo-100">{studentName.split(" ").slice(0,2).map((part) => part[0]).join("")}</div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold">{studentName}</h3>
                    <Badge variant="outline" className={requestTypeStyle[request.requestType] ?? requestTypeStyle.LEAVE}>{requestTypeLabel[request.requestType] ?? "Leave"}</Badge>
                    <Badge variant="outline" className={statusStyle[request.status]}>{request.status}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">Admission {request.student.admissionNo} · {request.enrollment.class.name} {request.enrollment.section.name}{request.enrollment.rollNo ? ` · Roll ${request.enrollment.rollNo}` : ""}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
                    <span className="flex items-center gap-2"><CalendarDays className="size-4 text-indigo-500" />{formatDate(request.startDate)}{request.endDate.getTime() !== request.startDate.getTime() ? ` – ${formatDate(request.endDate)}` : ""}</span>
                    {time && <span className="flex items-center gap-2 text-violet-700"><Clock3 className="size-4" />{time}</span>}
                  </div>
                </div>
              </div>
              {request.status === "PENDING" && <LeaveDecisionControl schoolSlug={schoolSlug} requestId={request.id} studentName={studentName} />}
            </div>
            <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Reason</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{request.reason}</p>
            </div>
            {request.decisionNote && (
              <div className="mt-3 flex gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 dark:border-indigo-500/25 dark:bg-indigo-500/10">
                <MessageSquareText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Decision note</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{request.decisionNote}</p></div>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
