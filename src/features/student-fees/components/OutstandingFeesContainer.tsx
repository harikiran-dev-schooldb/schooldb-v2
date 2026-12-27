"use client";

import type { ColumnSort } from "@/lib/column-sort";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";

import { OutstandingFeesSummary } from "@/features/student-fees/components/OutstandingFeesSummary";
import { OutstandingFeesSearch } from "@/features/student-fees/components/OutstandingFeesSearch";
import { OutstandingFeesTable } from "@/features/student-fees/components/OutstandingFeesTable";
import { RecordFeePaymentDialog } from "@/features/student-fees/components/RecordFeePaymentDialog";

import type {
  OutstandingFeesData,
  OutstandingRow,
} from "@/features/student-fees/types/outstanding-fees";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ManualFeeReminderButton } from "@/features/fees/components/ManualFeeReminderButton";
import { OverdueWhatsAppRecoveryButton } from "@/features/fees/components/OverdueWhatsAppRecoveryButton";

type Props = {
  schoolSlug: string;
  initialAcademicYearId?: string;
  initialInstallmentName?: string;
  canSendReminders?: boolean;
  canCollect?: boolean;
  allowPartialTermPayments?: boolean;
};

const PAGE_SIZE = 25;

export function OutstandingFeesContainer({
  schoolSlug,
  initialAcademicYearId = "",
  initialInstallmentName = "",
  canSendReminders = false,
  canCollect = true,
  allowPartialTermPayments = false,
}: Props) {
  const [data, setData] = useState<OutstandingFeesData | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [academicYearId, setAcademicYearId] = useState(initialAcademicYearId);
  const [installmentName, setInstallmentName] = useState(initialInstallmentName);
  const [installmentOptions, setInstallmentOptions] = useState<string[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");

  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<ColumnSort>(null);

  const [selectedRow, setSelectedRow] = useState<OutstandingRow | null>(null);

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);

  async function loadOutstanding(
    searchValue = "",
    pageValue = 1,
    academicYearValue = academicYearId,
    installmentValue = installmentName,
    classValue = classId,
    sectionValue = sectionId,
    sortValue: ColumnSort = sort,
  ) {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();

      if (searchValue.trim()) {
        params.set("search", searchValue.trim());
      }
      if (academicYearValue) params.set("academicYearId", academicYearValue);
      if (installmentValue) params.set("installmentName", installmentValue);
      if (classValue) params.set("classId", classValue);
      if (sectionValue) params.set("sectionId", sectionValue);

      params.set("page", String(pageValue));

      params.set("pageSize", String(PAGE_SIZE));
      if (sortValue) { params.set("sortBy", sortValue.column); params.set("sortOrder", sortValue.direction); }

      const response = await fetch(
        `/api/v1/fees/outstanding?${params.toString()}`,
        {
          cache: "no-store",
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        setError(result.message || "Failed to load outstanding fees.");
        return;
      }

      setData(result.data);
      setPage(pageValue);
    } catch {
      setError("Failed to load outstanding fees.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function initialLoad() {
      try {
        const params = new URLSearchParams();

        params.set("page", "1");
        params.set("pageSize", String(PAGE_SIZE));
        if (initialAcademicYearId) {
          params.set("academicYearId", initialAcademicYearId);
        }
        if (initialInstallmentName) {
          params.set("installmentName", initialInstallmentName);
        }

        const response = await fetch(
          `/api/v1/fees/outstanding?${params.toString()}`,
          {
            cache: "no-store",
          },
        );

        const result = await response.json();

        if (cancelled) return;

        if (!response.ok || !result.success) {
          setError(result.message || "Failed to load outstanding fees.");
          return;
        }

        setData(result.data);
        setPage(1);
      } catch {
        if (!cancelled) {
          setError("Failed to load outstanding fees.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void initialLoad();

    return () => {
      cancelled = true;
    };
  }, [initialAcademicYearId, initialInstallmentName]);

  useEffect(() => {
    if (!academicYearId) {
      return;
    }

    const controller = new AbortController();

    async function loadInstallmentOptions() {
      try {
        const params = new URLSearchParams({ academicYearId });
        const response = await fetch(
          `/api/v1/fees/outstanding/installment-options?${params.toString()}`,
          { cache: "no-store", signal: controller.signal },
        );
        const result = await response.json();

        if (response.ok && result.success && Array.isArray(result.data)) {
          setInstallmentOptions(result.data);
        }
      } catch (optionError) {
        if (!(optionError instanceof DOMException && optionError.name === "AbortError")) {
          setInstallmentOptions([]);
        }
      }
    }

    void loadInstallmentOptions();
    return () => controller.abort();
  }, [academicYearId]);

  function handleSearch() {
    void loadOutstanding(search, 1);
  }

  function handleCollect(row: OutstandingRow) {
    setSelectedRow(row);
    setPaymentDialogOpen(true);
  }

  function handlePaymentDialogChange(open: boolean) {
    setPaymentDialogOpen(open);

    if (!open) {
      setSelectedRow(null);
    }
  }

  function handlePaymentSuccess() {
    setSelectedRow(null);

    /*
     * Reload the current page after payment.
     */
    void loadOutstanding(search, page);
  }

  if (loading && !data) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-500/10">
          <Loader2 className="size-6 animate-spin text-amber-600" />
        </div>
        <h2 className="mt-5 font-semibold">Loading outstanding fees</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Retrieving pending student fee installments...
        </p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="mx-auto max-w-lg overflow-hidden rounded-2xl border-destructive/20">
        <CardContent className="flex flex-col items-center px-6 py-12 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10">
            <AlertCircle className="size-6 text-destructive" />
          </div>
          <h2 className="mt-5 font-semibold">Unable to load outstanding fees</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{error}</p>
          <Button className="mt-6 rounded-xl" onClick={() => void loadOutstanding(search, page)}>
            <RefreshCw className="mr-2 size-4" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return null;
  }



  return (
    <div className="space-y-6">
      <OutstandingFeesSummary summary={data.summary} />

      <OutstandingFeesSearch
        value={search}
        loading={loading}
        onChange={setSearch}
        academicYearId={academicYearId}
        installmentName={installmentName}
        installmentOptions={installmentOptions}
        classId={classId}
        sectionId={sectionId}
        onAcademicYearChange={(value) => {
          setAcademicYearId(value);
          setInstallmentName("");
          setInstallmentOptions([]);
        }}
        onInstallmentChange={setInstallmentName}
        onClassChange={(value) => {
          setClassId(value);
          setSectionId("");
        }}
        onSectionChange={setSectionId}
        onSearch={handleSearch}
      />

      {canSendReminders && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/15 bg-gradient-to-r from-primary/[0.07] via-card to-card p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Overdue fee reminders &amp; WhatsApp recovery
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Send in-app push reminders or open pre-filled WhatsApp recovery
              messages (₹0 fee, no Meta template cost).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OverdueWhatsAppRecoveryButton
              schoolSlug={schoolSlug}
              filters={{
                search: search.trim() || undefined,
                academicYearId: academicYearId || undefined,
                installmentName: installmentName || undefined,
                classId: classId || undefined,
                sectionId: sectionId || undefined,
              }}
            />
            <ManualFeeReminderButton
              schoolSlug={schoolSlug}
              filters={{
                search: search.trim() || undefined,
                academicYearId: academicYearId || undefined,
                installmentName: installmentName || undefined,
                classId: classId || undefined,
                sectionId: sectionId || undefined,
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <Card className="rounded-2xl border-destructive/20 bg-destructive/5">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <AlertCircle className="size-5 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
            <Button variant="outline" size="sm" className="rounded-lg" onClick={() => void loadOutstanding(search, page)} disabled={loading}>
              <RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`} />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <OutstandingFeesTable
        rows={data.rows}
        onCollect={handleCollect}
        canCollect={canCollect}
        sort={sort}
        onSortChange={next => { setSort(next); void loadOutstanding(search, 1, academicYearId, installmentName, classId, sectionId, next); }}
        serverPagination={data.pagination ? { page: data.pagination.page, pageSize: data.pagination.pageSize, totalItems: data.pagination.total } : undefined}
        onPageChange={next => void loadOutstanding(search, next)}
      />

      {canCollect && selectedRow && (
        <RecordFeePaymentDialog
          open={paymentDialogOpen}
          onOpenChange={handlePaymentDialogChange}
          schoolSlug={schoolSlug}
          studentEnrollmentId={selectedRow.studentEnrollmentId}
          allowPartialTermPayments={allowPartialTermPayments}
          installments={[
            {
              id: selectedRow.id,
              name: selectedRow.installmentName,
              payableAmount: selectedRow.payableAmount,
              paidAmount: selectedRow.paidAmount,
              outstanding: selectedRow.outstanding,
            },
          ]}
          onSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
}
