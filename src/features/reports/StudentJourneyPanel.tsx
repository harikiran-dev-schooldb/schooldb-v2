import Link from "next/link";
import { CalendarDays, Compass, TrendingDown, TrendingUp } from "lucide-react";
import { getStudentJourney } from "./student-journey.service";

export async function StudentJourneyPanel({
  schoolId,
  schoolSlug,
  studentId,
  academicYearId,
}: {
  schoolId: string;
  schoolSlug: string;
  studentId: string;
  academicYearId: string;
}) {
  const journey = await getStudentJourney(schoolId, studentId, academicYearId);
  if (!journey) return null;

  return (
    <section
      className="mx-auto my-4 max-w-6xl overflow-hidden rounded-2xl border bg-card shadow-sm print:hidden"
      aria-label="Student academic journey"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/20 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/25">
            <Compass className="size-4.5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
              Multi-Year Progression
            </p>
            <h2 className="text-base font-bold tracking-tight">
              Student Academic Journey
            </h2>
          </div>
        </div>
        <span className="rounded-full border bg-background px-3 py-1 text-xs font-semibold tabular-nums text-muted-foreground">
          {journey.years.length} {journey.years.length === 1 ? "year" : "years"}
        </span>
      </div>

      <div className="space-y-5 p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {journey.years.map((year) => {
            const isSelected = year.id === academicYearId;
            return (
              <Link
                key={year.id}
                href={`/${schoolSlug}/students/${studentId}/academic-performance?academicYearId=${encodeURIComponent(year.id)}`}
                className={`group rounded-2xl border p-4 transition-all ${
                  isSelected
                    ? "border-indigo-500/50 bg-indigo-500/[0.06] ring-1 ring-indigo-500/30 dark:bg-indigo-500/15"
                    : "bg-muted/15 hover:border-indigo-500/35 hover:bg-muted/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums">
                    <CalendarDays className="size-4 text-indigo-600 dark:text-indigo-400" />
                    {year.name}
                  </span>
                  {year.active ? (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                      Active
                    </span>
                  ) : (
                    <span className="rounded-full border bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Closed
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  {year.className} · {year.sectionName}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {year.promotionLinked
                    ? "Linked to prior enrollment"
                    : "Standalone enrollment"}
                </p>
              </Link>
            );
          })}
        </div>

        {journey.previous && (
          <div className="space-y-3 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                Matched Subject Evidence ·{" "}
                <span className="text-indigo-600 dark:text-indigo-400">
                  {journey.previous} → {journey.selected}
                </span>
              </h3>
            </div>

            {journey.subjects.length ? (
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/25 text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 text-center font-semibold">
                        Matched Exams
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Previous
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Selected
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Change (pp)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {journey.subjects.map((s) => {
                      const positive = s.change > 0;
                      const negative = s.change < 0;
                      return (
                        <tr
                          key={s.subjectId}
                          className="transition-colors hover:bg-muted/25"
                        >
                          <td className="px-4 py-3 font-semibold">
                            {s.subjectName}
                          </td>
                          <td className="px-4 py-3 text-center tabular-nums text-muted-foreground">
                            {s.examCount}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {s.previous}%
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            {s.current}%
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                                positive
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                                  : negative
                                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
                                    : "border-border bg-muted text-muted-foreground"
                              }`}
                            >
                              {positive ? (
                                <TrendingUp className="size-3" />
                              ) : negative ? (
                                <TrendingDown className="size-3" />
                              ) : null}
                              {positive ? "+" : ""}
                              {s.change}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                No unambiguous matching numeric assessments available.
              </p>
            )}
            <p className="text-[11px] leading-5 text-muted-foreground">
              Same student, subject ID and normalized completed exam name; equal
              weight for matched exam percentages. Missing, duplicate, absent,
              exempted and invalid marks are excluded. Different class curricula
              and difficulty prevent interpreting changes as causal evidence or
              annual promotion decisions.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
