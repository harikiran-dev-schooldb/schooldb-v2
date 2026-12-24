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
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { requireMembership } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";
import {
  ADMISSION_APPROVAL,
  canDecideApproval,
  isGovernanceAdmin,
} from "@/features/governance/policy";
import {
  saveGovernancePolicy,
  decideGovernanceRequest,
} from "@/features/governance/actions";

const control = "h-10 w-full rounded-xl border bg-background px-3 text-sm";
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
  const scope = {
    schoolId: actor.schoolId,
    kind: ADMISSION_APPROVAL,
    ...(admin ? {} : { makerUserId: actor.userId }),
  };
  const where = { ...scope, status };
  const [
    policy,
    requests,
    total,
    pending,
    overdue,
    approved,
    rejected,
    checkers,
  ] = await Promise.all([
    prisma.governancePolicy.findUnique({
      where: {
        schoolId_kind: { schoolId: actor.schoolId, kind: ADMISSION_APPROVAL },
      },
    }),
    prisma.governanceRequest.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * 25,
      take: 25,
    }),
    prisma.governanceRequest.count({ where }),
    prisma.governanceRequest.count({ where: { ...scope, status: "PENDING" } }),
    prisma.governanceRequest.count({
      where: { ...scope, status: "PENDING", dueAt: { lt: now } },
    }),
    prisma.governanceRequest.count({ where: { ...scope, status: "APPROVED" } }),
    prisma.governanceRequest.count({ where: { ...scope, status: "REJECTED" } }),
    admin
      ? prisma.membership.findMany({
          where: {
            schoolId: actor.schoolId,
            isActive: true,
            role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
          },
          select: {
            userId: true,
            designation: true,
            user: { select: { firstName: true, lastName: true } },
          },
          orderBy: { userId: "asc" },
        })
      : Promise.resolve([]),
  ]);
  const save = saveGovernancePolicy.bind(null, schoolSlug);
  const decide = decideGovernanceRequest.bind(null, schoolSlug);
  const base = `/${schoolSlug}/admissions/governance`;
  const metrics = [
    {
      label: "Pending decisions",
      value: pending,
      detail: "Awaiting a checker",
      icon: Clock3,
      tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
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
      <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, detail, icon: Icon, tone }) => (
          <article
            key={label}
            className="premium-card rounded-2xl border border-border/60 p-4 transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div
              className={`grid size-10 place-items-center rounded-xl ${tone}`}
            >
              <Icon className="size-5" />
            </div>
            <p className="mt-4 text-2xl font-black tracking-tight">{value}</p>
            <p className="mt-1 text-xs font-bold">{label}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>
          </article>
        ))}
      </section>
      {admin && (
        <form
          action={save}
          className="premium-card mt-6 space-y-5 rounded-3xl border border-border/60 p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Settings2 className="size-5" />
            </div>
            <div>
              <h2 className="font-bold">School approval policy</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Set the checker and response window for admission approvals.
              </p>
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            <input
              name="enabled"
              type="checkbox"
              defaultChecked={policy?.enabled ?? false}
            />{" "}
            Require independent approval
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm font-medium">
              Checker
              <select
                name="checkerUserId"
                className={control}
                defaultValue={policy?.checkerUserId ?? ""}
              >
                <option value="">Any different school administrator</option>
                {checkers.map((item) => (
                  <option key={item.userId} value={item.userId}>
                    {[item.user.firstName, item.user.lastName]
                      .filter(Boolean)
                      .join(" ") ||
                      item.designation ||
                      "Administrator"}
                    {item.designation ? " · " + item.designation : ""}
                  </option>
                ))}
                {policy?.checkerUserId &&
                  !checkers.some(
                    (item) => item.userId === policy.checkerUserId,
                  ) && (
                    <option value={policy.checkerUserId}>
                      Inactive checker (change required)
                    </option>
                  )}
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium">
              Escalate after (hours)
              <Input
                name="dueHours"
                type="number"
                min={1}
                max={168}
                required
                defaultValue={policy?.dueHours ?? 24}
              />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            The maker cannot approve their own request. Resolve pending requests
            before changing policy. Choose a second active account to avoid
            blocked approvals.
          </p>
          <Button type="submit">
            Save policy
            <ArrowRight className="size-4" />
          </Button>
        </form>
      )}
      <section className="premium-card mt-6 rounded-3xl border border-border/60 p-5 sm:p-6">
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
                className="space-y-4 rounded-2xl border border-border/70 bg-background/70 p-4 shadow-sm sm:p-5"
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
