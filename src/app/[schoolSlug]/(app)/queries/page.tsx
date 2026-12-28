import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleDot,
  Inbox,
  Printer,
  Search,
  SlidersHorizontal,
  TimerReset,
  UserRound,
} from "lucide-react";
import { notFound } from "next/navigation";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { WorkspaceFilterSelect } from "@/components/common/WorkspaceFilterSelect";
import { getSupportQueriesPageData } from "@/features/queries/service";
import { requireMembership } from "@/lib/auth";
import { formatSchoolDate } from "@/lib/date-time";
import { SupportAutomationPanel } from "./SupportAutomationPanel";

type Params = Promise<{ schoolSlug: string }>;
type Query = Promise<{ status?: string; q?: string; page?: string; priority?: string; source?: string; unread?: string }>;


const filters = [
  { value: "ALL", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "ACTIVE", label: "In progress" },
  { value: "WAITING", label: "Waiting" },
  { value: "RESOLVED", label: "Resolved" },
] as const;

function listHref(schoolSlug: string, status: string, q: string, page = 1, priority = "ALL", source = "ALL", unread = false) {
  const params = new URLSearchParams();
  if (status !== "ALL") params.set("status", status);
  if (q) params.set("q", q);
  if (priority !== "ALL") params.set("priority", priority);
  if (source !== "ALL") params.set("source", source);
  if (unread) params.set("unread", "1");
  if (page > 1) params.set("page", String(page));
  return `/${schoolSlug}/queries${params.size ? `?${params}` : ""}`;
}

