import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PrintReportButton } from "@/components/self-service/PrintReportButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPayrollEntryPayslip } from "@/features/operations/service";
import { requireRole } from "@/lib/auth";
import { formatCurrency, formatDate } from "@/lib/self-service-format";

export default async function PayslipPage({
  params,
}: {
  params: Promise<{ schoolSlug: string; entryId: string }>;
}) {
  const { schoolSlug, entryId } = await params;
  const membership = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"],
    schoolSlug,
  );
  const entry = await getPayrollEntryPayslip(membership.schoolId, entryId);
  if (!entry) notFound();
  const breakdown = entry.breakdown as {
    allowances?: Record<string, number>;
    deductions?: Record<string, number>;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-xs print:hidden">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/${schoolSlug}/staff-operations`}>
            <ArrowLeft className="size-4" />
            Back to Staff Operations
          </Link>
        </Button>
        <PrintReportButton label="Print payslip" />
      </div>

      <Card className="schooldb-print-sheet overflow-hidden border-border/80 shadow-sm print:border-border">
        <CardHeader className="border-b bg-muted/25 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
            {entry.school.name}
          </p>
          <CardTitle className="mt-1 text-xl font-black tracking-tight">
            Payslip — {entry.payrollRun.month}/{entry.payrollRun.year}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 p-6">
          <div className="grid gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4 text-sm sm:grid-cols-2">
            <p>
              <span className="text-muted-foreground">Employee:</span>{" "}
              <span className="font-semibold">{entry.teacher.fullName}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Employee ID:</span>{" "}
              <span className="font-semibold">{entry.teacher.employeeId}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Designation:</span>{" "}
              <span className="font-semibold">
                {entry.teacher.designation || "—"}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Payment:</span>
              <Badge
                variant={
                  entry.paymentStatus === "PAID" ? "success" : "secondary"
                }
              >
                {entry.paymentStatus}
              </Badge>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <section className="rounded-2xl border border-border/70 p-4">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Earnings
              </h2>
              <div className="space-y-2 text-sm">
                <p className="flex justify-between">
                  <span>Basic salary</span>
                  <span className="font-medium tabular-nums">
                    {formatCurrency(Number(entry.basicSalary))}
                  </span>
                </p>
                {Object.entries(breakdown.allowances ?? {}).map(
                  ([name, amount]) => (
                    <p key={name} className="flex justify-between">
                      <span>{name}</span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(Number(amount))}
                      </span>
                    </p>
                  ),
                )}
              </div>
            </section>
            <section className="rounded-2xl border border-border/70 p-4">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Deductions
              </h2>
              <div className="space-y-2 text-sm">
                {Object.entries(breakdown.deductions ?? {}).map(
                  ([name, amount]) => (
                    <p key={name} className="flex justify-between">
                      <span>{name}</span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(Number(amount))}
                      </span>
                    </p>
                  ),
                )}
                {Object.keys(breakdown.deductions ?? {}).length === 0 ? (
                  <p className="text-muted-foreground">None</p>
                ) : null}
              </div>
            </section>
          </div>

          <div className="flex items-center justify-between border-t pt-5 text-lg font-bold">
            <span>Net salary</span>
            <span className="tabular-nums">
              {formatCurrency(Number(entry.netSalary))}
            </span>
          </div>
          {entry.paidAt ? (
            <p className="text-sm text-muted-foreground">
              Paid on {formatDate(entry.paidAt)}{" "}
              {entry.paymentRef ? `· Reference ${entry.paymentRef}` : ""}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
