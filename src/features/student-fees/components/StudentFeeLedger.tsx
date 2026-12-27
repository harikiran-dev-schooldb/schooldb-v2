"use client";
import { SortableTableHead } from "@/components/common/SortableTableHead";
import { useColumnSort } from "@/hooks/useColumnSort";
import type { SortColumns } from "@/lib/column-sort";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Gift,
  GraduationCap,
  History,
  Receipt,
  RefreshCw,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import { useParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PaginationBar } from "@/components/common/PaginationBar";

import {
  isOutstandingInstallment,
  visibleFeeInstallments,
  paymentInstallmentsForEnrollment,
} from "@/lib/student-fee-view";

import { ConcessionDialog } from "./ConcessionDialog";
import { RecordFeePaymentDialog } from "./RecordFeePaymentDialog";

type Installment = {
  id: string;
  feeCategory: { id: string; name: string; code: string };
  name: string;
  amount: number;
  rteWaiver: number;
  concession: number;
  payableAmount: number;
  paidAmount: number;
  outstanding: number;
  dueDate: string;
  status: "PENDING" | "PARTIAL" | "PAID" | "WAIVED";
  sequence: number;
  periodStart: string | null;
  periodEnd: string | null;
};

type PaymentAllocation = {
  installmentId: string;
  installmentName: string;
  amount: number;
  feeCategory: string;
};

type Payment = {
  id: string;
  receiptNo: string;
  paymentDate: string;
  amount: number;
  paymentMode: string;
  referenceNo: string | null;
  remarks: string | null;
  status: string;
  allocations: PaymentAllocation[];
};

type Ledger = {
  studentFee: {
    id: string;
    studentEnrollmentId: string;
    feePlan: { id: string; name: string; academicYearId: string };
    assignedAt: string;
  };
  student: {
    id: string;
    admissionNo: string;
    fullName: string | null;
    isRte: boolean;
    class: { id: string; name: string };
    section: { id: string; name: string };
  };
  academicYear: { id: string; name: string };
  allowPartialTermPayments?: boolean;
  summary: {
    total: number;
    rteWaiver: number;
    concession: number;
    payable: number;
    paid: number;
    outstanding: number;
  };
  installments: Installment[];
  payments: Payment[];
};

type CombinedInstallment = Installment & {
  feePlanId: string;
  feePlanName: string;
  studentFeeId: string;
  studentEnrollmentId: string;
};

type CombinedPayment = Payment & {
  studentFeeId: string;
  feePlanName: string;
};

const installmentSortColumns: SortColumns<CombinedInstallment> = { feePlanName: r => r.feePlanName, name: r => r.name, dueDate: r => r.dueDate, progress: r => r.payableAmount > 0 ? r.paidAmount / r.payableAmount : 0, payableAmount: r => r.payableAmount, paidAmount: r => r.paidAmount, outstanding: r => r.outstanding, status: r => r.status };
const paymentSortColumns: SortColumns<CombinedPayment> = { receiptNo: r => r.receiptNo, feePlanName: r => r.feePlanName, paymentDate: r => r.paymentDate, paymentMode: r => r.paymentMode, allocations: r => r.allocations.length, amount: r => r.amount };

type Props = {
  studentFeeIds: string[];
  hideStudentHeader?: boolean;
  onRefresh?: () => void;
};

function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function date(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function istDateKey(value: string | Date) {
  const parsed = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);
}

function getStatusBadge(status: Installment["status"], dueDate: string) {
  switch (status) {
    case "PAID":
      return {
        label: "Paid",
        className:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300",
      };
    case "PARTIAL":
      return {
        label: "Partial",
        className:
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
      };
    case "WAIVED":
      return {
        label: "Waived",
        className: "border-border bg-muted text-muted-foreground",
      };
    case "PENDING": {
      const dueKey = istDateKey(dueDate);
      const todayKey = istDateKey(new Date());
      if (dueKey && todayKey && dueKey > todayKey) {
        return {
          label: "Upcoming",
          className:
            "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300",
        };
      }
      if (dueKey && todayKey && dueKey === todayKey) {
        return {
          label: "Due today",
          className:
            "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
        };
      }
      return {
        label: "Overdue",
        className:
          "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300",
      };
    }
  }
}

function getPaymentProgress(paid: number, payable: number) {
  if (payable <= 0) return 0;
  return Math.min(Math.round((paid / payable) * 100), 100);
}

