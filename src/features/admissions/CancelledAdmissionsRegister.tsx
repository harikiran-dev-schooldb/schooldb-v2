import Link from "next/link";
import { CancellationSettlement } from "./CancellationSettlement";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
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
    <PageHeader title="Cancelled Admissions" description="Explicitly cancelled enrollments and retained historical records." actions={<Button asChild variant="outline"><Link href={`/${schoolSlug}/admissions`}>Application register</Link></Button>} />
    <p className="text-sm text-muted-foreground">Only explicit admission cancellations appear here. Existing inactive, dropped or TC records are not automatically classified as cancellations. A number may be reassigned through a reviewed manual admission conversion; the old record stays archived. Financial figures are current recorded installment balances, not a historical snapshot. An authorized Principal or Super Admin may explicitly waive a remaining balance.</p>
    <div className="premium-card overflow-x-auto rounded-xl">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted/30"><tr>{["Admission number", "Student", "Class / year", "Cancelled", "Recorded by", "Reason and status", ...(canViewFees ? ["Payable", "Paid", "At cancellation", "Current balance"] : []), ...(canSettle ? ["Settlement"] : [])].map(label => <th scope="col" key={label} className="whitespace-nowrap p-3 font-semibold">{label}</th>)}</tr></thead>
        <tbody>{rows.map(({ event, metadata, amounts }) => <tr key={event.id} className="border-b align-top last:border-0">
          <td className="p-3 font-medium">{metadata.admissionNo ?? event.student.archivedAdmissionNo ?? event.student.admissionNo}{event.student.archivedAdmissionNo && <p className="text-xs text-muted-foreground">Released · archived record</p>}</td>
          <td className="p-3">{canViewStudents ? <Link className="text-primary underline" href={`/${schoolSlug}/students/${event.student.id}`}>{event.student.fullName ?? "Unnamed student"}</Link> : event.student.fullName ?? "Unnamed student"}</td>
          <td className="p-3">{event.enrollment ? `${event.enrollment.class.name} / ${event.enrollment.section.name} · ${event.enrollment.academicYear.name}` : "Unavailable"}</td>
          <td className="whitespace-nowrap p-3">{formatSchoolDateTime(event.createdAt)}</td>
          <td className="p-3">{[event.performedBy?.firstName, event.performedBy?.lastName].filter(Boolean).join(" ") || "Unavailable"}</td>
          <td className="min-w-48 p-3"><p>{event.description}</p><p className="text-xs text-muted-foreground">Current student status: {event.student.status}</p></td>
          {canViewFees && <><td className="whitespace-nowrap p-3">{amounts ? money.format(amounts.payable) : "—"}</td><td className="whitespace-nowrap p-3">{amounts ? money.format(amounts.paid) : "—"}</td><td className="whitespace-nowrap p-3">{metadata.originalOutstanding !== null ? money.format(metadata.originalOutstanding) : "—"}</td><td className="whitespace-nowrap p-3">{amounts ? money.format(amounts.outstanding) : "—"}</td></>}
          {canSettle && <td className="p-3">{amounts && amounts.outstanding > 0 && event.student.status === "INACTIVE" ? <CancellationSettlement cancellationId={event.id} schoolSlug={schoolSlug} outstandingPaise={Math.round(amounts.outstanding * 100)} /> : "—"}</td>}
        </tr>)}</tbody>
      </table>
      {!rows.length && <p className="p-8 text-center text-muted-foreground">No explicit cancellations on this page.</p>}
    </div>
    <nav className="flex flex-wrap items-center gap-3 text-sm" aria-label="Cancellation pages">
      <span>Page {page} · {total} records</span>
      {page > 1 && <Button asChild variant="outline" size="sm"><Link href={href + "&page=" + (page - 1)}>Previous</Link></Button>}
      {page * pageSize < total && <Button asChild variant="outline" size="sm"><Link href={href + "&page=" + (page + 1)}>Next</Link></Button>}
    </nav>
  </PageContainer>;
}
