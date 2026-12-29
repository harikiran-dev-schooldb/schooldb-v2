"use client";
import { SortableTableHead } from "@/components/common/SortableTableHead";
import { useColumnSort } from "@/hooks/useColumnSort";
import type { ColumnSort, SortColumns } from "@/lib/column-sort";

import { useMemo, useState } from "react";
import { ExternalLink, ReceiptText } from "lucide-react";

import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type PaymentRow = {
  id: string;
  receiptNo: string;
  paymentDate: string;
  amount: number;
  paymentMode: string;
  referenceNo: string | null;
  remarks: string | null;
  status: string;

  student: {
    id: string;
    fullName: string | null;
    admissionNo: string;
    class: string;
    section: string;
  };

  allocationCount: number;
  cashfree: {
    orderId: string;
    refundStatus: string | null;
    refundArn: string | null;
    statusDescription: string | null;
  } | null;
};

type Props = {
  sort?: ColumnSort;
  onSortChange?: (sort: ColumnSort) => void;
  serverPagination?: { page: number; pageSize: number; totalItems: number };
  onPageChange?: (page: number) => void;

  rows: PaymentRow[];
  schoolSlug: string;
  onVoid: (payment: PaymentRow) => void;
};

function money(value: number) {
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
  return mode
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getStatusClasses(status: string) {
  switch (status) {
    case "SUCCESS":
      return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300";

    case "VOID":
      return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300";

    case "REFUNDED":
      return "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300";

    case "PENDING":
      return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300";

    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

const sortColumns: SortColumns<PaymentRow> = { receiptNo: r => r.receiptNo, paymentDate: r => r.paymentDate, student: r => r.student.fullName, class: r => r.student.class, paymentMode: r => r.paymentMode, allocationCount: r => r.allocationCount, amount: r => r.amount, status: r => r.status };
export function PaymentHistoryTable({ rows, schoolSlug, onVoid, sort: externalSort, onSortChange, serverPagination, onPageChange }: Props) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const columnSort = useColumnSort(rows, sortColumns, () => setPage(1), externalSort, onSortChange);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = serverPagination?.page ?? Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => serverPagination ? rows : columnSort.sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [rows, currentPage, pageSize, columnSort.sortedRows, serverPagination],
  );
  return (
    <Card className="premium-card overflow-hidden rounded-2xl border-0">
      {/* ================================================================ */}
      {/* HEADER                                                           */}
      {/* ================================================================ */}

      <CardHeader className="border-b border-border/60 bg-card px-5 py-5 md:px-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <ReceiptText className="size-4 text-primary" />
            </div>

            <div>
              <CardTitle className="text-base font-bold tracking-tight">
                Payment Records
              </CardTitle>

              <p className="mt-1 text-xs text-muted-foreground">
                Complete history of fee payments and receipts.
              </p>
            </div>
          </div>

          {rows.length > 0 && (
            <Badge
              variant="secondary"
              className="rounded-lg border border-primary/20 bg-secondary/50 px-2.5 py-1 text-xs font-semibold text-primary"
            >
              {rows.length.toLocaleString("en-IN")} records
            </Badge>
          )}
        </div>
      </CardHeader>

      {/* ================================================================ */}
      {/* CONTENT                                                          */}
      {/* ================================================================ */}

      <CardContent className="p-0">
        {rows.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-muted">
              <ReceiptText className="size-5 text-muted-foreground" />
            </div>

            <p className="mt-4 font-semibold">No payment records found</p>

            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Try changing your search or filter criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-sm">
              {/* ======================================================== */}
              {/* TABLE HEADER                                              */}
              {/* ======================================================== */}

              <thead>
                <tr className="border-b border-border/60 bg-muted/30 text-left">
                  <SortableTableHead column="receiptNo" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Receipt No
                  </SortableTableHead>

                  <SortableTableHead column="paymentDate" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Date
                  </SortableTableHead>

                  <SortableTableHead column="student" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Student
                  </SortableTableHead>

                  <SortableTableHead column="class" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Class
                  </SortableTableHead>

                  <SortableTableHead column="paymentMode" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Mode
                  </SortableTableHead>

                  <SortableTableHead column="allocationCount" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Items
                  </SortableTableHead>

                  <SortableTableHead column="amount" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Amount
                  </SortableTableHead>

                  <SortableTableHead column="status" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Status
                  </SortableTableHead>

                  <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Action
                  </th>
                </tr>
              </thead>

              {/* ======================================================== */}
              {/* TABLE BODY                                                */}
              {/* ======================================================== */}

              <tbody>
                {pagedRows.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-b border-border/50 transition-colors last:border-b-0 hover:bg-muted/20"
                  >
                    {/* Receipt */}
                    <td className="px-5 py-4">
                      <span className="font-semibold text-foreground">
                        {payment.receiptNo}
                      </span>
                    </td>

                    {/* Date */}
                    <td className="px-5 py-4 whitespace-nowrap text-muted-foreground">
                      {formatDate(payment.paymentDate)}
                    </td>

                    {/* Student */}
                    <td className="px-5 py-4">
                      <div className="min-w-[170px]">
                        <p className="font-semibold text-foreground">
                          {payment.student.fullName || "Unnamed Student"}
                        </p>

                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Adm. No: {payment.student.admissionNo}
                        </p>
                      </div>
                    </td>

                    {/* Class */}
                    <td className="px-5 py-4">
                      <Badge
                        variant="outline"
                        className="rounded-lg border-border/80 bg-card font-medium text-foreground"
                      >
                        {payment.student.class}

                        {payment.student.section
                          ? ` · ${payment.student.section}`
                          : ""}
                      </Badge>
                    </td>

                    {/* Payment Mode */}
                    <td className="px-5 py-4">
                      <Badge
                        variant="outline"
                        className="rounded-lg border-border/80 bg-card font-medium text-foreground"
                      >
                        {getPaymentModeLabel(payment.paymentMode)}
                      </Badge>
                    </td>

                    {/* Items */}
                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex min-w-7 items-center justify-center rounded-lg border border-border/80 bg-card px-2 py-1 text-xs font-semibold text-foreground shadow-xs">
                        {payment.allocationCount}
                      </span>
                    </td>

                    {/* Amount */}
                    <td className="px-5 py-4 text-right">
                      <span className="font-bold text-foreground">
                        {money(payment.amount)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4 text-center">
                      <Badge
                        variant="outline"
                        className={`rounded-lg font-semibold ${getStatusClasses(
                          payment.status,
                        )}`}
                      >
                        {payment.status}
                      </Badge>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg border-border/80 bg-card hover:border-primary/40"
                          onClick={() =>
                            window.open(
                              `/${schoolSlug}/fees/receipts/${payment.id}`,
                              "_blank",
                            )
                          }
                        >
                          <ExternalLink className="mr-2 size-3.5" />
                          Receipt
                        </Button>

                        {payment.status === "SUCCESS" && payment.cashfree?.refundStatus !== "PENDING" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 rounded-lg text-destructive hover:bg-red-50 hover:text-destructive dark:hover:bg-red-500/15"
                            onClick={() => onVoid(payment)}
                          >
                            {payment.cashfree ? "Refund" : "Void"}
                          </Button>
                        )}
                        {payment.cashfree?.refundStatus === "PENDING" ? (
                          <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                            Refund pending
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-border/60 p-4">
              <PaginationBar
                page={currentPage}
                pageSize={serverPagination?.pageSize ?? pageSize}
                totalItems={serverPagination?.totalItems ?? rows.length}
                itemLabel="payments"
                onPageChange={onPageChange ?? setPage}
                onPageSizeChange={serverPagination ? undefined : (nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
