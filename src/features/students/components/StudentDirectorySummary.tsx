"use client";

import {
  CalendarCheck2,
  GraduationCap,
  IndianRupee,
  UserRound,
  Users,
  WalletCards,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { subscribeTableRefresh } from "@/lib/table-event";

type GenderFilter = "ALL" | "MALE" | "FEMALE" | "OTHER";
type RteFilter = "ALL" | "RTE" | "NON_RTE";

type Summary = {
  academicYearName: string | null;
  activeStudents: number;
  genderCounts: { male: number; female: number; other: number };
  attendance: {
    present: number;
    marked: number;
    percentage: number;
  } | null;
  fees: { paid: number; outstanding: number } | null;
  classes: Array<{
    classId: string;
    className: string;
    branchName: string;
    syllabusName: string;
    students: number;
    attendancePresent: number;
    attendanceMarked: number;
    attendancePercentage: number | null;
    feesPaid: number;
    feesOutstanding: number;
  }>;
};

type Props = {
  syllabusId: string;
  branchId: string;
  classId: string;
  sectionId: string;
  gender: GenderFilter;
  rteFilter: RteFilter;
};

function number(value: number) {
  return value.toLocaleString("en-IN");
}

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function StudentDirectorySummary({
  syllabusId,
  branchId,
  classId,
  sectionId,
  gender,
  rteFilter,
}: Props) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadVersion, setReloadVersion] = useState(0);

  const reload = useCallback(() => {
    setReloadVersion((version) => version + 1);
  }, []);

  useEffect(() => subscribeTableRefresh("students", reload), [reload]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSummary() {
      setLoading(true);
      const params = new URLSearchParams();
      if (syllabusId) params.set("syllabusId", syllabusId);
      if (branchId) params.set("branchId", branchId);
      if (classId) params.set("classId", classId);
      if (sectionId) params.set("sectionId", sectionId);
      if (gender !== "ALL") params.set("gender", gender);
      if (rteFilter !== "ALL") {
        params.set("isRte", String(rteFilter === "RTE"));
      }

      try {
        const response = await fetch(`/api/v1/students/summary?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Unable to load student summary.");
        }
        setSummary(result.data);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setSummary(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSummary();
    return () => controller.abort();
  }, [
    syllabusId,
    branchId,
    classId,
    sectionId,
    gender,
    rteFilter,
    reloadVersion,
  ]);

  if (loading && !summary) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-2xl border border-border/60 bg-muted/40"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-border/60 bg-muted/40" />
      </div>
    );
  }

  if (!summary) return null;

  const cards = [
    {
      title: "Active students",
      value: number(summary.activeStudents),
      description: `${number(summary.classes.length)} class${summary.classes.length === 1 ? "" : "es"} in scope`,
      icon: Users,
      iconClass: "bg-secondary text-primary",
    },
    {
      title: "Gender split",
      value: `${number(summary.genderCounts.female)} / ${number(summary.genderCounts.male)}`,
      description: `Female / Male${summary.genderCounts.other ? ` · ${number(summary.genderCounts.other)} other` : ""}`,
      icon: UserRound,
      iconClass: "bg-secondary text-primary",
    },
    ...(summary.attendance
      ? [
          {
            title: "Attendance",
            value: summary.attendance.marked > 0 ? `${summary.attendance.percentage}%` : "—",
            description:
              summary.attendance.marked > 0
                ? `${number(summary.attendance.present)} present of ${number(summary.attendance.marked)} marked`
                : "Not marked today",
            icon: CalendarCheck2,
            iconClass:
              summary.attendance.marked > 0 && summary.attendance.percentage < 90
                ? "bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                : "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
          },
        ]
      : []),
    ...(summary.fees
      ? [
          {
            title: "Fees paid",
            value: money(summary.fees.paid),
            description: summary.academicYearName ?? "Active academic year",
            icon: IndianRupee,
            iconClass:
              "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
          },
          {
            title: "Outstanding fees",
            value: money(summary.fees.outstanding),
            description: "Remaining amount to collect",
            icon: WalletCards,
            iconClass:
              "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
          },
        ]
      : []),
  ];

  const totalStudents = summary.classes.reduce((sum, item) => sum + item.students, 0);
  const totalPresent = summary.classes.reduce((sum, item) => sum + item.attendancePresent, 0);
  const totalMarked = summary.classes.reduce((sum, item) => sum + item.attendanceMarked, 0);
  const totalAttPct = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 1000) / 10 : null;
  const totalPaid = summary.classes.reduce((sum, item) => sum + item.feesPaid, 0);
  const totalOutstanding = summary.classes.reduce((sum, item) => sum + item.feesOutstanding, 0);

  return (
    <div className="space-y-4">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.title} className="premium-card overflow-hidden rounded-2xl border border-border/85">
              <CardContent className="p-3.5 sm:p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted-foreground">
                      {card.title}
                    </p>
                    <p className="mt-1.5 break-all text-lg font-black leading-tight tracking-tight tabular-nums text-foreground sm:text-xl">
                      {card.value}
                    </p>
                  </div>
                  <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${card.iconClass}`}>
                    <Icon className="size-4.5" />
                  </div>
                </div>
                <p className="mt-2 truncate text-xs text-muted-foreground">
                  {card.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <div className="flex flex-col gap-1 border-b border-border/75 bg-muted/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <GraduationCap className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-foreground">
                Class-wise summary
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Active students{summary.academicYearName ? ` · ${summary.academicYearName}` : ""}
              </p>
            </div>
          </div>
          <span className="w-fit rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
            {number(summary.classes.length)} class{summary.classes.length === 1 ? "" : "es"}
          </span>
        </div>

        {summary.classes.length ? (
          <Table>
            <TableHeader className="bg-[var(--workspace-table-heading)]">
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-[11px] font-bold uppercase tracking-[0.06em]">
                  Class
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-[0.06em]">
                  Branch / Syllabus
                </TableHead>
                <TableHead className="text-right text-[11px] font-bold uppercase tracking-[0.06em]">
                  Students
                </TableHead>
                {summary.attendance ? (
                  <TableHead className="text-right text-[11px] font-bold uppercase tracking-[0.06em]">
                    Attendance today
                  </TableHead>
                ) : null}
                {summary.fees ? (
                  <>
                    <TableHead className="text-right text-[11px] font-bold uppercase tracking-[0.06em]">
                      Fees paid
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-bold uppercase tracking-[0.06em]">
                      Outstanding
                    </TableHead>
                  </>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.classes.map((item) => {
                const attPct = item.attendancePercentage;
                const barClass =
                  attPct === null
                    ? "bg-muted"
                    : attPct >= 90
                      ? "bg-emerald-600 dark:bg-emerald-400"
                      : attPct >= 75
                        ? "bg-amber-600 dark:bg-amber-400"
                        : "bg-rose-600 dark:bg-rose-400";

                return (
                  <TableRow
                    key={item.classId}
                    className="transition-colors hover:bg-secondary/20"
                  >
                    <TableCell className="font-semibold text-foreground">
                      {item.className}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.branchName} · {item.syllabusName}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {number(item.students)}
                    </TableCell>
                    {summary.attendance ? (
                      <TableCell className="text-right">
                        {attPct === null ? (
                          <span className="text-xs text-muted-foreground">Not marked</span>
                        ) : (
                          <div className="ml-auto flex max-w-[170px] flex-col items-end gap-1">
                            <span className="text-xs font-semibold tabular-nums text-foreground">
                              {attPct}%{" "}
                              <span className="font-normal text-muted-foreground">
                                ({item.attendancePresent}/{item.attendanceMarked})
                              </span>
                            </span>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full rounded-full ${barClass}`}
                                style={{ width: `${Math.min(100, Math.max(0, attPct))}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </TableCell>
                    ) : null}
                    {summary.fees ? (
                      <>
                        <TableCell className="text-right font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                          {money(item.feesPaid)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                          {money(item.feesOutstanding)}
                        </TableCell>
                      </>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter className="bg-muted/35">
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={2} className="font-bold text-foreground">
                  Total ({number(summary.classes.length)} class{summary.classes.length === 1 ? "" : "es"})
                </TableCell>
                <TableCell className="text-right font-bold tabular-nums text-foreground">
                  {number(totalStudents)}
                </TableCell>
                {summary.attendance ? (
                  <TableCell className="text-right font-bold tabular-nums text-foreground">
                    {totalAttPct === null ? "—" : `${totalAttPct}% (${totalPresent}/${totalMarked})`}
                  </TableCell>
                ) : null}
                {summary.fees ? (
                  <>
                    <TableCell className="text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {money(totalPaid)}
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums text-rose-700 dark:text-rose-400">
                      {money(totalOutstanding)}
                    </TableCell>
                  </>
                ) : null}
              </TableRow>
            </TableFooter>
          </Table>
        ) : (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            No active enrollments match the selected filters.
          </p>
        )}
      </Card>
    </div>
  );
}
