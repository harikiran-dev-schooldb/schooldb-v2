import Link from "next/link";
import { connection } from "next/server";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AdmissionPanel,
  AdmissionSelect,
} from "@/features/admissions/AdmissionWorkspaceUI";
import { getAdmissionsPipelineData } from "@/features/admissions/admission.service";
import { admissionWorkspaceOptions } from "@/features/admissions/workspace.service";
import { seatSummary } from "@/features/admissions/pipeline-policy";
import { requireRole } from "@/lib/auth";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";
import { AdmissionMetric } from "@/features/admissions/AdmissionSurface";
import { ArrowRight, CircleCheckBig, ClockAlert, FileStack, Inbox } from "lucide-react";
export default async function PipelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ year?: string; classId?: string }>;
}) {
  await connection();
  const { schoolSlug } = await params;
  const query = await searchParams;
  const actor = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"],
    schoolSlug,
  );
  const admin = ["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role);
  const { years, classes } = await admissionWorkspaceOptions(actor.schoolId);
  const year = years.find((y) => y.id === query.year) ?? years[0];
  const classId = classes.some((c) => c.id === query.classId)
    ? query.classId
    : undefined;
  const root = "/" + schoolSlug + "/admissions";
  const href = (path: string, extra: Record<string, string> = {}) =>
    root +
    path +
    "?" +
    new URLSearchParams({
      year: year?.id ?? "",
      ...(classId ? { classId } : {}),
      ...extra,
    }).toString();
  const now = new Date();
  const { columns, openEnquiries, groups, dueTasks } =
    await getAdmissionsPipelineData({
      schoolId: actor.schoolId,
      academicYearId: year?.id ?? "",
      classId,
      admin,
      actorMemberId: actor.id,
      now,
    });
  const pipelineTotal = columns.reduce(
    (sum, column) => sum + (column.count ?? column.items.length),
    0,
  );
  const converted =
    columns.find((column) => column.status === "CONVERTED")?.count ??
    columns.find((column) => column.status === "CONVERTED")?.items.length ??
    0;
  return (
    <PageContainer>
      <PageHeader
        title="Smart Admissions"
        description="Applications, seats and next actions."
        actions={
          <>
            <form className="flex flex-wrap items-center gap-2">
              <AdmissionSelect
                key={year?.id ?? "none"}
                name="year"
                label="Academic year"
                defaultValue={year?.id ?? ""}
                options={years}
                className="h-9 w-full rounded-xl bg-card text-xs sm:w-auto"
              />
              <AdmissionSelect
                key={classId ?? "all"}
                name="classId"
                label="Class"
                defaultValue={classId ?? ""}
                options={[{ id: "", name: "All classes" }, ...classes]}
                className="h-9 w-full rounded-xl bg-card text-xs sm:w-auto"
              />
              <Button type="submit" size="sm" className="h-9 rounded-xl px-4 text-xs font-semibold">
                Apply
              </Button>
            </form>
            <Button asChild size="sm" variant="outline" className="h-9 rounded-xl bg-card text-xs">
              <Link href={href("")}>Application register</Link>
            </Button>
          </>
        }
      />
      {!year ? (
        <p>No admissions year enabled.</p>
      ) : (
        <>
          <section
            aria-label="Pipeline summary"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <AdmissionMetric
              icon={FileStack}
              label="In pipeline"
              value={pipelineTotal}
              helper={
                admin
                  ? "Applications across every stage"
                  : "Applications in stage previews"
              }
            />
            <AdmissionMetric
              icon={Inbox}
              label="Open enquiries"
              value={openEnquiries ?? "—"}
              helper="Parents awaiting progression"
            />
            <AdmissionMetric
              icon={ClockAlert}
              label="Due follow-ups"
              value={dueTasks.length}
              helper="Up to 10 open tasks due now"
              tone={dueTasks.length ? "warning" : "success"}
            />
            <AdmissionMetric
              icon={CircleCheckBig}
              label="Converted"
              value={converted}
              helper={
                admin
                  ? "Applicants enrolled as students"
                  : "Converted applications in preview"
              }
              tone="success"
            />
          </section>
          <AdmissionPanel
            title="Intake & overdue follow-ups"
            description="Open the original record to complete actions."
            action={
              <Button asChild size="sm" variant="outline">
                <Link
                  href={href("/intake", {
                    view: "follow-ups",
                    taskFilter: "overdue",
                  })}
                >
                  Follow-up queue
                </Link>
              </Button>
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button asChild size="sm" variant="outline" className="h-8 rounded-xl bg-card text-xs">
                  <Link href={href("/intake", { state: "OPEN" })}>
                    Open enquiries
                    {openEnquiries !== null ? " · " + openEnquiries : ""}
                  </Link>
                </Button>
                {dueTasks.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No overdue follow-ups in this preview.
                  </p>
                )}
              </div>
            </div>
            {dueTasks.length > 0 && (
              <div className="divide-y">
                {dueTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <strong>
                        {t.application?.studentName ??
                          t.enquiry?.studentName ??
                          "Follow-up"}
                      </strong>
                      <p className="text-xs text-muted-foreground">
                        {t.assignedName} · {formatSchoolDateTimeMedium(t.dueAt)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-8 rounded-lg bg-card text-xs">
                      <Link
                        href={
                          t.application
                            ? href("", { search: t.application.applicationNo })
                            : href("/intake", {
                                view: "follow-ups",
                                taskFilter: "overdue",
                              })
                        }
                      >
                        Open
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </AdmissionPanel>
          <section
            aria-label="Application pipeline"
            className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
          >
            {columns.map((col, index) => (
              <section
                key={col.status}
                className="premium-card flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs"
              >
                <header className="flex items-center justify-between gap-2 border-b border-border/60 bg-card px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-md bg-primary/10 text-[11px] font-black text-primary ring-1 ring-primary/15">
                      {index + 1}
                    </span>
                    <h2 className="text-sm font-bold text-foreground">{col.label}</h2>
                  </div>
                  {col.count !== null && (
                    <Badge variant={col.count > 0 ? "default" : "secondary"} className="rounded-full text-[10px] tabular-nums">
                      {col.count}
                    </Badge>
                  )}
                </header>
                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    {col.items.length === 0 && (
                      <div className="rounded-xl border border-dashed border-border/80 bg-card px-4 py-5 text-center text-xs text-muted-foreground">
                        No applications
                      </div>
                    )}
                    <div className="space-y-2">
                      {col.items.map((item) => (
                        <Link
                          key={item.id}
                          href={href("", {
                            status: col.status,
                            search: item.applicationNo,
                          })}
                          className="group block rounded-xl border border-l-2 border-border/80 border-l-primary bg-card p-3 shadow-xs transition hover:border-primary/40 hover:shadow-sm"
                        >
                          <p className="break-words text-sm font-bold text-foreground group-hover:text-primary">
                            {item.studentName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {item.applicationNo} · {item.applyingClass.name}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1">
                            <span className="rounded-md border border-border/80 bg-card px-1.5 py-0.5 text-[10px] font-medium text-foreground/75">
                              Entrance: {item.entranceStage.replaceAll("_", " ")}
                            </span>
                            <span className="rounded-md border border-border/80 bg-card px-1.5 py-0.5 text-[10px] font-medium text-foreground/75">
                              Interview: {item.interviewStage.replaceAll("_", " ")}
                            </span>
                          </div>
                          {item.contactTasks[0] && (
                            <p className="mt-1.5 rounded-lg bg-amber-500/10 px-2 py-1 text-[11px] text-muted-foreground">
                              Follow-up: {item.contactTasks[0].assignedName} ·{" "}
                              {formatSchoolDateTimeMedium(item.contactTasks[0].dueAt)}
                            </p>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="mt-2.5 h-8 w-full rounded-lg text-xs font-semibold text-muted-foreground hover:text-primary"
                  >
                    <Link href={href("", { status: col.status })}>
                      View all {col.label.toLowerCase()}
                      {col.count !== null && col.count > col.items.length
                        ? ` (${col.count})`
                        : ""}
                    </Link>
                  </Button>
                </div>
              </section>
            ))}
            {columns.length === 7 && (
              <section className="flex min-w-0 flex-col justify-between rounded-2xl border border-dashed border-primary/25 bg-primary/[0.03] p-4">
                <div>
                  <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
                    <CircleCheckBig className="size-4" />
                  </span>
                  <h2 className="mt-3 text-sm font-bold text-foreground">Pipeline shortcuts</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Jump directly to seat targets, analytics, or pending enquiries.
                  </p>
                </div>
                <div className="mt-4 flex flex-col gap-1.5">
                  {admin ? (
                    <>
                      <Button asChild size="sm" variant="outline" className="h-8 justify-between rounded-lg bg-card text-xs">
                        <Link href={href("/planning")}>Seat capacity <ArrowRight className="size-3.5" /></Link>
                      </Button>
                      <Button asChild size="sm" variant="outline" className="h-8 justify-between rounded-lg bg-card text-xs">
                        <Link href={href("/analytics")}>Admissions analytics <ArrowRight className="size-3.5" /></Link>
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button asChild size="sm" variant="outline" className="h-8 justify-between rounded-lg bg-card text-xs">
                        <Link href={href("/intake")}>Enquiries &amp; follow-ups <ArrowRight className="size-3.5" /></Link>
                      </Button>
                      <Button asChild size="sm" variant="outline" className="h-8 justify-between rounded-lg bg-card text-xs">
                        <Link href={href("/reviews")}>Entrance &amp; interviews <ArrowRight className="size-3.5" /></Link>
                      </Button>
                    </>
                  )}
                </div>
              </section>
            )}
          </section>
          {admin && (
            <AdmissionPanel
              title="Class seat commitments"
              description="Approved applications are reserved; admitted applications are converted. Targets do not include promotions or existing students."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href={href("/planning")}>Seat planning</Link>
                </Button>
              }
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {classes
                  .filter((c) => !classId || c.id === classId)
                  .map((c) => {
                    const rows = groups.filter(
                      (g) => g.applyingClassId === c.id,
                    );
                    const reserved =
                      rows.find((g) => g.status === "APPROVED")?._count._all ??
                      0;
                    const admitted =
                      rows.find((g) => g.status === "CONVERTED")?._count._all ??
                      0;
                    const plan = year.planning[c.id];
                    const s = seatSummary(
                      plan?.seatCapacity,
                      reserved,
                      admitted,
                    );
                    return (
                      <div key={c.id} className="rounded-xl border p-3">
                        <strong>{c.name}</strong>
                        <p className="text-sm">
                          Target: {plan?.seatCapacity ?? "Not configured"} ·
                          Reserved: {reserved} · Admitted: {admitted}
                        </p>
                        <p className="mt-1 text-sm font-semibold">
                          Available: {s.available ?? "—"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {plan?.enforceCapacity
                            ? "Limit enforced"
                            : "Planning only"}
                        </p>
                      </div>
                    );
                  })}
              </div>
            </AdmissionPanel>
          )}
        </>
      )}
    </PageContainer>
  );
}
