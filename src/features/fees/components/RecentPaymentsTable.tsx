"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Banknote,
  CreditCard,
  ExternalLink,
  Landmark,
  ReceiptIndianRupee,
  Smartphone,
} from "lucide-react";
import { useParams } from "next/navigation";
import Link from "next/link";

import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import type { FeeDashboardData } from "../types/fee-dashboard.types";

type Props = {
  payments: FeeDashboardData["recentPayments"];
};

function money(value: number | string) {
  return `₹${Number(value).toLocaleString("en-IN")}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getPaymentModeLabel(mode: string) {
  return mode.replaceAll("_", " ");
}

function getPaymentModeIcon(mode: string) {
  switch (mode) {
    case "CASH":
      return Banknote;

    case "UPI":
      return Smartphone;

    case "CARD":
      return CreditCard;

    case "BANK_TRANSFER":
      return Landmark;

    default:
      return ReceiptIndianRupee;
  }
}

function getInitials(name: string | null | undefined) {
  if (!name?.trim()) return "S";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function getPaymentModeClass(mode: string) {
  switch (mode) {
    case "CASH":
      return "border-brand-accent/25 bg-brand-accent/10 text-brand-accent dark:border-brand-accent/30 dark:bg-brand-accent/15 dark:text-brand-accent";
    case "UPI":
      return "border-primary/25 bg-primary/10 text-primary";
    case "CARD":
      return "border-primary/25 bg-primary/5 text-primary dark:border-primary/30 dark:bg-primary/15 dark:text-primary";
    case "BANK_TRANSFER":
      return "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/30 dark:bg-brand-accent/15 dark:text-brand-accent";
    case "CHEQUE":
      return "border-brand-accent/25 bg-brand-accent/10 text-brand-accent dark:border-brand-accent/30 dark:bg-brand-accent/15 dark:text-brand-accent";
    case "ONLINE":
      return "border-brand-accent/25 bg-brand-accent/5 text-brand-accent dark:border-brand-accent/30 dark:bg-brand-accent/15 dark:text-brand-accent";
    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

export function RecentPaymentsTable({ payments }: Props) {
  const { schoolSlug } = useParams<{
    schoolSlug: string;
  }>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);


  const totalPages = Math.max(1, Math.ceil(payments.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedPayments = useMemo(
    () => payments.slice((safePage - 1) * pageSize, safePage * pageSize),
    [payments, safePage, pageSize],
  );

  function openReceipt(paymentId: string) {
    window.open(
      `/${schoolSlug}/fees/receipts/${paymentId}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <Card className="premium-card overflow-hidden rounded-2xl bg-card">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-card px-5 py-3.5 sm:px-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Receipts
          </p>
          <CardTitle className="mt-0.5 text-base font-bold tracking-tight">
            Recent Payments
          </CardTitle>
        </div>

        <div className="flex items-center gap-2.5">
          {payments.length > 0 && (
            <Badge variant="secondary" className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] tabular-nums">
              {payments.length} recent
            </Badge>
          )}
          <Link
            href={`/${schoolSlug}/fees/payments`}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/[0.08]"
          >
            All payments
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <ReceiptIndianRupee className="size-6 text-muted-foreground" />
            </div>

            <h3 className="mt-4 font-semibold">No payments recorded yet</h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
              Fee payments recorded by the school will appear here.
            </p>

            <Button asChild className="mt-5 rounded-xl">
              <Link href={`/${schoolSlug}/fees/collection`}>
                <ReceiptIndianRupee className="mr-2 size-4" />
                Collect a payment
              </Link>
            </Button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/30 text-left">
                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Receipt
                    </th>

                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Student
                    </th>

                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Class
                    </th>

                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Payment Date
                    </th>

                    <th className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Mode
                    </th>

                    <th className="px-5 py-3 text-right text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Amount
                    </th>

                    <th className="px-5 py-3 text-right text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedPayments.map((payment) => {
                    const student = payment.studentEnrollment.student;

                    const className =
                      payment.studentEnrollment.class?.name || "—";

                    const sectionName =
                      payment.studentEnrollment.section?.name || "";

                    const ModeIcon = getPaymentModeIcon(payment.paymentMode);

                    return (
                      <tr
                        key={payment.id}
                        className="border-b transition-colors last:border-b-0 hover:bg-muted/20"
                      >
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {payment.receiptNo}
                          </span>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                              {getInitials(student.fullName)}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">
                                {student.fullName || "—"}
                              </p>

                              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                {student.admissionNo}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <Badge
                            variant="outline"
                            className="rounded-lg font-normal"
                          >
                            {className}
                            {sectionName ? ` · ${sectionName}` : ""}
                          </Badge>
                        </td>

                        <td className="px-5 py-4 text-muted-foreground">
                          {formatDate(payment.paymentDate)}
                        </td>

                        <td className="px-5 py-4">
                          <Badge
                            variant="outline"
                            className={`gap-1.5 rounded-lg ${getPaymentModeClass(
                              payment.paymentMode,
                            )}`}
                          >
                            <ModeIcon className="size-3.5" />

                            {getPaymentModeLabel(payment.paymentMode)}
                          </Badge>
                        </td>

                        <td className="px-5 py-3.5 text-right">
                          <span className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {money(payment.amount)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-lg"
                            onClick={() => openReceipt(payment.id)}
                          >
                            <ExternalLink className="mr-2 size-4" />
                            Receipt
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}

            <div className="divide-y md:hidden">
              {paginatedPayments.map((payment) => {
                const student = payment.studentEnrollment.student;

                const className = payment.studentEnrollment.class?.name || "—";

                const sectionName =
                  payment.studentEnrollment.section?.name || "";

                const ModeIcon = getPaymentModeIcon(payment.paymentMode);

                return (
                  <div key={payment.id} className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                          {getInitials(student.fullName)}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {student.fullName || "—"}
                          </p>

                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {student.admissionNo}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-base font-bold text-primary">
                          {money(payment.amount)}
                        </p>

                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDate(payment.paymentDate)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-muted-foreground">Receipt</p>

                        <p className="mt-1 font-medium">{payment.receiptNo}</p>
                      </div>

                      <div>
                        <p className="text-xs text-muted-foreground">Class</p>

                        <p className="mt-1 font-medium">
                          {className}
                          {sectionName ? ` · ${sectionName}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <Badge
                        variant="outline"
                        className={`gap-1.5 rounded-lg ${getPaymentModeClass(
                          payment.paymentMode,
                        )}`}
                      >
                        <ModeIcon className="size-3.5" />

                        {getPaymentModeLabel(payment.paymentMode)}
                      </Badge>

                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-lg"
                        onClick={() => openReceipt(payment.id)}
                      >
                        <ExternalLink className="mr-2 size-4" />
                        Receipt
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            <PaginationBar
              page={safePage}
              pageSize={pageSize}
              totalItems={payments.length}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
              itemLabel="payments"
              className="border-t border-border/60 px-5 py-3.5 sm:px-6"
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
