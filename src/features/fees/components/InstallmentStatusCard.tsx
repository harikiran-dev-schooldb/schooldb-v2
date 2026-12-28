"use client";

import { useState } from "react";
import {
  CheckCircle2,
  CircleDollarSign,
  CircleOff,
  Clock3,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { FeeStudentHealthSummary } from "../services/fee-student-health.core";

type Props = {
  pendingCount: number;
  partialCount: number;
  paidCount: number;
  waivedCount: number;
  studentHealth?: FeeStudentHealthSummary;
};

export function InstallmentStatusCard({
  pendingCount,
  partialCount,
  paidCount,
  waivedCount,
  studentHealth,
}: Props) {
  const [selectedTerm, setSelectedTerm] = useState("ALL");
  const terms = studentHealth?.terms ?? [];
  const activeBucket =
    studentHealth && selectedTerm !== "ALL"
      ? (terms.find((term) => term.key === selectedTerm) ?? studentHealth.all)
      : (studentHealth?.all ?? null);

  const effectivePending = activeBucket ? activeBucket.pendingCount : pendingCount;
  const effectivePartial = activeBucket ? activeBucket.partialCount : partialCount;
  const effectivePaid = activeBucket ? activeBucket.paidCount : paidCount;
  const effectiveWaived = activeBucket ? activeBucket.waivedCount : waivedCount;
  const totalCount =
    effectivePending + effectivePartial + effectivePaid + effectiveWaived;

  const badgePercentage = activeBucket
    ? Math.round(activeBucket.collectionEfficiency)
    : totalCount > 0
      ? Math.round((effectivePaid / totalCount) * 100)
      : 0;

  const isStudentMode = Boolean(activeBucket);

  const items = [
    {
      label: "Pending",
      value: effectivePending,
      description: isStudentMode ? "₹0 paid toward balance" : "Awaiting payment",
      icon: Clock3,
      iconClass:
        "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
      valueClass: "text-rose-600 dark:text-rose-400",
    },
    {
      label: "Partial",
      value: effectivePartial,
      description: isStudentMode ? "Partial balance remaining" : "Partially paid",
      icon: CircleDollarSign,
      iconClass:
        "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
      valueClass: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "Paid",
      value: effectivePaid,
      description: isStudentMode ? "Fully settled" : "Fully collected",
      icon: CheckCircle2,
      iconClass:
        "bg-teal-500/12 text-teal-600 dark:bg-teal-500/20 dark:text-teal-300",
      valueClass: "text-teal-600 dark:text-teal-400",
    },
    {
      label: "Waived",
      value: effectiveWaived,
      description: isStudentMode ? "100% waived" : "Payment waived",
      icon: CircleOff,
      iconClass: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
      valueClass: "text-indigo-600 dark:text-indigo-300",
    },
  ];

  return (
    <Card className="premium-card overflow-hidden rounded-2xl bg-card">
      <CardHeader className="flex flex-col gap-3 border-b border-border/80 bg-card px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Student Health
          </p>
          <CardTitle className="mt-0.5 text-base font-bold tracking-tight">
            {isStudentMode ? "Student Fee Status" : "Installment Status"}
          </CardTitle>

          <p className="mt-0.5 text-xs text-muted-foreground">
            {isStudentMode
              ? "Each student is counted once by combined fee status for the selected term."
              : "Breakdown of fee installment statuses (% of installments fully paid)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {terms.length > 0 ? (
            <Select
              value={activeBucket?.key ?? "ALL"}
              onValueChange={setSelectedTerm}
            >
              <SelectTrigger
                aria-label="Filter student fee status by term"
                className="h-9 w-auto min-w-[132px] max-w-[200px] rounded-xl border-border/80 bg-card px-3 text-xs font-semibold shadow-xs sm:h-9 sm:text-xs"
              >
                <SelectValue placeholder="All terms" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="ALL">All terms</SelectItem>
                {terms.map((term) => (
                  <SelectItem key={term.key} value={term.key}>
                    {term.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <div className="w-fit rounded-xl bg-teal-500/12 px-3 py-1.5 text-sm ring-1 ring-teal-500/15 dark:bg-teal-500/20 dark:ring-teal-400/20">
            <span className="font-bold text-teal-700 tabular-nums dark:text-teal-300">
              {badgePercentage}%
            </span>
            <span className="ml-1.5 text-xs text-muted-foreground">
              {isStudentMode ? "value collected" : "of installments fully paid"}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {totalCount > 0 ? (
          <div className="border-b border-border/60 bg-muted/15 px-5 py-3 sm:px-6">
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={`Student fee status distribution: ${effectivePaid} paid, ${effectivePartial} partial, ${effectivePending} pending, ${effectiveWaived} waived`}
            >
              {effectivePaid > 0 ? (
                <div
                  className="bg-teal-500 transition-all duration-300"
                  style={{ width: `${(effectivePaid / totalCount) * 100}%` }}
                  title={`Paid: ${effectivePaid}`}
                />
              ) : null}
              {effectivePartial > 0 ? (
                <div
                  className="bg-amber-500 transition-all duration-300"
                  style={{ width: `${(effectivePartial / totalCount) * 100}%` }}
                  title={`Partial: ${effectivePartial}`}
                />
              ) : null}
              {effectivePending > 0 ? (
                <div
                  className="bg-rose-500 transition-all duration-300"
                  style={{ width: `${(effectivePending / totalCount) * 100}%` }}
                  title={`Pending: ${effectivePending}`}
                />
              ) : null}
              {effectiveWaived > 0 ? (
                <div
                  className="bg-indigo-500 transition-all duration-300"
                  style={{ width: `${(effectiveWaived / totalCount) * 100}%` }}
                  title={`Waived: ${effectiveWaived}`}
                />
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="grid sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item, index) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className={`p-5 transition-colors hover:bg-muted/20 ${
                  index < items.length - 1
                    ? "border-b border-border/60 sm:border-r xl:border-b-0"
                    : ""
                } ${index === 1 ? "sm:border-r-0 xl:border-r" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex size-10 items-center justify-center rounded-xl ${item.iconClass}`}
                  >
                    <Icon className="size-5" />
                  </div>

                  <p
                    className={`text-2xl font-bold tracking-tight tabular-nums ${item.valueClass}`}
                  >
                    {item.value.toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="mt-4">
                  <p className="text-sm font-semibold text-foreground">
                    {item.label}
                  </p>

                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-border/60 bg-muted/15 px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isStudentMode
                ? `Total students · ${activeBucket?.label ?? "All terms"}`
                : "Total installments"}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {activeBucket ? (
                <p className="text-xs font-medium tabular-nums text-muted-foreground">
                  ₹{Math.round(activeBucket.totalPaid).toLocaleString("en-IN")} / ₹
                  {Math.round(activeBucket.totalPayable).toLocaleString("en-IN")}
                </p>
              ) : null}
              <p className="text-base font-bold tabular-nums">
                {totalCount.toLocaleString("en-IN")}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
