import Link from "next/link";
import { ArchiveRestore, ArrowLeft, ArrowRight, CircleDollarSign, FileClock, Info, UserRoundX } from "lucide-react";
import { CancellationSettlement } from "./CancellationSettlement";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/EmptyState";
import { prisma } from "@/lib/prisma";
import { formatSchoolDateTime } from "@/lib/date-time";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

function cancellationMetadata(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { feeIds: [] as string[], admissionNo: null as string | null, originalOutstanding: null as number | null };
  const record = value as Record<string, unknown>;
  const balance = record.cancellationBalance;
  const original = balance && typeof balance === "object" && !Array.isArray(balance) ? (balance as Record<string, unknown>).outstandingPaise : null;
  return {
    originalOutstanding: typeof original === "number" && Number.isSafeInteger(original) ? original / 100 : null,
    feeIds: Array.isArray(record.feeAssignmentIds) ? record.feeAssignmentIds.filter((id): id is string => typeof id === "string") : [],
    admissionNo: typeof record.admissionNoAtCancellation === "string" ? record.admissionNoAtCancellation : null,
  };
}

export async function CancelledAdmissionsRegister({ schoolId, schoolSlug, page, canViewFees, canViewStudents, canSettle }: { schoolId: string; schoolSlug: string; page: number; canViewFees: boolean; canViewStudents: boolean; canSettle: boolean }) {
  const pageSize = 20;
  const where = { schoolId, sourceType: "ADMISSION_CANCELLATION", type: "STATUS_CHANGED" as const };
  const [events, total] = await Promise.all([
    prisma.studentActivity.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, createdAt: true, description: true, metadata: true, enrollmentId: true, student: { select: { id: true, admissionNo: true, archivedAdmissionNo: true, fullName: true, status: true } }, enrollment: { select: { academicYear: { select: { name: true } }, class: { select: { name: true } }, section: { select: { name: true } } } }, performedBy: { select: { firstName: true, lastName: true } } },
    }),
    prisma.studentActivity.count({ where }),
  ]);
  const entries = events.map(event => ({ event, metadata: cancellationMetadata(event.metadata) }));
  const rows = await Promise.all(entries.map(async ({ event, metadata }) => {
    if (!canViewFees || !event.enrollmentId) return { event, metadata, amounts: null };
    const amounts = await prisma.studentFeeInstallment.aggregate({
      where: { studentFeeItem: { studentFee: { schoolId, studentEnrollmentId: event.enrollmentId, id: { in: metadata.feeIds } } } },
      _sum: { payableAmount: true, paidAmount: true },
    });
    const payable = Number(amounts._sum.payableAmount ?? 0);
    const paid = Number(amounts._sum.paidAmount ?? 0);
    return { event, metadata, amounts: { payable, paid, outstanding: Math.max(0, payable - paid) } };
  }));
  const href = `/${schoolSlug}/admissions?view=cancelled`;
  return <PageContainer>
    <PageHeader eyebrow="Admissions governance" title="Cancelled Admissions" description="Explicit cancellations, retained financial history, and controlled admission-number reuse." actions={<Button asChild variant="outline"><Link href={`/${schoolSlug}/admissions`}><ArrowLeft className="size-4" />Application register</Link></Button>} />
    <section className="premium-hero relative overflow-hidden rounded-3xl border border-primary/15 p-5 sm:p-6"><div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" /><div className="relative grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"><div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"><ArchiveRestore className="size-6" /></div><div><p className="section-label">Retained record</p><h2 className="mt-1 text-lg font-black tracking-tight">Cancellation history remains traceable</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">Inactive, dropped, or TC records are not included automatically. Reused admission numbers preserve the archived student identity, and every waiver requires an explicit authorized decision.</p></div><Badge variant="info" className="shrink-0">{total} records</Badge></div></section>
    <div className="flex items-start gap-3 rounded-2xl border border-blue-500/20 bg-blue-500/[0.06] p-4 text-sm"><Info className="mt-0.5 size-4 shrink-0 text-blue-700 dark:text-blue-300" /><p className="leading-6 text-muted-foreground"><span className="font-semibold text-foreground">Financial context:</span> current figures use recorded installment balances; “At cancellation” is the captured historical amount when available. Waiving a balance never changes retained payments or receipts.</p></div>
    <div className="premium-card overflow-hidden rounded-3xl border border-border/70"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-gradient-to-r from-primary/[0.05] to-transparent p-5"><div><p className="section-label">Historical register</p><h2 className="mt-1 text-lg font-black tracking-tight">Reviewed cancellations</h2></div><div className="flex gap-2"><Badge variant="outline"><FileClock className="size-3" />Page {page}</Badge>{canViewFees && <Badge variant="success"><CircleDollarSign className="size-3" />Finance visible</Badge>}</div></div>
      <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted/40"><tr>{["Admission number", "Student", "Class / year", "Cancelled", "Recorded by", "Reason and status", ...(canViewFees ? ["Payable", "Paid", "At cancellation", "Current balance"] : []), ...(canSettle ? ["Settlement"] : [])].map(label => <th scope="col" key={label} className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</th>)}</tr></thead>
        <tbody>{rows.map(({ event, metadata, amounts }) => <tr key={event.id} className="border-b align-top transition-colors last:border-0 hover:bg-muted/20">
          <td className="px-4 py-4 font-bold">{metadata.admissionNo ?? event.student.archivedAdmissionNo ?? event.student.admissionNo}{event.student.archivedAdmissionNo && <Badge variant="secondary" className="mt-2 block w-fit">Archived identity</Badge>}</td>
          <td className="px-4 py-4">{canViewStudents ? <Link className="font-semibold text-primary hover:underline" href={`/${schoolSlug}/students/${event.student.id}`}>{event.student.fullName ?? "Unnamed student"}</Link> : event.student.fullName ?? "Unnamed student"}</td>
          <td className="whitespace-nowrap px-4 py-4">{event.enrollment ? `${event.enrollment.class.name} / ${event.enrollment.section.name} · ${event.enrollment.academicYear.name}` : "Unavailable"}</td>
          <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{formatSchoolDateTime(event.createdAt)}</td>
          <td className="px-4 py-4">{[event.performedBy?.firstName, event.performedBy?.lastName].filter(Boolean).join(" ") || "Unavailable"}</td>
          <td className="min-w-56 px-4 py-4"><p className="leading-5">{event.description}</p><Badge variant="outline" className="mt-2">{event.student.status}</Badge></td>
          {canViewFees && <><td className="whitespace-nowrap px-4 py-4">{amounts ? money.format(amounts.payable) : "—"}</td><td className="whitespace-nowrap px-4 py-4 text-emerald-700 dark:text-emerald-300">{amounts ? money.format(amounts.paid) : "—"}</td><td className="whitespace-nowrap px-4 py-4">{metadata.originalOutstanding !== null ? money.format(metadata.originalOutstanding) : "—"}</td><td className="whitespace-nowrap px-4 py-4 font-bold">{amounts ? money.format(amounts.outstanding) : "—"}</td></>}
          {canSettle && <td className="px-4 py-4">{amounts && amounts.outstanding > 0 && event.student.status === "INACTIVE" ? <CancellationSettlement cancellationId={event.id} schoolSlug={schoolSlug} outstandingPaise={Math.round(amounts.outstanding * 100)} /> : <Badge variant="success">Settled</Badge>}</td>}
        </tr>)}</tbody>
      </table>
      </div>
      {!rows.length && <EmptyState icon={<UserRoundX className="size-7" />} title="No cancelled admissions" description="Explicit admission cancellations will appear here with their retained history." />}
      <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4 text-sm" aria-label="Cancellation pages">
        <span className="text-xs text-muted-foreground">Page {page} · {total} records</span><div className="flex gap-2">{page > 1 && <Button asChild variant="outline" size="sm"><Link href={href + "&page=" + (page - 1)}><ArrowLeft className="size-4" />Previous</Link></Button>}{page * pageSize < total && <Button asChild variant="outline" size="sm"><Link href={href + "&page=" + (page + 1)}>Next<ArrowRight className="size-4" /></Link></Button>}</div>
      </nav>
    </div>
  </PageContainer>;
}
