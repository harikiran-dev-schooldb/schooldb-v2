"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudentFeeLedger } from "@/features/student-fees/components/StudentFeeLedger";
import { defaultFeeYear, feeIdsForYear, type FeeYearOption } from "@/lib/student-fee-view";
import { subscribeTableRefresh } from "@/lib/table-event";

type StudentFee = {
  id: string;
  active: boolean;
  studentEnrollment: { academicYearId: string };
  feePlan: { academicYearId: string };
};

export function StudentFeeTab({ studentId }: { studentId: string }) {
  const [revision, setRevision] = useState(0);
  const refreshAssignments = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => subscribeTableRefresh("student-fees", refreshAssignments), [refreshAssignments]);
  const [data, setData] = useState<{
    studentId: string;
    revision: number;
    fees: StudentFee[];
    years: FeeYearOption[];
    error: boolean;
  } | null>(null);
  const [selected, setSelected] = useState<{ studentId: string; yearId: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [feesResponse, yearsResponse] = await Promise.all([
          fetch("/api/v1/student-fees?studentId=" + encodeURIComponent(studentId), {
            cache: "no-store",
            signal: controller.signal,
          }),
          fetch("/api/v1/academic-years/options", {
            cache: "no-store",
            signal: controller.signal,
          }),
        ]);
        const [fees, years] = await Promise.all([feesResponse.json(), yearsResponse.json()]);
        if (
          !feesResponse.ok ||
          !yearsResponse.ok ||
          !fees.success ||
          !years.success ||
          !Array.isArray(fees.data) ||
          !Array.isArray(years.data)
        ) {
          throw Error("Fee details unavailable");
        }
        if (!controller.signal.aborted) {
          setData({ studentId, revision, fees: fees.data, years: years.data, error: false });
        }
      } catch {
        if (!controller.signal.aborted) {
          setData({ studentId, revision, fees: [], years: [], error: true });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [studentId, revision]);

  const current = data?.studentId === studentId && data.revision === revision ? data : null;
  const years = useMemo(
    () =>
      current
        ? [...current.years]
            .filter((y) => y.active || feeIdsForYear(current.fees, y.id).length > 0)
            .sort((a, b) => b.startDate.localeCompare(a.startDate))
        : [],
    [current],
  );
  const yearId =
    selected?.studentId === studentId && years.some((y) => y.id === selected.yearId)
      ? selected.yearId
      : defaultFeeYear(years, current?.fees ?? []);
  const ids = useMemo(() => feeIdsForYear(current?.fees ?? [], yearId), [current, yearId]);

  if (!current) {
    return (
      <div role="status" className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
        Loading fee details…
      </div>
    );
  }
  if (current.error) {
    return (
      <div role="alert" className="rounded-2xl border bg-card p-6 text-sm">
        Fee details unavailable.{" "}
        <Button size="sm" variant="outline" onClick={() => setRevision((r) => r + 1)}>
          Retry
        </Button>
      </div>
    );
  }
  if (!years.length) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
        No accessible academic year or assigned fee plan.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="premium-card flex flex-col gap-3 rounded-2xl border border-border/85 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
            <CalendarDays className="size-4.5" />
          </div>
          <div>
            <p className="text-sm font-semibold">Academic year</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Totals, installments, and payment history belong to the selected year.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={refreshAssignments}>
          <RefreshCw className="size-4" />Refresh plans
        </Button>
        <Select value={yearId} onValueChange={(id) => setSelected({ studentId, yearId: id })}>
          <SelectTrigger aria-label="Fee academic year" className="h-11 w-full sm:h-9 sm:w-56">
            <SelectValue placeholder="Select academic year" />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y.id} value={y.id}>
                {y.label}
                {y.active ? " (Current)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        </div>
      </div>
      {ids.length ? (
        <StudentFeeLedger
          key={studentId + ":" + yearId}
          studentFeeIds={ids}
          hideStudentHeader
          onRefresh={refreshAssignments}
        />
      ) : (
        <div className="rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
          No fee plan assigned for {years.find((y) => y.id === yearId)?.label ?? "this academic year"}.
          Select another recorded year to review historical fees.
        </div>
      )}
    </div>
  );
}
