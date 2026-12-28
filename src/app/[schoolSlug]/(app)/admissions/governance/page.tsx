import Link from "next/link";
import {
  ArrowRight,
  Clock3,
  ShieldCheck,
  ClipboardCheck,
  AlertTriangle,
  Settings2,
  Inbox,
  UserCheck,
} from "lucide-react";
import { FormSelect } from "@/components/common/forms/FormSelect";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { requireMembership } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { notFound } from "next/navigation";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";
import {
  canDecideApproval,
  isGovernanceAdmin,
} from "@/features/governance/policy";
import { getGovernancePageData } from "@/features/governance/service";
import {
  saveGovernancePolicy,
  decideGovernanceRequest,
} from "@/features/governance/actions";

export default async function GovernancePage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{
    status?: string;
    notice?: string;
    error?: string;
    page?: string;
  }>;
}) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  if (
    !["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"].includes(actor.role) ||
    !isRouteAllowed(actor.school, "admissions") ||
    !hasModuleAccess(actor, "ADMISSIONS", "MANAGE")
  )
    notFound();
  const admin = isGovernanceAdmin(actor.role);
  const query = await searchParams;
  const status = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"].includes(
    query.status ?? "",
  )
    ? query.status!
    : "PENDING";
  const page = Math.min(
    10000,
    Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1),
  );
  const now = new Date();
  const {
    policy,
    requests,
    total,
    pending,
    overdue,
    approved,
    rejected,
    checkers,
  } = await getGovernancePageData({
    schoolId: actor.schoolId,
    actorUserId: actor.userId,
    admin,
    status,
    page,
    pageSize: 25,
    now,
  });
  const save = saveGovernancePolicy.bind(null, schoolSlug);
  const decide = decideGovernanceRequest.bind(null, schoolSlug);
  const base = `/${schoolSlug}/admissions/governance`;
  const metrics = [
    {
      label: "Pending decisions",
      value: pending,
      detail: "Awaiting a checker",
      icon: Clock3,
      tone: "bg-primary/10 text-primary",
    },
    {
      label: "Overdue",
      value: overdue,
      detail: "Past the policy window",
      icon: AlertTriangle,
      tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    },
    {
      label: "Approved",
      value: approved,
      detail: "Completed approvals",
      icon: ShieldCheck,
      tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    },
    {
      label: "Rejected",
      value: rejected,
      detail: "Returned requests",
      icon: ClipboardCheck,
      tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    },
  ];
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Maker–checker governance"
        title={admin ? "Principal Governance Centre" : "My Approval Requests"}
        description="Independent admission decisions · School-scoped approval history"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={policy?.enabled ? "success" : "outline"}>
              {policy?.enabled
                ? "Independent approval enabled"
                : "Standard approval workflow"}
            </Badge>
            <Button asChild variant="outline" size="sm">
              <Link href={`/${schoolSlug}/admissions`}>
                Open applications
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        }
      />
      {typeof query.error === "string" && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <p>{query.error.slice(0, 500)}</p>
        </div>
      )}
      {typeof query.notice === "string" && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <ShieldCheck className="mt-0.5 size-5 shrink-0" />
          <p>{query.notice.slice(0, 500)}</p>
        </div>
      )}
      <section className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, detail, icon: Icon, tone }) => (
          <article
            key={label}
            className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-3.5 py-3 shadow-xs"
          >
            <div
              className={`grid size-9 shrink-0 place-items-center rounded-xl ring-1 ring-current/15 ${tone}`}
            >
              <Icon className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-black leading-tight tracking-tight tabular-nums text-foreground">{value}</p>
              <p className="truncate text-[11px] font-medium text-muted-foreground" title={detail}>{label}</p>
            </div>
          </article>
        ))}
      </section>
      {admin && (
        <form
          action={save}
          className="premium-card space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <Settings2 className="size-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">School approval policy</h2>
                <p className="text-xs text-muted-foreground">
                  Set the checker and response window for admission approvals.
                </p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border/70 bg-muted/15 px-3 py-1.5 text-xs font-semibold text-foreground">
              <Checkbox
                name="enabled"
                defaultChecked={policy?.enabled ?? false}
              />
              Require independent approval
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full space-y-1 sm:w-auto sm:min-w-[260px]">
              <span className="block text-[11px] font-semibold text-muted-foreground">Checker</span>
              <FormSelect
                name="checkerUserId"
                ariaLabel="Checker"
                defaultValue={policy?.checkerUserId ?? ""}
                triggerClassName="h-9 w-full bg-card text-xs sm:h-9 sm:w-auto sm:min-w-[260px]"
                options={[
                  { value: "", label: "Any different school administrator" },
                  ...checkers.map((item) => ({
                    value: item.userId,
                    label: `${[item.user.firstName, item.user.lastName].filter(Boolean).join(" ") || item.designation || "Administrator"}${item.designation ? " · " + item.designation : ""}`,
                  })),
                  ...(policy?.checkerUserId && !checkers.some((item) => item.userId === policy.checkerUserId)
                    ? [{ value: policy.checkerUserId, label: "Inactive checker (change required)" }]
                    : []),
                ]}
              />
            </div>
            <label className="w-full space-y-1 sm:w-36">
              <span className="block text-[11px] font-semibold text-muted-foreground">Escalate after (hours)</span>
              <Input
                name="dueHours"
                type="number"
                min={1}
                max={168}
                required
                defaultValue={policy?.dueHours ?? 24}
                className="h-9 rounded-xl bg-card text-xs tabular-nums"
              />
            </label>
            <Button type="submit" size="sm" className="h-9 rounded-xl px-4 text-xs font-semibold">
              Save policy
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            The maker cannot approve their own request. Resolve pending requests before changing policy. Choose a second active account to avoid blocked approvals.
          </p>
        </form>
      )}
      <section className="premium-card rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Inbox className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Requests and decisions</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {total} matching records · Page {page}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {["PENDING", "APPROVED", "REJECTED", "CANCELLED"].map((item) => (
              <Button
                key={item}
                asChild
                size="sm"
                variant={status === item ? "default" : "outline"}
              >
                <Link href={base + "?status=" + item}>
                  {item.charAt(0) + item.slice(1).toLowerCase()}
                </Link>
              </Button>
            ))}
          </div>
        </div>
        <div className="mt-5 space-y-3">
          {requests.length === 0 && (
            <div className="grid place-items-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-5 py-12 text-center">
              <div className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
                <Inbox className="size-5" />
              </div>
              <p className="mt-4 font-semibold">No requests match this view</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try another decision status or return to applications.
              </p>
            </div>
          )}
          {requests.map((item) => {
            const canDecide = canDecideApproval({
              actorUserId: actor.userId,
              actorRole: actor.role,
              ...item,
            });
            const canCancel =
              item.status === "PENDING" &&
              (admin || item.makerUserId === actor.userId);
            return (
              <article
                key={item.id}
                className="space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{item.entityLabel}</p>
                    <p className="text-sm text-muted-foreground">
                      Submitted by {item.makerName} ·{" "}
                      {formatSchoolDateTimeMedium(item.createdAt)} IST
                    </p>
                  </div>
                  <Badge
                    variant={
                      item.status === "PENDING" && item.dueAt < now
                        ? "destructive"
                        : "outline"
                    }
                  >
                    {item.status === "PENDING" && item.dueAt < now
                      ? "OVERDUE"
                      : item.status}
                  </Badge>
                </div>
                <p className="flex items-center gap-2 text-sm">
                  <Clock3 className="size-4 text-muted-foreground" />
                  Due {formatSchoolDateTimeMedium(item.dueAt)} IST
                </p>
                {item.requestNote && (
                  <p className="whitespace-pre-wrap break-words rounded-lg bg-muted/40 p-3 text-sm">
                    {item.requestNote}
                  </p>
                )}
                {item.decisionName && (
                  <p className="flex items-start gap-2 rounded-xl bg-muted/40 p-3 text-sm">
                    <UserCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span>
                      Decision by {item.decisionName} ·{" "}
                      {item.decidedAt
                        ? formatSchoolDateTimeMedium(item.decidedAt)
                        : ""}{" "}
                      IST · {item.decisionNote}
                    </span>
                  </p>
                )}
                {item.status === "PENDING" && (canDecide || canCancel) && (
                  <form action={decide} className="space-y-2">
                    <input type="hidden" name="id" value={item.id} />
                    <Input
                      name="note"
                      placeholder="Decision reason (required)"
                      required
                      maxLength={500}
                    />
                    <div className="flex flex-wrap gap-2">
                      {canDecide && (
                        <>
                          <Button
                            name="decision"
                            value="APPROVED"
                            type="submit"
                          >
                            Approve
                          </Button>
                          <Button
                            name="decision"
                            value="REJECTED"
                            type="submit"
                            variant="outline"
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {canCancel && (
                        <Button
                          name="decision"
                          value="CANCELLED"
                          type="submit"
                          variant="outline"
                        >
                          Cancel request
                        </Button>
                      )}
                    </div>
                  </form>
                )}
                {item.status === "PENDING" && !canDecide && !canCancel && (
                  <p className="text-xs text-muted-foreground">
                    Awaiting assigned checker.
                  </p>
                )}
              </article>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          {page > 1 && (
            <Button asChild variant="outline">
              <Link href={base + "?status=" + status + "&page=" + (page - 1)}>
                Previous
              </Link>
            </Button>
          )}
          {page * 25 < total && (
            <Button asChild variant="outline">
              <Link href={base + "?status=" + status + "&page=" + (page + 1)}>
                Next
              </Link>
            </Button>
          )}
        </div>
      </section>
    </PageContainer>
  );
}
