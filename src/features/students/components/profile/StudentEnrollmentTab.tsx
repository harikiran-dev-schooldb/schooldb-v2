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
          <div className="hidden overflow-hidden rounded-2xl border bg-card shadow-xs md:block">
            <div className="flex items-center justify-between border-b bg-muted/20 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <GraduationCap className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Enrollment History</h2>
                  <p className="text-xs text-muted-foreground">
                    Academic year progression, class placement, and roll numbers
                  </p>
                </div>
              </div>
              <span className="rounded-full border bg-background px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                {enrollments.length}{" "}
                {enrollments.length === 1 ? "year" : "years"}
              </span>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/20 text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3 text-left font-semibold">
                    Academic Year
                  </th>
                  <th className="px-5 py-3 text-left font-semibold">Class</th>
                  <th className="px-5 py-3 text-left font-semibold">Section</th>
                  <th className="px-5 py-3 text-left font-semibold">Roll No</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {enrollments.map((item, index) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <CalendarDays className="size-4 text-indigo-600 dark:text-indigo-400" />
                        <span className="font-semibold tabular-nums">
                          {item.academicYear.name}
                        </span>
                        {index === 0 && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                            Latest
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300">
                        {item.class.name}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <UsersRound className="size-3.5 text-muted-foreground" />
                        <span className="font-medium">{item.section.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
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
                className="rounded-2xl border bg-card p-4 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                      <CalendarDays className="size-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Academic Year
                      </p>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold tabular-nums">
                          {item.academicYear.name}
                        </p>
                        {index === 0 && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                            Latest
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300">
                    {item.class.name}
                  </span>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-3 border-t pt-3.5">
                  <div>
                    <p className="text-xs text-muted-foreground">Section</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <UsersRound className="size-3.5 text-muted-foreground" />
                      <p className="text-sm font-medium">{item.section.name}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Roll Number</p>
                    <div className="mt-1 flex items-center gap-1.5 tabular-nums">
                      <Hash className="size-3.5 text-muted-foreground" />
                      <p className="text-sm font-medium">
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