export default async function QueriesPage({ params, searchParams }: { params: Params; searchParams: Query }) {
  const { schoolSlug } = await params;
  const membership = await requireMembership(schoolSlug);
  if (!isMemberRouteAllowed(membership, "queries")) notFound();

  const query = await searchParams;
  const status = filters.some((item) => item.value === query.status) ? query.status! : "ALL";
  const q = query.q?.trim().slice(0, 100) || "";
  const priority = ["LOW", "NORMAL", "HIGH", "URGENT"].includes(query.priority || "") ? query.priority! : "ALL";
  const source = query.source?.trim().slice(0, 50) || "ALL";
  const unreadOnly = query.unread === "1";
  const page = Math.max(1, Number.parseInt(query.page || "1", 10) || 1);
  const pageSize = 25;

  const { tickets, total, totalPages, open, active, resolved, sources } =
    await getSupportQueriesPageData({
      schoolId: membership.schoolId,
      userId: membership.userId,
      status,
      q,
      priority,
      source,
      unreadOnly,
      page,
      pageSize,
    });

  return (
    <PageContainer>
      <PageHeader
        title="Support & Parent Queries"
        description="Review every request from parents and the School Support app in one queue."
        actions={
          ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role) ? (
            <Button asChild variant="outline">
              <Link
                href={`/${schoolSlug}/parent-query/qr`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Printer className="size-4" /> Print parent QR
              </Link>
            </Button>
          ) : undefined
        }
      />

      <section className="grid grid-cols-3 gap-3">
        <QueryMetric icon={CircleDot} label="Open" value={open} tone="bg-amber-500/12 text-amber-600 ring-amber-500/20" />
        <QueryMetric icon={TimerReset} label="In progress" value={active} tone="bg-primary/10 text-primary ring-primary/15" />
        <QueryMetric icon={CheckCircle2} label="Resolved" value={resolved} tone="bg-emerald-500/12 text-emerald-600 ring-emerald-500/20" />
      </section>

      {["SUPER_ADMIN","SCHOOL_ADMIN"].includes(membership.role)&&<SupportAutomationPanel schoolId={membership.schoolId} schoolSlug={schoolSlug}/>}

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <SlidersHorizontal className="size-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Find queries</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Filter by priority, source, status, or requester details.</p>
          </div>
        </div>

        <form action={`/${schoolSlug}/queries`} className="flex flex-wrap items-center gap-2.5 p-4 sm:px-5">
          {status !== "ALL" && <input type="hidden" name="status" value={status} />}
          <div className="w-full sm:w-auto"><WorkspaceFilterSelect key={`priority:${priority}`} name="priority" label="Filter by priority" defaultValue={priority} className="h-10 w-full rounded-xl bg-card px-2.5 text-xs sm:h-9 sm:w-auto" options={[{id:"ALL",name:"All priorities"},{id:"URGENT",name:"Urgent"},{id:"HIGH",name:"High"},{id:"NORMAL",name:"Normal"},{id:"LOW",name:"Low"}]}/></div>
          <div className="w-full sm:w-auto"><WorkspaceFilterSelect
            key={`source:${source}`}
            name="source"
            label="Filter by source"
            defaultValue={source}
            className="h-10 w-full rounded-xl bg-card px-2.5 text-xs sm:h-9 sm:w-auto"
            options={[
              { id: "ALL", name: "All sources" },
              ...Array.from(
                new Set([
                  "PARENT_QR",
                  ...sources
                    .filter((item) => item.source !== "ALL")
                    .map((item) => item.source),
                ]),
              ).map((value) => ({
                id: value,
                name:
                  value === "PARENT_QR"
                    ? "Parent QR"
                    : value
                        .toLowerCase()
                        .split("_")
                        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
                        .join(" "),
              })),
            ]}
          /></div>
          <label className="flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-input bg-card px-3 text-xs font-semibold shadow-xs sm:h-9"><Checkbox name="unread" value="1" defaultChecked={unreadOnly} /> Unread only</label>
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={q} maxLength={100} aria-label="Search queries" placeholder="Ticket, subject, student, admission no or parent" className="h-10 rounded-xl bg-card pl-8.5 text-xs sm:h-9"/>
          </div>
          <div className="flex gap-2"><Button type="submit" size="sm" className="h-10 rounded-xl px-4 text-xs sm:h-9"><Search className="size-3.5" />Search</Button><Button asChild size="sm" variant="outline" className="h-10 rounded-xl px-3.5 text-xs sm:h-9"><Link href={`/${schoolSlug}/queries`}>Reset</Link></Button></div>
        </form>

        <div className="flex flex-wrap gap-2 border-t border-border/60 bg-muted/15 px-4 py-2.5 sm:px-5">
          {filters.map((item) => (
            <Link key={item.value} href={listHref(schoolSlug, item.value, q, 1, priority, source, unreadOnly)} aria-current={status === item.value ? "page" : undefined} className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${status === item.value ? "border-primary bg-primary text-primary-foreground shadow-xs" : "border-border/80 bg-card text-foreground/80 hover:border-primary/35 hover:text-primary"}`}>
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Inbox className="size-4" /></div>
            <div><h2 className="text-sm font-bold">Query inbox</h2><p className="mt-0.5 text-xs text-muted-foreground">Newest activity appears first.</p></div>
          </div>
          <span className="rounded-full border border-border/70 bg-muted/40 px-3 py-1 text-xs font-bold">{total} {total === 1 ? "query" : "queries"}</span>
        </div>

        {tickets.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center px-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Inbox className="size-6" /></div>
            <h3 className="mt-4 font-bold">No queries match this view</h3>
            <p className="mt-1 text-sm text-muted-foreground">Change the filters or wait for a new support request.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {tickets.map((ticket) => {
              const creator = [ticket.createdBy?.firstName, ticket.createdBy?.lastName].filter(Boolean).join(" ");
              const requester = ticket.parentName || creator || "School user";
              const unread = !ticket.reads[0] || ticket.updatedAt > ticket.reads[0].readAt;
              return (
                <Link key={ticket.id} href={`/${schoolSlug}/queries/${ticket.id}`} className="group flex flex-col gap-4 p-5 transition hover:bg-primary/[0.025] sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 gap-4">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground transition group-hover:bg-primary/10 group-hover:text-primary"><UserRound className="size-5" /></div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                        <span className="font-bold text-primary">{ticket.ticketNo}</span>
                        {unread && <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-rose-700"><span className="size-1.5 rounded-full bg-rose-500" />Unread</span>}
                        <span>·</span><span>{ticket.type.replaceAll("_", " ")}</span><span>·</span><span>{formatSchoolDate(ticket.createdAt)}</span>
                      </div>
                      <h3 className="mt-1.5 truncate font-bold text-foreground">{ticket.subject}</h3>
                      <p className="mt-1 truncate text-sm text-muted-foreground">{ticket.student?.fullName || requester}{ticket.student?.admissionNo ? ` · ${ticket.student.admissionNo}` : ""} · {ticket.source.replaceAll("_", " ")}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pl-[3.75rem] sm:pl-0">
                    <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide ${ticket.priority === "URGENT" ? "bg-rose-50 text-rose-700" : ticket.priority === "HIGH" ? "bg-amber-50 text-amber-700" : "bg-muted text-muted-foreground"}`}>{ticket.priority}</span>
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">{ticket.status.replaceAll("_", " ")}</span>
                    <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {totalPages > 1 && (
        <nav aria-label="Query pages" className="flex items-center justify-between rounded-2xl border border-border/70 bg-card px-4 py-3 text-sm shadow-sm">
          {page > 1 ? <Button asChild variant="outline"><Link href={listHref(schoolSlug, status, q, page - 1, priority, source, unreadOnly)}>Previous</Link></Button> : <span />}
          <span className="font-medium text-muted-foreground">Page {page} of {totalPages}</span>
          {page < totalPages ? <Button asChild variant="outline"><Link href={listHref(schoolSlug, status, q, page + 1, priority, source, unreadOnly)}>Next</Link></Button> : <span />}
        </nav>
      )}
    </PageContainer>
  );
}

function QueryMetric({ icon: Icon, label, value, tone }: { icon: typeof CircleDot; label: string; value: number; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-3.5 py-3 shadow-xs">
      <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ${tone}`}>
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-black leading-tight tabular-nums text-foreground">{value}</p>
        <p className="truncate text-[11px] font-medium text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
