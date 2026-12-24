"use client";
import { SortableTableHead } from "@/components/common/SortableTableHead";
import { useColumnSort } from "@/hooks/useColumnSort";
import type { ColumnSort, SortColumns } from "@/lib/column-sort";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CreditCard,
  ReceiptText,
  Users,
} from "lucide-react";

import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

import type { OutstandingRow } from "@/features/student-fees/types/outstanding-fees";

type Props = {
  sort?: ColumnSort;
  onSortChange?: (sort: ColumnSort) => void;
  serverPagination?: { page: number; pageSize: number; totalItems: number };
  onPageChange?: (page: number) => void;

  rows: OutstandingRow[];
  onCollect?: (row: OutstandingRow) => void;
  canCollect?: boolean;
};

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusLabel(status: string) {
  switch (status) {
    case "PARTIAL":
      return "Partially Paid";
    case "PENDING":
      return "Pending";
    default:
      return status;
  }
}

const sortColumns: SortColumns<OutstandingRow> = { student: r => r.student.fullName, class: r => r.class.name, category: r => r.feeCategory.name, installmentName: r => r.installmentName, dueDate: r => r.dueDate, payableAmount: r => r.payableAmount, paidAmount: r => r.paidAmount, outstanding: r => r.outstanding, status: r => r.status };
export function OutstandingFeesTable({ rows, onCollect, canCollect = true, sort: externalSort, onSortChange, serverPagination, onPageChange }: Props) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);


  const columnSort = useColumnSort(rows, sortColumns, () => setPage(1), externalSort, onSortChange);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = serverPagination?.page ?? Math.min(page, totalPages);
  const paginatedRows = useMemo(
    () => serverPagination ? rows : columnSort.sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [rows, safePage, pageSize, columnSort.sortedRows, serverPagination],
  );

  return (
    <Card className="w-full overflow-hidden rounded-2xl border-border/60 bg-card shadow-[0_8px_30px_rgba(15,23,42,0.045)]">
      {/* ------------------------------------------------------------------ */}
      {/* HEADER                                                             */}
      {/* ------------------------------------------------------------------ */}

      <CardHeader className="border-b border-border/60 bg-muted/10 px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
              <ReceiptText className="size-4.5" />
            </div>

            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Outstanding Installments
              </h2>

              <p className="mt-0.5 text-xs text-muted-foreground">
                Review pending and partially paid student fees.
              </p>
            </div>
          </div>

          <div className="flex w-fit items-center gap-2 rounded-full border border-border/60 bg-background px-3 py-1.5">
            <Users className="size-3.5 text-muted-foreground" />

            <span className="text-xs font-semibold text-foreground">
              {rows.length.toLocaleString("en-IN")}
            </span>

            <span className="text-xs text-muted-foreground">
              {rows.length === 1 ? "record" : "records"}
            </span>
          </div>
        </div>
      </CardHeader>

      {/* ------------------------------------------------------------------ */}
      {/* CONTENT                                                            */}
      {/* ------------------------------------------------------------------ */}

      <CardContent className="p-0">
        {rows.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10">
              <CreditCard className="size-6 text-emerald-600" />
            </div>

            <h3 className="mt-4 font-semibold text-foreground">
              No outstanding fees
            </h3>

            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              All fee installments are currently settled for the selected
              filters.
            </p>
          </div>
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              {/* ---------------------------------------------------------- */}
              {/* TABLE HEADER                                                */}
              {/* ---------------------------------------------------------- */}

              <thead>
                <tr className="border-b border-border/60 bg-muted/20">
                  <SortableTableHead column="student" sort={columnSort.sort} onSort={columnSort.toggle} className="px-5 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Student
                  </SortableTableHead>

                  <SortableTableHead column="class" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Class
                  </SortableTableHead>

                  <SortableTableHead column="category" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Category
                  </SortableTableHead>

                  <SortableTableHead column="installmentName" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Installment
                  </SortableTableHead>

                  <SortableTableHead column="dueDate" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Due Date
                  </SortableTableHead>

                  <SortableTableHead column="payableAmount" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Payable
                  </SortableTableHead>

                  <SortableTableHead column="paidAmount" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Paid
                  </SortableTableHead>

                  <SortableTableHead column="outstanding" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Outstanding
                  </SortableTableHead>

                  <SortableTableHead column="status" sort={columnSort.sort} onSort={columnSort.toggle} className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Status
                  </SortableTableHead>

                  {canCollect && (
                    <th className="px-5 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      Action
                    </th>
                  )}
                </tr>
              </thead>

              {/* ---------------------------------------------------------- */}
              {/* TABLE BODY                                                  */}
              {/* ---------------------------------------------------------- */}

              <tbody className="divide-y divide-border/50">
                {paginatedRows.map((row) => (
                  <tr
                    key={row.id}
                    className="group transition-colors hover:bg-muted/20"
                  >
                    {/* Student */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Users className="size-4" />
                        </div>

                        <div className="min-w-0">
                          <p className="max-w-[190px] truncate font-semibold text-foreground">
                            {row.student.fullName || "Unnamed Student"}
                          </p>

                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.student.admissionNo || "No admission number"}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Class */}
                    <td className="px-4 py-4">
                      <div className="whitespace-nowrap">
                        <p className="font-medium text-foreground">
                          {row.class.name}
                        </p>

                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Section {row.section.name}
                        </p>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                        {row.feeCategory.name}
                      </span>
                    </td>

                    {/* Installment */}
                    <td className="px-4 py-4">
                      <span className="font-medium text-foreground">
                        {row.installmentName}
                      </span>
                    </td>

                    {/* Due Date */}
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 whitespace-nowrap text-muted-foreground">
                        <CalendarDays className="size-3.5" />

                        <span>{formatDate(row.dueDate)}</span>
                      </div>
                    </td>

                    {/* Payable */}
                    <td className="px-4 py-4 text-right">
                      <span className="font-medium text-foreground">
                        {money(row.payableAmount)}
                      </span>
                    </td>

                    {/* Paid */}
                    <td className="px-4 py-4 text-right">
                      <span className="font-medium text-emerald-600">
                        {money(row.paidAmount)}
                      </span>
                    </td>

                    {/* Outstanding */}
                    <td className="px-4 py-4 text-right">
                      <span className="font-bold text-amber-600">
                        {money(row.outstanding)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4">
                      <Badge
                        variant="outline"
                        className={
                          row.status === "PARTIAL"
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }
                      >
                        <AlertCircle className="mr-1.5 size-3" />

                        {statusLabel(row.status)}
                      </Badge>
                    </td>

                    {/* Action */}
                    {canCollect && (
                      <td className="px-5 py-4 text-right">
                        <Button
                          size="sm"
                          onClick={() => onCollect?.(row)}
                          className="rounded-lg px-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                        >
                          Collect
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={safePage}
            pageSize={serverPagination?.pageSize ?? pageSize}
            totalItems={serverPagination?.totalItems ?? rows.length}
            onPageChange={onPageChange ?? setPage}
            onPageSizeChange={(next) => {
              setPageSize(next);
              setPage(1);
            }}
            itemLabel="installments"
            className="border-t border-border/60 px-5 py-3.5 sm:px-6"
          />
          </>
        )}
      </CardContent>
    </Card>
  );
}
