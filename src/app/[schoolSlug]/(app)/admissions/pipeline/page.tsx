import Link from "next/link";
import { connection } from "next/server";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AdmissionPanel,
  AdmissionSelect,
} from "@/features/admissions/AdmissionWorkspaceUI";
import { admissionWorkspaceOptions } from "@/features/admissions/workspace.service";
import {
  PIPELINE_STAGES,
  seatSummary,
} from "@/features/admissions/pipeline-policy";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatSchoolDateTime } from "@/lib/date-time";
import { AdmissionMetric } from "@/features/admissions/AdmissionSurface";
import { CircleCheckBig, ClockAlert, FileStack, Inbox } from "lucide-react";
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
  const scope = {
    schoolId: actor.schoolId,
    academicYearId: year?.id ?? "",
    ...(classId ? { applyingClassId: classId } : {}),
  };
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
  const [columns, openEnquiries, groups, dueTasks] = await Promise.all([
    Promise.all(
      PIPELINE_STAGES.map(async (stage) => {
        const where = { ...scope, status: stage.status };
        const [count, items] = await Promise.all([
          admin
            ? prisma.admissionApplication.count({ where })
            : Promise.resolve(null),
          prisma.admissionApplication.findMany({
            where,
            orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
            take: 10,
            select: {
              id: true,
              applicationNo: true,
              studentName: true,
              applyingClass: { select: { name: true } },
              entranceStage: true,
              interviewStage: true,
              submittedAt: true,
              contactTasks: {
                where: { schoolId: actor.schoolId, completedAt: null },
                orderBy: { dueAt: "asc" },
                take: 1,
                select: { dueAt: true, assignedName: true },
              },
            },
          }),
        ]);
        return { ...stage, count, items };
      }),
    ),
    admin
      ? prisma.admissionEnquiry.count({
          where: {
            schoolId: actor.schoolId,
            academicYearId: year?.id ?? "",
            ...(classId ? { classId } : {}),
            state: "OPEN",
          },
        })
      : Promise.resolve(null),
    admin
      ? prisma.admissionApplication.groupBy({
          by: ["applyingClassId", "status"],
          where: scope,
          _count: { _all: true },
        })
      : Promise.resolve([]),
    prisma.admissionContactTask.findMany({
      where: {
        schoolId: actor.schoolId,
        completedAt: null,
        dueAt: { lte: now },
        ...(!admin ? { assignedMemberId: actor.id } : {}),
        OR: [
          {
            application: {
              ...scope,
              status: {
                in: [
                  "DRAFT",
                  "SUBMITTED",
                  "UNDER_REVIEW",
                  "WAITLISTED",
                  "APPROVED",
                ],
              },
            },
          },
          {
            enquiry: {
              schoolId: actor.schoolId,
              academicYearId: year?.id ?? "",
              ...(classId ? { classId } : {}),
              state: { in: ["OPEN", "LINKED"] },
            },
          },
        ],
      },
      orderBy: [{ dueAt: "asc" }, { id: "asc" }],
      take: 10,
      select: {
        id: true,
        assignedName: true,
        dueAt: true,
        application: { select: { studentName: true, applicationNo: true } },
        enquiry: { select: { studentName: true } },
      },
    }),
  ]);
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
                className="h-9 w-36"
              />
              <AdmissionSelect
                key={classId ?? "all"}
                name="classId"
                label="Class"
                defaultValue={classId ?? ""}
                options={[{ id: "", name: "All classes" }, ...classes]}
                className="h-9 w-36"
              />
              <Button type="submit" size="sm">
                Apply
              </Button>
            </form>
            <Button asChild size="sm" variant="outline">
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
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={href("/intake", { state: "OPEN" })}>
                  Open enquiries
                  {openEnquiries !== null ? " · " + openEnquiries : ""}
                </Link>
              </Button>
            </div>
            {dueTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No overdue follow-ups in this preview.
              </p>
            ) : (
              <div className="divide-y">
                {dueTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <strong>
                        {t.application?.studentName ??
                          t.enquiry?.studentName ??
                          "Follow-up"}
                      </strong>
                      <p className="text-xs text-muted-foreground">
                        {t.assignedName} · {formatSchoolDateTime(t.dueAt)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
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
            className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
          >
            {columns.map((col, index) => (
              <section
                key={col.status}
                className="premium-card min-w-0 overflow-hidden rounded-2xl"
              >
                <header className="flex items-center justify-between gap-2 border-b border-border/60 bg-gradient-to-r from-primary/[0.07] to-transparent p-4">
                  <div className="flex items-center gap-2">
                    <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-xs font-black text-primary">
                      {index + 1}
                    </span>
                    <h2 className="font-bold">{col.label}</h2>
                  </div>
                  {col.count !== null && (
                    <Badge variant="outline" className="bg-background/70">
                      {col.count}
                    </Badge>
                  )}
                </header>
                <div className="p-3">
                  {col.items.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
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
                        className="group block rounded-xl border border-border/60 bg-background/70 p-3 transition motion-safe:hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"
                      >
                        <p className="break-words text-sm font-semibold group-hover:text-primary">
                          {item.studentName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.applicationNo} · {item.applyingClass.name}
                        </p>
                        <p className="mt-2 text-xs">
                          Entrance: {item.entranceStage.replaceAll("_", " ")} ·
                          Interview: {item.interviewStage.replaceAll("_", " ")}
                        </p>
                        {item.contactTasks[0] && (
                          <p className="mt-1 rounded-lg bg-amber-500/10 p-2 text-xs text-muted-foreground">
                            Follow-up: {item.contactTasks[0].assignedName} ·{" "}
                            {formatSchoolDateTime(item.contactTasks[0].dueAt)}
                          </p>
                        )}
                      </Link>
                    ))}
                  </div>
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="mt-2 w-full"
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
