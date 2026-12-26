import { CheckCircle2, CreditCard, IndianRupee, WalletCards } from "lucide-react";

import {
  SelfServiceEmptyState,
  SelfServicePage,
} from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isValidUpiId } from "@/features/online-payments/direct-upi";
import { OnlineFeeCheckout } from "@/features/online-payments/components/OnlineFeeCheckout";
import { StudentVirtualAccountCard } from "@/features/online-payments/components/StudentVirtualAccountCard";
import { isCashfreeConfigured } from "@/features/online-payments/cashfree";
import { isEasebuzzConfigured } from "@/features/online-payments/easebuzz";
import { getStudentFeesPageData } from "@/features/self-service/service";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { formatCurrency, formatDate } from "@/lib/self-service-format";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";

export default async function StudentFeesPage({
  params, searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ academicYearId?: string | string[] }>;
}) {
  const { schoolSlug, studentId } = await params;
  const { membership, student, enrollment, currentEnrollment, years } = await studentWorkspaceYear(schoolSlug, studentId, (await searchParams).academicYearId);
  const current = enrollment?.id === currentEnrollment?.id && !!currentEnrollment;
  const { ledgers, summary, paidPercentage, directUpiSubmissions, payableInstallments } =
    await getStudentFeesPageData({
      schoolId: membership.schoolId,
      studentId,
      enrollmentId: enrollment?.id,
      academicYearId: enrollment?.academicYearId,
      isCurrentYear: current,
    });
  const cashfreeAvailable =
    isCashfreeConfigured() && membership.school.cashfreeEnabled;
  const easebuzzAvailable =
    isEasebuzzConfigured() && membership.school.easebuzzEnabled;
  const directUpiAvailable =
    membership.school.directUpiEnabled &&
    Boolean(membership.school.directUpiId) &&
    isValidUpiId(membership.school.directUpiId ?? "");

  return (
    <SelfServicePage title="Fees" description="Fee plans and installments for the selected academic year.">
      <WorkspaceFilters filters={[{ name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years }]} />
      {!current && enrollment && <p className="rounded-xl border bg-muted/30 p-3 text-sm text-muted-foreground">Historical fee records are read-only here. Contact the school office about outstanding balances from earlier years.</p>}
      <section aria-label="Fee account" className="premium-card p-4 sm:p-5">
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary"><WalletCards className="size-4" />Fee account</p>
            <p className="mt-4 text-sm text-muted-foreground">Outstanding balance</p>
            <h3 className="mt-1 break-words text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatCurrency(summary.outstanding)}</h3>
            <div className="mt-4 max-w-xl">
              <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold text-muted-foreground"><span>{paidPercentage}% paid</span><span>{formatCurrency(summary.paid)} received</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-primary/15"><div className="h-full rounded-full bg-primary" style={{ width: `${paidPercentage}%` }} /></div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:min-w-80">
            <div className="min-w-0 rounded-xl border border-border/70 bg-card p-3"><IndianRupee className="size-4 text-blue-600" /><p className="mt-2 break-words text-lg font-bold tabular-nums text-foreground">{formatCurrency(summary.payable)}</p><p className="mt-1 text-xs text-muted-foreground">Total payable</p></div>
            <div className="min-w-0 rounded-xl border border-border/70 bg-card p-3"><CheckCircle2 className="size-4 text-emerald-600" /><p className="mt-2 break-words text-lg font-bold tabular-nums text-foreground">{formatCurrency(summary.paid)}</p><p className="mt-1 text-xs text-muted-foreground">Paid so far</p></div>
          </div>
        </div>
      </section>

      {current && payableInstallments.length > 0 && (cashfreeAvailable || easebuzzAvailable || directUpiAvailable) ? (
        <OnlineFeeCheckout
          schoolSlug={schoolSlug}
          studentId={studentId}
          admissionNo={student.admissionNo}
          installments={payableInstallments}
          cashfreeAvailable={cashfreeAvailable}
          easebuzzAvailable={easebuzzAvailable}
          directUpi={
            directUpiAvailable && membership.school.directUpiId
              ? {
                  upiId: membership.school.directUpiId,
                  payeeName: membership.school.directUpiPayeeName || membership.school.name,
                  schoolName: membership.school.name,
                }
              : undefined
          }
        />
      ) : null}

      {directUpiSubmissions.length ? (
        <Card className="overflow-hidden rounded-[26px] border-emerald-100/80 bg-card">
          <CardHeader>
            <CardTitle className="text-base">Direct UPI verification</CardTitle>
            <p className="text-sm text-muted-foreground">
              Payments submitted from your UPI app appear here until the school verifies them.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {directUpiSubmissions.map((submission) => (
              <div
                key={submission.id}
                className="flex flex-col gap-3 rounded-2xl border border-border/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{formatCurrency(submission.amount)}</p>
                    <Badge
                      variant={
                        submission.status === "APPROVED"
                          ? "success"
                          : submission.status === "REJECTED"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {submission.status === "PENDING"
                        ? "PENDING VERIFICATION"
                        : submission.status}
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    UTR {submission.utr}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Submitted {formatDate(submission.createdAt)}
                    {submission.receiptNo ? ` · Receipt ${submission.receiptNo}` : ""}
                  </p>
                  {submission.rejectionReason ? (
                    <p className="mt-2 text-sm text-destructive">
                      {submission.rejectionReason}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <StudentVirtualAccountCard studentId={studentId} schoolSlug={schoolSlug} />

      {ledgers.length ? (
        ledgers.map((ledger) => (
          <Card key={ledger.studentFee.id} className="overflow-hidden rounded-[20px] border-border/70 bg-card shadow-sm">
            <CardHeader>
              <CardTitle>{ledger.studentFee.feePlan.name}</CardTitle>
              <p className="text-sm text-muted-foreground">{ledger.academicYear.name}</p>
            </CardHeader>
            <CardContent className="p-0 pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Installment</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead>Payable</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledger.installments.map((installment) => (
                    <TableRow key={installment.id}>
                      <TableCell>
                        <p className="font-semibold">{installment.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{installment.feeCategory.name}</p>
                      </TableCell>
                      <TableCell>{formatDate(installment.dueDate)}</TableCell>
                      <TableCell>{formatCurrency(installment.payableAmount)}</TableCell>
                      <TableCell>{formatCurrency(installment.paidAmount)}</TableCell>
                      <TableCell>{formatCurrency(installment.outstanding)}</TableCell>
                      <TableCell>
                        <Badge variant={installment.outstanding === 0 ? "success" : "warning"}>
                          {installment.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))
      ) : (
        <Card>
          <CardContent className="p-0">
            <SelfServiceEmptyState
              icon={CreditCard}
              title="No fee plan assigned"
              description="Assigned fees will appear here."
            />
          </CardContent>
        </Card>
      )}
    </SelfServicePage>
  );
}
