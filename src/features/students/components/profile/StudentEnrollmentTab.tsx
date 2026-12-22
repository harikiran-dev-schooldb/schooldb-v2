"use client";

import { CalendarDays, GraduationCap, Hash, UsersRound } from "lucide-react";

type Enrollment = {
  id: string;
  rollNo: string | null;
  academicYear: { id: string; name: string };
  class: { id: string; name: string };
  section: { id: string; name: string };
};

type Student = {
  enrollments: Enrollment[];
};

type Props = {
  student: Student;
};

export function StudentEnrollmentTab({ student }: Props) {
  const enrollments = student.enrollments;

  return (
    <div className="space-y-4">
      {enrollments.length === 0 ? (
        <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-dashed bg-card">
          <div className="max-w-sm px-6 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted">
              <GraduationCap className="size-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-semibold">No enrollment records</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              There are no enrollment records available for this student.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="premium-card hidden overflow-hidden rounded-2xl border border-border/85 md:block">
            <div className="flex items-center justify-between border-b border-border/75 bg-muted/30 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8.5 items-center justify-center rounded-lg bg-secondary text-primary">
                  <GraduationCap className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Enrollment History</h2>
                  <p className="text-xs text-muted-foreground">
                    Academic year progression, class placement, and roll numbers
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-primary/25 bg-card px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground/80">
                {enrollments.length}{" "}
                {enrollments.length === 1 ? "year" : "years"}
              </span>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-primary/25 bg-[var(--workspace-table-heading)] text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/75">
                  <th className="px-5 py-2.5 text-left font-bold">
                    Academic Year
                  </th>
                  <th className="px-5 py-2.5 text-left font-bold">Class</th>
                  <th className="px-5 py-2.5 text-left font-bold">Section</th>
                  <th className="px-5 py-2.5 text-left font-bold">Roll No</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {enrollments.map((item, index) => (
                  <tr
                    key={item.id}
                    className="transition-colors odd:bg-card even:bg-muted/20 hover:bg-secondary/30"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <CalendarDays className="size-4 text-primary" />
                        <span className="font-semibold tabular-nums">
                          {item.academicYear.name}
                        </span>
                        {index === 0 && (
                          <span className="rounded-full border border-emerald-300/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Latest
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center rounded-lg border border-primary/25 bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                        {item.class.name}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <UsersRound className="size-3.5 text-muted-foreground" />
                        <span className="font-medium">{item.section.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <Hash className="size-3.5 text-muted-foreground" />
                        <span className="font-medium">
                          {item.rollNo ?? "—"}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid gap-3 md:hidden">
            {enrollments.map((item, index) => (
              <div
                key={item.id}
                className="premium-card rounded-2xl border border-border/85 border-l-[3.5px] border-l-primary p-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8.5 items-center justify-center rounded-lg bg-secondary text-primary">
                      <CalendarDays className="size-4" />
                    </div>
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                        Academic Year
                      </p>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold tabular-nums">
                          {item.academicYear.name}
                        </p>
                        {index === 0 && (
                          <span className="rounded-full border border-emerald-300/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Latest
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg border border-primary/25 bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                    {item.class.name}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border/75 pt-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Section</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <UsersRound className="size-3.5 text-muted-foreground" />
                      <p className="text-sm font-semibold">{item.section.name}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Roll Number</p>
                    <div className="mt-1 flex items-center gap-1.5 tabular-nums">
                      <Hash className="size-3.5 text-muted-foreground" />
                      <p className="text-sm font-semibold">
                        {item.rollNo ?? "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
