import Link from "next/link";
import {
  FileBadge2,
  Printer,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CancelCertificateButton } from "@/features/students/components/certificates/CancelCertificateButton";
import { CertificateRegisterFilters } from "@/features/students/components/certificates/CertificateRegisterFilters";
import { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth";
import { formatSchoolDateTimeMedium } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";

type Props = {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{
    q?: string;
    status?: string;
    type?: string;
    classId?: string;
    sectionId?: string;
    page?: string;
    pageSize?: string;
  }>;
};

const typeLabel = { BONAFIDE: "Bonafide", STUDY: "Study", TRANSFER: "Transfer" } as const;
const typeSlug = { BONAFIDE: "bonafide", STUDY: "study", TRANSFER: "transfer" } as const;

export default async function CertificateRegisterPage({ params, searchParams }: Props) {
  const [{ schoolSlug }, filters] = await Promise.all([params, searchParams]);
  const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const q = filters.q?.trim() || "";
  const status =
    filters.status === "CANCELLED"
      ? "CANCELLED"
      : filters.status === "ISSUED"
        ? "ISSUED"
        : undefined;
  const type = ["BONAFIDE", "STUDY", "TRANSFER"].includes(filters.type || "")
    ? (filters.type as "BONAFIDE" | "STUDY" | "TRANSFER")
    : undefined;
  const classId = filters.classId || "";
  const sectionId = filters.sectionId || "";
  const requestedPage = Math.max(1, Number.parseInt(filters.page || "1", 10) || 1);
  const rawPageSize = Number.parseInt(filters.pageSize || "15", 10) || 15;
  const pageSize = [10, 15, 25, 50].includes(rawPageSize) ? rawPageSize : 15;

  const where: Prisma.CertificateIssueWhereInput = {
    schoolId: tenant.schoolId,
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
    ...((classId || sectionId) && {
      student: {
        enrollments: {
          some: {
            active: true,
            ...(classId && { classId }),
            ...(sectionId && { sectionId }),
          },
        },
      },
    }),
    ...(q
      ? {
          OR: [
            { certificateNo: { contains: q, mode: "insensitive" } },
            { student: { fullName: { contains: q, mode: "insensitive" } } },
            { student: { admissionNo: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [filteredCount, total, active, cancelled] = await Promise.all([
    prisma.certificateIssue.count({ where }),
    prisma.certificateIssue.count({ where: { schoolId: tenant.schoolId } }),
    prisma.certificateIssue.count({ where: { schoolId: tenant.schoolId, status: "ISSUED" } }),
    prisma.certificateIssue.count({ where: { schoolId: tenant.schoolId, status: "CANCELLED" } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCount / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const issues = await prisma.certificateIssue.findMany({
    where,
    orderBy: { issuedAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      certificateNo: true,
      type: true,
      status: true,
      purpose: true,
      issuedAt: true,
      issuedByName: true,
      printCount: true,
      cancellationNote: true,
      student: { select: { id: true, fullName: true, admissionNo: true } },
    },
  });

  function buildHref(nextPage: number, nextPageSize?: number) {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (status) query.set("status", status);
    if (type) query.set("type", type);
    if (classId) query.set("classId", classId);
    if (sectionId) query.set("sectionId", sectionId);
    if (nextPage > 1) query.set("page", String(nextPage));
    const size = nextPageSize ?? pageSize;
    if (size !== 15) query.set("pageSize", String(size));
    const qs = query.toString();
    return `/${schoolSlug}/certificates${qs ? `?${qs}` : ""}`;
  }

  return (
    <PageContainer>
      <PageHeader
        title="Certificate Issue Register"
        description="A permanent audit trail for every official certificate issued by the school."
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <Stat
          icon={FileBadge2}
          label="All issued records"
          value={total}
          tone="indigo"
        />
        <Stat
          icon={ShieldCheck}
          label="Active certificates"
          value={active}
          tone="emerald"
        />
        <Stat
          icon={XCircle}
          label="Cancelled records"
          value={cancelled}
          tone="rose"
        />
      </section>

      <div className="mt-4">
        <CertificateRegisterFilters
          initialQuery={q}
          initialType={type || ""}
          initialStatus={status || ""}
          initialClassId={classId}
          initialSectionId={sectionId}
        />
      </div>

      <section className="mt-5 overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b bg-muted/20 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FileBadge2 className="size-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold">Issued Certificates</h2>
          </div>
          <span className="rounded-full border bg-background px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
            {filteredCount} {filteredCount === 1 ? "record" : "records"}
          </span>
        </div>

        {issues.length ? (
          <>
            <div className="divide-y">
              {issues.map((issue) => (
                <article
                  key={issue.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-muted/25 lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={issue.status === "ISSUED" ? "success" : "outline"}>
                        {issue.status}
                      </Badge>
                      <Badge variant="outline">{typeLabel[issue.type]}</Badge>
                      <span className="rounded-md bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                        {issue.certificateNo}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold">
                      {issue.student.fullName || "Student"}{" "}
                      <span className="font-mono text-xs font-normal text-muted-foreground">
                        ({issue.student.admissionNo})
                      </span>
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Issued {formatSchoolDateTimeMedium(issue.issuedAt)} by {issue.issuedByName} ·{" "}
                      {issue.printCount} print{issue.printCount === 1 ? "" : "s"}
                    </p>
                    {issue.purpose ? (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Purpose: {issue.purpose}
                      </p>
                    ) : null}
                    {issue.cancellationNote ? (
                      <p className="mt-1.5 text-xs text-destructive">
                        Cancelled: {issue.cancellationNote}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 gap-2">
                    {issue.status === "ISSUED" ? (
                      <>
                        <Button asChild size="sm" variant="outline">
                          <Link
                            href={`/${schoolSlug}/students/${issue.student.id}/certificates/${typeSlug[issue.type]}?issueId=${issue.id}`}
                          >
                            <Printer className="size-3.5" /> Open / reprint
                          </Link>
                        </Button>
                        <CancelCertificateButton
                          id={issue.id}
                          certificateNo={issue.certificateNo}
                        />
                      </>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            <div className="border-t px-4 py-3">
              <PaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={filteredCount}
                itemLabel="certificates"
                pageSizeOptions={[10, 15, 25, 50]}
                buildHref={buildHref}
              />
            </div>
          </>
        ) : (
          <div className="p-12 text-center">
            <FileBadge2 className="mx-auto size-9 text-muted-foreground" />
            <p className="mt-3 font-semibold">No certificate records found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Issue a certificate from a student&apos;s Documents tab.
            </p>
          </div>
        )}
      </section>
    </PageContainer>
  );
}

const statTones = {
  indigo: {
    ring: "ring-indigo-500/15",
    icon: "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
    value: "text-foreground",
  },
  emerald: {
    ring: "ring-emerald-500/15",
    icon: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
    value: "text-emerald-600 dark:text-emerald-400",
  },
  rose: {
    ring: "ring-rose-500/15",
    icon: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
    value: "text-rose-600 dark:text-rose-400",
  },
} as const;

function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: keyof typeof statTones;
}) {
  const styles = statTones[tone];
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs ring-1 ${styles.ring}`}
    >
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
        <p className={`mt-1.5 text-2xl font-bold tabular-nums ${styles.value}`}>
          {value}
        </p>
      </div>
      <div
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${styles.icon}`}
      >
        <Icon className="size-5" />
      </div>
    </div>
  );
}
