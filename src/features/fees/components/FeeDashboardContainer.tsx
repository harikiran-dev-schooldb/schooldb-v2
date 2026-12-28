"use client";

import { useParams } from "next/navigation";
import { AlertCircle, BarChart3, RefreshCw, WalletCards } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { TermCollectionChartCard } from "@/features/dashboard/TermCollectionChartCard";

import { useFeeDashboard } from "../hooks/useFeeDashboard";

import { FeeDashboardHeader } from "./FeeDashboardHeader";
import { FeeCollectionCards } from "./FeeCollectionCards";
import { FeeSummaryCard } from "./FeeSummaryCard";
import { PaymentModesCard } from "./PaymentModesCard";
import { InstallmentStatusCard } from "./InstallmentStatusCard";
import { RecentPaymentsTable } from "./RecentPaymentsTable";
import { FeeAgingCard } from "./FeeAgingCard";

export function FeeDashboardContainer() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [academicYearId, setAcademicYearId] = useState("");

  const { data, loading, error, reload } = useFeeDashboard(academicYearId);

  if (loading) {
    return (
      <div className="schooldb-page-enter space-y-5 pb-10">
        <PageHeader
          eyebrow="Fees & Accounts"
          title="Fee Dashboard"
          description="Monitor collections, term-wise health, ageing dues, and recent receipts."
          action={<div aria-hidden="true" className="h-9 w-full animate-pulse rounded-xl bg-muted sm:w-[360px]" />}
        />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-xs"
            >
              <div className="size-9 shrink-0 animate-pulse rounded-xl bg-muted" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-2.5 w-24 animate-pulse rounded bg-muted" />
                <div className="h-5 w-28 animate-pulse rounded bg-muted" />
                <div className="h-2.5 w-36 max-w-full animate-pulse rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-2xl border border-border/70 bg-card lg:col-span-7" />
          <div className="h-80 animate-pulse rounded-2xl border border-border/70 bg-card lg:col-span-5" />
        </div>

        <Card className="rounded-2xl border-border/70 shadow-xs">
          <CardContent className="flex min-h-40 flex-col items-center justify-center text-center">
            <div className="flex size-11 animate-pulse items-center justify-center rounded-2xl bg-primary/10">
              <WalletCards className="size-5 text-primary" />
            </div>
            <p className="mt-3 text-sm font-medium">Loading fee dashboard…</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Preparing collections, term progress, and payment insights.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="schooldb-page-enter space-y-5 pb-10">
        <FeeDashboardHeader
          academicYearId={academicYearId}
          onAcademicYearChange={setAcademicYearId}
        />

        <Card className="overflow-hidden rounded-2xl border-destructive/20 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10">
              <AlertCircle className="size-6 text-destructive" />
            </div>

            <h2 className="mt-5 text-lg font-semibold">
              Unable to load fee dashboard
            </h2>

            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              {error}
            </p>

            <Button className="mt-6 rounded-xl" onClick={reload}>
              <RefreshCw className="mr-2 size-4" />
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="schooldb-page-enter space-y-5 pb-10">
        <FeeDashboardHeader
          academicYearId={academicYearId}
          onAcademicYearChange={setAcademicYearId}
        />

        <Card className="overflow-hidden rounded-2xl border-border/60 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <BarChart3 className="size-6 text-muted-foreground" />
            </div>

            <h2 className="mt-5 text-lg font-semibold">
              No dashboard data available
            </h2>

            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Fee collection information will appear here when data is available
              for the selected academic year.
            </p>

            <Button
              variant="outline"
              className="mt-6 rounded-xl"
              onClick={reload}
            >
              <RefreshCw className="mr-2 size-4" />
              Reload Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { summary, collection, paymentModes, recentPayments } = data;
  const effectiveYearId = academicYearId || data.academicYearId;
  const hasYearQuery = Boolean(effectiveYearId);
  const outstandingHref = schoolSlug
    ? `/${schoolSlug}/fees/outstanding${hasYearQuery ? `?academicYearId=${encodeURIComponent(effectiveYearId)}` : ""}`
    : "/fees/outstanding";
  const overdueHref = `${outstandingHref}${hasYearQuery ? "&" : "?"}status=OVERDUE`;
  const ledgerHref = schoolSlug
    ? `/${schoolSlug}/fees/payments`
    : "/fees/payments";
  const terms = data.studentHealth?.terms ?? [];

  return (
    <div className="schooldb-page-enter space-y-5 pb-10">
      <FeeDashboardHeader
        academicYearId={effectiveYearId}
        onAcademicYearChange={setAcademicYearId}
      />

      <FeeCollectionCards
        today={collection.today}
        todayPaymentCount={collection.todayPaymentCount}
        thisMonth={collection.thisMonth}
        thisMonthPaymentCount={collection.thisMonthPaymentCount}
        previousMonth={collection.previousMonth}
        thisMonthExpenses={collection.thisMonthExpenses}
        thisMonthExpenseCount={collection.thisMonthExpenseCount}
        netCashFlow={collection.netCashFlow}
        totalPayable={summary.totalPayable}
        outstanding={summary.outstanding}
      />

      {/* Term Collection Progress + Academic Year Waterfall */}
      {terms.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <TermCollectionChartCard
              terms={terms}
              outstandingHref={outstandingHref}
              hasYearQuery={hasYearQuery}
              ledgerHref={ledgerHref}
            />
          </div>
          <div className="lg:col-span-5">
            <FeeSummaryCard
              totalAmount={summary.totalAmount}
              totalRteWaiver={summary.totalRteWaiver}
              totalConcession={summary.totalConcession}
              totalPayable={summary.totalPayable}
              totalPaid={summary.totalPaid}
              outstanding={summary.outstanding}
            />
          </div>
        </div>
      ) : (
        <FeeSummaryCard
          totalAmount={summary.totalAmount}
          totalRteWaiver={summary.totalRteWaiver}
          totalConcession={summary.totalConcession}
          totalPayable={summary.totalPayable}
          totalPaid={summary.totalPaid}
          outstanding={summary.outstanding}
        />
      )}

      {/* Payment Modes + Overdue Fee Ageing */}
      <div className="grid gap-5 lg:grid-cols-2">
        <PaymentModesCard paymentModes={paymentModes} eyebrow="Collections" />

        <FeeAgingCard
          ageing={data.ageing}
          collectionEfficiency={summary.collectionEfficiency}
          overdueHref={overdueHref}
        />
      </div>

      {/* Term-based Student Fee Status with Stacked Distribution Bar */}
      <InstallmentStatusCard
        pendingCount={summary.pendingCount}
        partialCount={summary.partialCount}
        paidCount={summary.paidCount}
        waivedCount={summary.waivedCount}
        studentHealth={data.studentHealth}
      />

      {/* Recent Payments */}
      <RecentPaymentsTable payments={recentPayments} />
    </div>
  );
}
