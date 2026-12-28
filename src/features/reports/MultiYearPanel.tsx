import Link from "next/link";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getMultiYearComparison, type ComparisonPermissions } from "./multiyear.service";

type Props = {
  schoolId: string;
  schoolSlug: string;
  academicYearId: string;
  syllabusId?: string;
  branchId?: string;
  classId?: string;
  sectionId?: string;
  from: string;
  to: string;
  permissions: ComparisonPermissions;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function fmt(value: number | null, unit: string) {
  return value === null
    ? "Not available"
    : unit === "INR"
      ? inr.format(value)
      : value.toLocaleString("en-IN") + (unit === "%" ? "%" : "");
}

export async function MultiYearPanel({
  schoolId,
  schoolSlug,
  permissions,
  ...scope
}: Props) {
  const data = await getMultiYearComparison(schoolId, scope, permissions).catch(
    () => null,
  );
  if (!data) {
    return (
      <Card className="border-border/80 bg-card shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-bold">
            Multi-year intelligence
          </CardTitle>
          <CardDescription>
            Comparison unavailable. Check for a preceding academic year and matching date window.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const query = new URLSearchParams({
    academicYearId: scope.academicYearId,
    from: scope.from,
    to: scope.to,
    ...(scope.syllabusId ? { syllabusId: scope.syllabusId } : {}),
    ...(scope.branchId ? { branchId: scope.branchId } : {}),
    ...(scope.classId ? { classId: scope.classId } : {}),
    ...(scope.sectionId ? { sectionId: scope.sectionId } : {}),
  });

  return (
    <Card
      aria-label="Multi-year intelligence"
      className="overflow-hidden border-border/80 bg-card shadow-xs"
    >
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 bg-card px-5 py-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
            Year-on-year comparison
          </p>
          <CardTitle className="mt-0.5 text-lg font-extrabold tracking-tight">
            Multi-year school intelligence
          </CardTitle>
          <CardDescription className="mt-1">
            Equal elapsed periods ({data.windows.days} days) ·{" "}
            {data.previousYear}: {data.windows.previousFrom} –{" "}
            {data.windows.previousTo} · {data.currentYear}:{" "}
            {data.windows.currentFrom} – {data.windows.currentTo}
          </CardDescription>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0 print:hidden">
          <Link href={`/api/v1/reports/${schoolSlug}/multi-year?${query}`}>
            <Download className="size-4" />
            Download Excel
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="overflow-x-auto rounded-xl border border-border/75">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-muted/45 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Measure</th>
                <th className="px-4 py-3 text-right">{data.previousYear}</th>
                <th className="px-4 py-3 text-right">{data.currentYear}</th>
                <th className="px-4 py-3 text-right">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {data.metrics.map((row) => (
                <tr key={row.label} className="transition-colors hover:bg-muted/25">
                  <td className="px-4 py-3 font-semibold text-foreground">
                    {row.label}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                    {fmt(row.previous, row.unit)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-foreground">
                    {fmt(row.current, row.unit)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-foreground">
                    {row.unit === "%"
                      ? row.change === null
                        ? "—"
                        : `${row.change} pp`
                      : fmt(row.change, row.unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data.cohorts.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-foreground">
              Student journeys · previous-year cohort
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                ["Returned", data.totals.returned],
                ["Graduated", data.totals.graduated],
                ["New to year (all)", data.newToYear],
                [
                  "Retention",
                  data.retention === null ? "—" : `${data.retention}%`,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-border/75 bg-muted/25 p-3"
                >
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {label}
                  </p>
                  <p className="mt-1 text-xl font-extrabold tracking-tight tabular-nums text-foreground">
                    {value}
                  </p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto rounded-xl border border-border/75">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-muted/45 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Previous class</th>
                    <th className="px-4 py-3 text-right">Cohort</th>
                    <th className="px-4 py-3 text-right">Returned</th>
                    <th className="px-4 py-3 text-right">Promoted</th>
                    <th className="px-4 py-3 text-right">Same class</th>
                    <th className="px-4 py-3 text-right">Graduated</th>
                    <th className="px-4 py-3 text-right">No next</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.cohorts.map((row) => (
                    <tr
                      key={row.className}
                      className="transition-colors hover:bg-muted/25"
                    >
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {row.className}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.previous}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.returned}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.promoted}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.detained}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.graduated}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.notReturned}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="text-[11px] leading-5 text-muted-foreground">
          Returning and new-to-year counts include all recorded target-year enrollments, including later leavers; they may differ from the active roster. Enrollment and ledger totals describe year rosters and the recorded ledger today, not reconstructed historical balances. Retention excludes recorded graduates; a missing next enrollment does not prove dropout. Subject pass rate is based on individual scored marks, not annual promotion decisions. Changes in percentages are percentage points.
        </p>
      </CardContent>
    </Card>
  );
}