export function StudentFeeLedger({ studentFeeIds, hideStudentHeader = false, onRefresh }: Props) {
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCollected, setShowCollected] = useState(false);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [concessionOpen, setConcessionOpen] = useState(false);
  const [selectedInstallment, setSelectedInstallment] =
    useState<CombinedInstallment | null>(null);
  const [selectedPaymentEnrollment, setSelectedPaymentEnrollment] = useState<
    string | null
  >(null);
  const [initialPaymentInstallment, setInitialPaymentInstallment] = useState<
    string | undefined
  >(undefined);

  const [instPage, setInstPage] = useState(1);
  const [instPageSize, setInstPageSize] = useState(10);
  const [payPage, setPayPage] = useState(1);
  const [payPageSize, setPayPageSize] = useState(10);

  const params = useParams<{ schoolSlug: string }>();

  const loadLedgers = useCallback(async () => {
    if (studentFeeIds.length === 0) {
      setLedgers([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const results = await Promise.all(
        studentFeeIds.map(async (studentFeeId) => {
          const response = await fetch(
            `/api/v1/student-fees/${studentFeeId}/ledger`,
            { cache: "no-store" },
          );
          const result = await response.json();
          if (!response.ok || !result.success) {
            throw new Error(
              result.message ||
                `Failed to load fee ledger for ${studentFeeId}.`,
            );
          }
          return result.data as Ledger;
        }),
      );
      setLedgers(results);
    } catch (error) {
      console.error("Failed to load student fee ledgers:", error);
      setLedgers([]);
    } finally {
      setLoading(false);
    }
  }, [studentFeeIds]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadLedgers();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadLedgers]);

  const installments = useMemo<CombinedInstallment[]>(() => {
    return ledgers
      .flatMap((ledger) =>
        ledger.installments.map((installment) => ({
          ...installment,
          feePlanId: ledger.studentFee.feePlan.id,
          feePlanName: ledger.studentFee.feePlan.name,
          studentFeeId: ledger.studentFee.id,
          studentEnrollmentId: ledger.studentFee.studentEnrollmentId,
        })),
      )
      .sort(
        (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
      );
  }, [ledgers]);

  const payments = useMemo<CombinedPayment[]>(() => {
    return ledgers
      .flatMap((ledger) =>
        ledger.payments.map((payment) => ({
          ...payment,
          studentFeeId: ledger.studentFee.id,
          feePlanName: ledger.studentFee.feePlan.name,
        })),
      )
      .sort(
        (a, b) =>
          new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime(),
      );
  }, [ledgers]);

  const student = ledgers[0]?.student ?? null;
  const academicYear = ledgers[0]?.academicYear ?? null;

  const summary = useMemo(() => {
    return ledgers.reduce(
      (total, ledger) => ({
        total: total.total + ledger.summary.total,
        rteWaiver: total.rteWaiver + ledger.summary.rteWaiver,
        concession: total.concession + ledger.summary.concession,
        payable: total.payable + ledger.summary.payable,
        paid: total.paid + ledger.summary.paid,
        outstanding: total.outstanding + ledger.summary.outstanding,
      }),
      {
        total: 0,
        rteWaiver: 0,
        concession: 0,
        payable: 0,
        paid: 0,
        outstanding: 0,
      },
    );
  }, [ledgers]);

  const unpaidInstallments = useMemo(
    () => installments.filter(isOutstandingInstallment),
    [installments],
  );

  const visibleInstallments = useMemo(
    () => visibleFeeInstallments(installments, showCollected),
    [installments, showCollected],
  );
  const collectedCount = installments.filter(
    (item) => !isOutstandingInstallment(item),
  ).length;
  const paymentCandidates = useMemo(
    () =>
      unpaidInstallments.filter(
        (item) => item.status === "PENDING" || item.status === "PARTIAL",
      ),
    [unpaidInstallments],
  );
  const paymentRows = useMemo(
    () =>
      selectedPaymentEnrollment
        ? paymentInstallmentsForEnrollment(
            installments,
            selectedPaymentEnrollment,
          )
        : [],
    [installments, selectedPaymentEnrollment],
  );

  const installmentSort = useColumnSort(visibleInstallments, installmentSortColumns, () => setInstPage(1));
  const paymentSort = useColumnSort(payments, paymentSortColumns, () => setPayPage(1));
  const instTotalPages = Math.max(
    1,
    Math.ceil(visibleInstallments.length / instPageSize),
  );
  const safeInstPage = Math.min(instPage, instTotalPages);
  const paginatedInstallments = useMemo(() => {
    const start = (safeInstPage - 1) * instPageSize;
    return installmentSort.sortedRows.slice(start, start + instPageSize);
  }, [installmentSort.sortedRows, safeInstPage, instPageSize]);

  const payTotalPages = Math.max(1, Math.ceil(payments.length / payPageSize));
  const safePayPage = Math.min(payPage, payTotalPages);
  const paginatedPayments = useMemo(() => {
    const start = (safePayPage - 1) * payPageSize;
    return paymentSort.sortedRows.slice(start, start + payPageSize);
  }, [paymentSort.sortedRows, safePayPage, payPageSize]);

  const totalPayable = summary.payable;
  const collectionPercentage =
    totalPayable > 0
      ? Math.min(Math.round((summary.paid / totalPayable) * 100), 100)
      : 0;
  const nextDueInstallment = unpaidInstallments[0] ?? null;
  const studentInitial = student?.fullName?.charAt(0).toUpperCase() || "S";

  function openPaymentDialog(initialId?: string) {
    const installment =
      paymentCandidates.find((item) => item.id === initialId) ??
      paymentCandidates[0];
    if (!installment) return;
    setSelectedPaymentEnrollment(installment.studentEnrollmentId);
    setInitialPaymentInstallment(installment.id);
    setPaymentOpen(true);
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-48 animate-pulse rounded-3xl border bg-muted" />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {[1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (!student || ledgers.length === 0) {
    return (
      <Card className="min-h-[340px] overflow-hidden rounded-2xl border border-dashed shadow-xs">
        <CardContent className="flex min-h-[340px] flex-col items-center justify-center p-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
            <AlertCircle className="size-8" />
          </div>
          <h2 className="mt-5 text-xl font-bold tracking-tight">
            Fee Ledger Not Found
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            We couldn&apos;t retrieve the financial records for this student.
          </p>
          <Button
            variant="outline"
            className="mt-5 rounded-xl"
            onClick={() => { if (onRefresh) onRefresh(); else void loadLedgers(); }}
          >
            <RefreshCw className="mr-2 size-4" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Financial Summary Header */}
      <section className="premium-card relative overflow-hidden rounded-2xl border border-border/85">
        <div className="h-[3px] w-full bg-primary" />

        <div className="relative p-4 sm:p-5">
          {hideStudentHeader ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Wallet className="size-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-foreground">
                      Assigned fee plans
                    </h2>
                    <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {ledgers.length} plan{ledgers.length === 1 ? "" : "s"}
                    </span>
                    {student.isRte && (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                        RTE
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Balances, installments, and payment receipts for {academicYear?.name ?? "the selected year"}.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 rounded-xl sm:h-8"
                  onClick={() => { if (onRefresh) onRefresh(); else void loadLedgers(); }}
                  disabled={loading}
                >
                  <RefreshCw className="mr-1.5 size-3.5" />
                  Refresh
                </Button>
                <Button
                  size="sm"
                  disabled={paymentCandidates.length === 0}
                  onClick={() => openPaymentDialog()}
                  className="h-11 rounded-xl px-4 font-semibold shadow-sm sm:h-8"
                >
                  <CreditCard className="mr-1.5 size-4" />
                  Record Payment
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground shadow-sm ring-4 ring-primary/10 sm:size-14 sm:text-xl">
                  {studentInitial}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-primary">
                      Student Financial Profile
                    </p>
                    <span className="rounded-full border bg-muted/60 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {ledgers.length} Fee Plan{ledgers.length > 1 ? "s" : ""}
                    </span>
                    {student.isRte && (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                        RTE Student
                      </span>
                    )}
                  </div>

                  <h2 className="mt-1 truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                    {student.fullName || "Student"}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <UserRound className="size-3.5" />
                      {student.admissionNo}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap className="size-3.5" />
                      {student.class.name} · Sec {student.section.name}
                    </span>
                    {academicYear && (
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <CalendarDays className="size-3.5" />
                        {academicYear.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 rounded-xl sm:h-8"
                  onClick={() => { if (onRefresh) onRefresh(); else void loadLedgers(); }}
                  disabled={loading}
                >
                  <RefreshCw className="mr-1.5 size-3.5" />
                  Refresh
                </Button>
                <Button
                  size="sm"
                  disabled={paymentCandidates.length === 0}
                  onClick={() => openPaymentDialog()}
                  className="h-11 rounded-xl px-4 font-semibold shadow-sm sm:h-8"
                >
                  <CreditCard className="mr-1.5 size-4" />
                  Record Payment
                </Button>
              </div>
            </div>
          )}

          {/* Assigned Fee Plans Strip */}
          <div className={`${hideStudentHeader ? "mt-3.5 pt-3.5" : "mt-5 pt-4"} grid gap-3 border-t sm:grid-cols-2 lg:grid-cols-3`}>
            {ledgers.map((ledger) => (
              <div
                key={ledger.studentFee.id}
                className="flex items-center justify-between gap-3 rounded-2xl border bg-muted/25 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {ledger.studentFee.feePlan.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {ledger.installments.length} installment
                    {ledger.installments.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {ledger.summary.outstanding > 0 ? "Outstanding" : "Settled"}
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      ledger.summary.outstanding > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {money(ledger.summary.outstanding)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5 Executive Financial KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="premium-card rounded-2xl border border-border/85 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Total Fee
              </p>
              <p className="mt-1 text-xl font-bold tracking-tight tabular-nums">
                {money(summary.total)}
              </p>
            </div>
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Wallet className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Assigned plans in year
          </p>
        </div>

        <div className="premium-card rounded-2xl border border-border/85 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                RTE Waiver
              </p>
              <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-foreground">
                {money(summary.rteWaiver)}
              </p>
            </div>
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <GraduationCap className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            RTE fee entitlement
          </p>
        </div>

        <div className="premium-card rounded-2xl border border-border/85 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Concession
              </p>
              <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-primary">
                {money(summary.concession)}
              </p>
            </div>
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Gift className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Total fee reduction
          </p>
        </div>

        <div className="premium-card rounded-2xl border border-border/85 border-t-[3px] border-t-emerald-600 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Amount Paid
              </p>
              <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
                {money(summary.paid)}
              </p>
            </div>
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <CheckCircle2 className="size-4" />
            </div>
          </div>
          <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <TrendingUp className="size-3.5" />
            {collectionPercentage}% collected
          </p>
        </div>

        <div className="premium-card rounded-2xl border border-border/85 border-t-[3px] border-t-rose-600 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Outstanding
              </p>
              <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-rose-700 dark:text-rose-400">
                {money(summary.outstanding)}
              </p>
            </div>
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
              <AlertCircle className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {unpaidInstallments.length === 0
              ? "All installments settled"
              : `${unpaidInstallments.length} installment${
                  unpaidInstallments.length > 1 ? "s" : ""
                } remaining`}
          </p>
        </div>
      </div>

      {/* Collection Progress Bar Card */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <TrendingUp className="size-4.5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Collection Progress</p>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-2xl font-bold tracking-tight tabular-nums">
                    {collectionPercentage}%
                  </span>
                  <span className="text-xs text-muted-foreground">
                    completed
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 lg:max-w-2xl">
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-700"
                  style={{ width: `${collectionPercentage}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {money(summary.paid)} collected
                </span>
                <span className="text-muted-foreground">
                  {money(totalPayable)} payable
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 border-t pt-4 md:grid-cols-3">
            <div className="rounded-xl bg-muted/30 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Paid
              </p>
              <p className="mt-1 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {money(summary.paid)}
              </p>
            </div>
            <div className="rounded-xl bg-muted/30 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Remaining
              </p>
              <p className="mt-1 font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {money(summary.outstanding)}
              </p>
            </div>
            <div className="rounded-xl bg-muted/30 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Next Due
              </p>
              <p className="mt-1 truncate text-sm font-semibold tabular-nums">
                {nextDueInstallment
                  ? `${nextDueInstallment.feePlanName} · ${money(
                      nextDueInstallment.outstanding,
                    )} · ${date(nextDueInstallment.dueDate)}`
                  : "No pending dues"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Consolidated Installment Ledger */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Banknote className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Fee Ledger
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {showCollected
                    ? "Outstanding and settled installments"
                    : "Outstanding installments only · includes future dues"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border bg-background px-2.5 py-1 text-xs font-semibold tabular-nums text-muted-foreground">
                {unpaidInstallments.length} Outstanding
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={showCollected}
                onClick={() => {
                  setShowCollected((v) => !v);
                  setInstPage(1);
                }}
              >
                {showCollected
                  ? "Hide collected"
                  : `Show collected (${collectedCount})`}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-sm">
              <thead>
                <tr className="border-b-2 border-primary/25 bg-[var(--workspace-table-heading)] text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/75">
                  <SortableTableHead column="feePlanName" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-left font-bold">Fee Plan</SortableTableHead>
                  <SortableTableHead column="name" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-left font-bold">
                    Installment
                  </SortableTableHead>
                  <SortableTableHead column="dueDate" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-left font-bold">Due Date</SortableTableHead>
                  <SortableTableHead column="progress" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-left font-bold">Progress</SortableTableHead>
                  <SortableTableHead column="payableAmount" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-right font-bold">Payable</SortableTableHead>
                  <SortableTableHead column="paidAmount" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-right font-bold">Paid</SortableTableHead>
                  <SortableTableHead column="outstanding" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-right font-bold">Balance</SortableTableHead>
                  <SortableTableHead column="status" sort={installmentSort.sort} onSort={installmentSort.toggle} className="px-5 py-2.5 text-center font-bold">Status</SortableTableHead>
                  <th className="px-5 py-2.5 text-right font-bold">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/70">
                {visibleInstallments.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="p-8 text-center text-sm text-muted-foreground"
                    >
                      No outstanding installments. Use Show collected to review
                      settled or waived installments.
                    </td>
                  </tr>
                )}
                {paginatedInstallments.map((installment) => {
                  const status = getStatusBadge(
                    installment.status,
                    installment.dueDate,
                  );
                  const progress = getPaymentProgress(
                    installment.paidAmount,
                    installment.payableAmount,
                  );

                  return (
                    <tr
                      key={installment.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-3.5">
                        <div className="max-w-[190px]">
                          <p className="font-semibold">
                            {installment.feePlanName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {installment.feeCategory.name}
                          </p>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold tabular-nums text-muted-foreground">
                            {String(installment.sequence).padStart(2, "0")}
                          </div>
                          <div>
                            <p className="font-semibold">{installment.name}</p>
                            {installment.feeCategory.code && (
                              <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                                {installment.feeCategory.code}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap font-medium tabular-nums">
                        {date(installment.dueDate)}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="min-w-[120px]">
                          <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                            {progress}% paid
                          </span>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full ${
                                installment.status === "PAID"
                                  ? "bg-emerald-500"
                                  : installment.status === "PARTIAL"
                                    ? "bg-amber-500"
                                    : installment.status === "WAIVED"
                                      ? "bg-slate-400"
                                      : "bg-rose-500"
                              }`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-right tabular-nums">
                        <div className="font-semibold">
                          {money(installment.payableAmount)}
                        </div>
                        {installment.concession > 0 && (
                          <p className="mt-0.5 text-[11px] font-semibold text-primary">
                            − {money(installment.concession)}
                          </p>
                        )}
                        {installment.rteWaiver > 0 && (
                          <p className="mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            RTE − {money(installment.rteWaiver)}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {money(installment.paidAmount)}
                      </td>

                      <td className="px-5 py-3.5 text-right tabular-nums">
                        <span
                          className={`font-bold ${
                            installment.outstanding > 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground"
                          }`}
                        >
                          {money(installment.outstanding)}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          {paymentCandidates.some(
                            (row) => row.id === installment.id,
                          ) && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openPaymentDialog(installment.id)}
                            >
                              Collect
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!isOutstandingInstallment(installment)}
                            onClick={() => {
                              setSelectedInstallment(installment);
                              setConcessionOpen(true);
                            }}
                          >
                            <Gift className="mr-1.5 size-3.5" />
                            Concession
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr className="border-t-2 bg-muted/25">
                  <td
                    colSpan={4}
                    className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    Selected year total (all installments)
                  </td>
                  <td className="px-5 py-3.5 text-right font-bold tabular-nums">
                    {money(totalPayable)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {money(summary.paid)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    {money(summary.outstanding)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          {visibleInstallments.length > 0 && (
            <div className="border-t px-4 py-3">
              <PaginationBar
                page={safeInstPage}
                pageSize={instPageSize}
                totalItems={visibleInstallments.length}
                itemLabel="installments"
                pageSizeOptions={[10, 25, 50]}
                onPageChange={setInstPage}
                onPageSizeChange={(nextSize) => {
                  setInstPageSize(nextSize);
                  setInstPage(1);
                }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <History className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Payment History
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {payments.length === 0
                  ? "No transactions recorded"
                  : `${payments.length} recorded transaction${
                      payments.length > 1 ? "s" : ""
                    } across all fee plans`}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {payments.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Receipt className="size-6" />
              </div>
              <h3 className="mt-4 font-semibold">No payments recorded yet</h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Once a payment is collected, the receipt and allocation details
                will appear here.
              </p>
              {unpaidInstallments.length > 0 && (
                <Button
                  size="sm"
                  className="mt-4"
                  onClick={() => openPaymentDialog()}
                >
                  <CreditCard className="mr-1.5 size-4" />
                  Record First Payment
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-sm">
                  <thead>
                    <tr className="border-b-2 border-primary/25 bg-[var(--workspace-table-heading)] text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/75">
                      <SortableTableHead column="receiptNo" sort={paymentSort.sort} onSort={paymentSort.toggle} className="px-5 py-2.5 text-left font-bold">
                        Receipt
                      </SortableTableHead>
                      <SortableTableHead column="feePlanName" sort={paymentSort.sort} onSort={paymentSort.toggle} className="px-5 py-2.5 text-left font-bold">
                        Fee Plan
                      </SortableTableHead>
                      <SortableTableHead column="paymentDate" sort={paymentSort.sort} onSort={paymentSort.toggle} className="px-5 py-2.5 text-left font-bold">Date</SortableTableHead>
                      <SortableTableHead column="paymentMode" sort={paymentSort.sort} onSort={paymentSort.toggle} className="px-5 py-2.5 text-left font-bold">
                        Payment Mode
                      </SortableTableHead>
                      <SortableTableHead column="allocations" sort={paymentSort.sort} onSort={paymentSort.toggle} className="px-5 py-2.5 text-left font-bold">
                        Allocation
                      </SortableTableHead>
                      <SortableTableHead column="amount" sort={paymentSort.sort} onSort={paymentSort.toggle} className="px-5 py-2.5 text-right font-bold">
                        Amount
                      </SortableTableHead>
                      <th className="px-5 py-2.5 text-right font-bold">
                        Receipt
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-border/70">
                    {paginatedPayments.map((payment) => (
                      <tr
                        key={payment.id}
                        className="transition-colors hover:bg-muted/30"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                              <Receipt className="size-4" />
                            </div>
                            <div>
                              <p className="font-mono text-xs font-bold">
                                {payment.receiptNo}
                              </p>
                              {payment.referenceNo && (
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  Ref: {payment.referenceNo}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-3.5 font-medium">
                          {payment.feePlanName}
                        </td>

                        <td className="px-5 py-3.5 whitespace-nowrap font-medium tabular-nums">
                          {date(payment.paymentDate)}
                        </td>

                        <td className="px-5 py-3.5">
                          <span className="inline-flex rounded-lg border bg-muted/50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {payment.paymentMode}
                          </span>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="space-y-1">
                            {payment.allocations.map((allocation) => (
                              <div
                                key={allocation.installmentId}
                                className="flex items-center gap-2 text-xs"
                              >
                                <span className="font-medium">
                                  {allocation.installmentName}
                                </span>
                                <span className="text-muted-foreground">·</span>
                                <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                                  {money(allocation.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-right text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {money(payment.amount)}
                        </td>

                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              window.open(
                                `/${params.schoolSlug}/fees/receipts/${payment.id}`,
                                "_blank",
                              )
                            }
                          >
                            <ExternalLink className="mr-1.5 size-3.5" />
                            View
                            <ArrowUpRight className="ml-1 size-3" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t px-4 py-3">
                <PaginationBar
                  page={safePayPage}
                  pageSize={payPageSize}
                  totalItems={payments.length}
                  itemLabel="payments"
                  pageSizeOptions={[10, 25, 50]}
                  onPageChange={setPayPage}
                  onPageSizeChange={(nextSize) => {
                    setPayPageSize(nextSize);
                    setPayPage(1);
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <ConcessionDialog
        open={concessionOpen}
        onOpenChange={setConcessionOpen}
        installment={selectedInstallment}
        onSuccess={loadLedgers}
      />

      {selectedPaymentEnrollment && paymentOpen && (
        <RecordFeePaymentDialog
          open={paymentOpen}
          onOpenChange={setPaymentOpen}
          schoolSlug={params.schoolSlug}
          allowPartialTermPayments={ledgers.some((ledger) => ledger.allowPartialTermPayments)}
          studentEnrollmentId={selectedPaymentEnrollment}
          installments={paymentRows}
          initialInstallmentId={initialPaymentInstallment}
          onSuccess={() => {
            setShowCollected(false);
            void loadLedgers();
          }}
        />
      )}
    </div>
  );
}
