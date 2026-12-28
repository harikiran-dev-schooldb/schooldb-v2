"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Layers3,
  ReceiptText,
} from "lucide-react";

import { SortableTableHead } from "@/components/common/SortableTableHead";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { ColumnSort } from "@/lib/column-sort";
import type { OutstandingTermRow } from "@/features/student-fees/types/outstanding-fees";
import { cn } from "@/lib/utils";

type Props = {
  schoolSlug: string;
  sort?: ColumnSort;
  onSortChange?: (sort: ColumnSort) => void;
  serverPagination?: { page: number; pageSize: number; totalItems: number };
  onPageChange?: (page: number) => void;
  rows: OutstandingTermRow[];
  onCollect?: (row: OutstandingTermRow) => void;
  canCollect?: boolean;
};

function money(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getInitials(name: string | null) {
  if (!name?.trim()) return "S";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function OutstandingFeesTable({
  schoolSlug,
  rows,
  onCollect,
  canCollect = true,
  sort = null,
  onSortChange,
  serverPagination,
  onPageChange,
}: Props) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const totalCount = serverPagination?.totalItems ?? rows.length;
  const colCount = canCollect ? 9 : 8;

  function handleSort(column: string) {
    if (!onSortChange) return;
    if (!sort || sort.column !== column) {
      onSortChange({ column, direction: "asc" });
      return;
    }
    if (sort.direction === "asc") {
      onSortChange({ column, direction: "desc" });
      return;
    }
    onSortChange(null);
  }

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Card className="w-full overflow-hidden rounded-2xl border-border/70 bg-card shadow-[0_8px_30px_rgba(15,23,42,0.045)]">
      <CardHeader className="border-b border-border/60 bg-muted/10 px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
              <ReceiptText className="size-4.5" />
            </div>

            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Outstanding Terms
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Grouped by student and term — expand any row to inspect fee categories.
              </p>
            </div>
          </div>

          <div className="flex w-fit items-center gap-2 rounded-full border border-border/70 bg-card px-3 py-1.5">
            <Layers3 className="size-3.5 text-primary" />
            <span className="text-xs font-bold tabular-nums text-foreground">
              {totalCount.toLocaleString("en-IN")}
            </span>
            <span className="text-xs text-muted-foreground">
              pending term{totalCount === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {rows.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10">
              <CreditCard className="size-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="mt-4 font-semibold text-foreground">
              No outstanding terms
            </h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              All fee terms are currently settled for the selected filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-sm">
                <thead>
                  <tr className="border-b border-border/60 bg-muted/20">
                    <SortableTableHead
                      column="student"
                      sort={sort}
                      onSort={handleSort}
                      className="px-5 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Student
                    </SortableTableHead>
                    <SortableTableHead
                      column="class"
                      sort={sort}
                      onSort={handleSort}
                      className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Class
                    </SortableTableHead>
                    <SortableTableHead
                      column="termName"
                      sort={sort}
                      onSort={handleSort}
                      className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Term
                    </SortableTableHead>
                    <SortableTableHead
                      column="dueDate"
                      sort={sort}
                      onSort={handleSort}
                      className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Due Date
                    </SortableTableHead>
                    <SortableTableHead
                      column="payableAmount"
                      sort={sort}
                      onSort={handleSort}
                      className="px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Payable
                    </SortableTableHead>
                    <SortableTableHead
                      column="paidAmount"
                      sort={sort}
                      onSort={handleSort}
                      className="px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Paid
                    </SortableTableHead>
                    <SortableTableHead
                      column="outstanding"
                      sort={sort}
                      onSort={handleSort}
                      className="px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Outstanding
                    </SortableTableHead>
                    <SortableTableHead
                      column="status"
                      sort={sort}
                      onSort={handleSort}
                      className="px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
                    >
                      Status
                    </SortableTableHead>
                    {canCollect && (
                      <th className="px-5 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                        Action
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-border/50">
                  {rows.map((row) => {
                    const isExpanded = expandedIds.has(row.id);
                    const isOverdue = row.overdueDays > 0;
                    const badgeClasses =
                      row.status === "PARTIAL"
                        ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        : isOverdue
                          ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                          : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-600/40 dark:bg-slate-800/60 dark:text-slate-300";
                    const badgeText =
                      row.status === "PARTIAL"
                        ? "Partially Paid"
                        : isOverdue
                          ? "Overdue"
                          : "Pending";

                    return (
                      <Fragment key={row.id}>
                        <tr className="group transition-colors hover:bg-muted/25">
                          {/* Student */}
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                                {getInitials(row.student.fullName)}
                              </div>
                              <div className="min-w-0">
                                <Link
                                  href={`/${schoolSlug}/students/${encodeURIComponent(row.student.id)}?tab=fees`}
                                  className="block max-w-[190px] truncate font-semibold text-foreground transition-colors hover:text-primary"
                                >
                                  {row.student.fullName || "Unnamed Student"}
                                </Link>
                                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                  {row.student.admissionNo || "No admission no."}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Class */}
                          <td className="px-4 py-3.5">
                            <div className="whitespace-nowrap">
                              <p className="font-medium text-foreground">
                                {row.class.name} · {row.section.name}
                              </p>
                              {row.rollNo !== null && row.rollNo !== undefined ? (
                                <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                                  Roll {row.rollNo}
                                </p>
                              ) : null}
                            </div>
                          </td>

                          {/* Term + expandable breakdown trigger */}
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => toggleExpand(row.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1 text-left transition-colors hover:border-primary/40 hover:bg-primary/5"
                            >
                              {isExpanded ? (
                                <ChevronDown className="size-3.5 text-primary" />
                              ) : (
                                <ChevronRight className="size-3.5 text-muted-foreground" />
                              )}
                              <span className="font-semibold text-foreground">
                                {row.termName}
                              </span>
                            </button>
                            <p className="mt-1 pl-1 text-[11px] text-muted-foreground">
                              {row.categoryCount} fee head{row.categoryCount === 1 ? "" : "s"}
                            </p>
                          </td>

                          {/* Due Date */}
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-foreground">
                              <CalendarDays className="size-3.5 text-muted-foreground" />
                              <span>{formatDate(row.dueDate)}</span>
                            </div>
                            {isOverdue ? (
                              <p className="mt-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                {row.overdueDays} day{row.overdueDays === 1 ? "" : "s"} overdue
                              </p>
                            ) : null}
                          </td>

                          {/* Payable */}
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            <span className="font-medium text-foreground">
                              {money(row.payableAmount)}
                            </span>
                          </td>

                          {/* Paid */}
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            <span className="font-medium text-emerald-600 dark:text-emerald-400">
                              {money(row.paidAmount)}
                            </span>
                          </td>

                          {/* Outstanding */}
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            <span
                              className={cn(
                                "font-bold",
                                isOverdue
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-amber-600 dark:text-amber-400",
                              )}
                            >
                              {money(row.outstanding)}
                            </span>
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3.5">
                            <Badge variant="outline" className={badgeClasses}>
                              <AlertCircle className="mr-1.5 size-3" />
                              {badgeText}
                            </Badge>
                          </td>

                          {/* Action */}
                          {canCollect && (
                            <td className="px-5 py-3.5 text-right">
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

                        {/* Expanded Fee Category Breakdown */}
                        {isExpanded && (
                          <tr className="bg-muted/20">
                            <td colSpan={colCount} className="px-6 py-3.5">
                              <div className="rounded-xl border border-border/70 bg-card p-3.5">
                                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[11px] font-bold tracking-[0.12em] text-muted-foreground uppercase">
                                    {row.termName} Breakdown · {row.student.fullName || row.student.admissionNo}
                                  </p>
                                  <Link
                                    href={`/${schoolSlug}/students/${encodeURIComponent(row.student.id)}?tab=fees`}
                                    className="text-xs font-semibold text-primary hover:underline"
                                  >
                                    Open full student ledger →
                                  </Link>
                                </div>

                                <div className="overflow-x-auto">
                                  <table className="w-full min-w-[600px] text-xs">
                                    <thead>
                                      <tr className="border-b border-border/60 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                        <th className="py-1.5 pr-3 text-left">Fee Category</th>
                                        <th className="py-1.5 px-3 text-left">Fee Plan</th>
                                        <th className="py-1.5 px-3 text-left">Due Date</th>
                                        <th className="py-1.5 px-3 text-right">Payable</th>
                                        <th className="py-1.5 px-3 text-right">Paid</th>
                                        <th className="py-1.5 pl-3 text-right">Remaining</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/40">
                                      {row.items.map((item) => (
                                        <tr key={item.id}>
                                          <td className="py-2 pr-3 font-semibold text-foreground">
                                            {item.feeCategoryName}
                                          </td>
                                          <td className="py-2 px-3 text-muted-foreground">
                                            {item.feePlanName}
                                          </td>
                                          <td className="py-2 px-3 text-muted-foreground">
                                            {formatDate(item.dueDate)}
                                          </td>
                                          <td className="py-2 px-3 text-right tabular-nums text-foreground">
                                            {money(item.payableAmount)}
                                          </td>
                                          <td className="py-2 px-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                                            {money(item.paidAmount)}
                                          </td>
                                          <td className="py-2 pl-3 text-right font-bold tabular-nums text-amber-600 dark:text-amber-400">
                                            {money(item.outstanding)}
                                          </td>
                                        </tr>
                                      ))}
                                      {row.items.length === 0 && (
                                        <tr>
                                          <td
                                            colSpan={6}
                                            className="py-3 text-center text-muted-foreground"
                                          >
                                            No pending fee heads found.
                                          </td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {serverPagination ? (
              <PaginationBar
                page={serverPagination.page}
                pageSize={serverPagination.pageSize}
                totalItems={serverPagination.totalItems}
                onPageChange={onPageChange ?? (() => {})}
                itemLabel="terms"
                className="border-t border-border/60 px-5 py-3.5 sm:px-6"
              />
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
