"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  Loader2,
  Percent,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSchool } from "@/contexts/school-context";

type Props = { studentId: string };

type ExamOption = {
  id: string;
  name: string;
  status: string;
  academicYear: { id: string; name: string };
};

type SubjectResult = {
  scheduleId: string;
  subject: { id: string; name: string; code: string | null };
  marksObtained: number | null;
  maxMarks: number;
  passMarks: number | null;
  status: "PENDING" | "PASS" | "FAIL" | "ABSENT" | "EXEMPTED";
  remarks: string | null;
};

type StudentResult = {
  totalObtained: number;
  totalMaxMarks: number;
  subjects: number;
  percentage: number;
  status: "PENDING" | "PASS" | "FAIL";
  subjectResults: SubjectResult[];
};

type ResultsResponse = {
  exams: ExamOption[];
  selectedExamId: string | null;
  result: StudentResult | null;
};

function statusPillClass(status: string) {
  switch (status) {
    case "PASS":
      return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300";
    case "FAIL":
    case "ABSENT":
      return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300";
    default:
      return "border-border bg-muted/60 text-muted-foreground";
  }
}

export function StudentResultsTab({ studentId }: Props) {
  const { school } = useSchool();
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        const query = selectedExamId
          ? `?examId=${encodeURIComponent(selectedExamId)}`
          : "";
        const response = await fetch(
          `/api/v1/students/${studentId}/results${query}`,
          { cache: "no-store" },
        );
        const json = await response.json();
        if (cancelled) return;
        if (!response.ok || !json.success) {
          setData(null);
          return;
        }
        setData(json.data);
        if (!selectedExamId && json.data?.selectedExamId) {
          setSelectedExamId(json.data.selectedExamId);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load student results:", error);
          setData(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [studentId, selectedExamId]);

  const selectedExam = useMemo(
    () =>
      data?.exams.find(
        (exam) => exam.id === (data.selectedExamId || selectedExamId),
      ) ?? null,
    [data, selectedExamId],
  );

  if (loading && !data) {
    return (
      <div className="flex min-h-48 items-center justify-center rounded-2xl border bg-card text-sm text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin" />
        Loading results...
      </div>
    );
  }

  if (!data || data.exams.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
        No exams are available for this student.
      </div>
    );
  }

  const isPass = data.result?.status === "PASS";
  const isFail = data.result?.status === "FAIL";

  return (
    <div className="space-y-4">
      <Card className="premium-card rounded-2xl border border-border/85">
        <CardContent className="flex flex-col gap-3.5 p-3.5 sm:flex-row sm:items-end sm:justify-between sm:p-4">
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Award className="size-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Exam Results</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Select an exam to view subject-wise marks and overall result.
              </p>
            </div>
          </div>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-end">
            <div className="w-full sm:w-72">
              <p className="mb-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Exam
              </p>
              <Select
                value={selectedExamId || data.selectedExamId || undefined}
                onValueChange={setSelectedExamId}
              >
                <SelectTrigger className="h-11 sm:h-9">
                  <SelectValue placeholder="Select exam" />
                </SelectTrigger>
                <SelectContent>
                  {data.exams.map((exam) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.name} · {exam.academicYear.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button asChild className="h-11 sm:h-9">
              <Link
                href={`/${school.slug}/students/${studentId}/academic-performance`}
              >
                <FileText className="size-4" />
                Year report card
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex min-h-40 items-center justify-center rounded-2xl border bg-card text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Loading exam result...
        </div>
      ) : !data.result ? (
        <div className="rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
          No result has been entered for this student in{" "}
          {selectedExam?.name || "the selected exam"}.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="premium-card flex items-start justify-between gap-3 rounded-2xl border border-border/85 border-t-[3px] border-t-primary p-3.5">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Total Marks
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {data.result.totalObtained}
                  <span className="text-sm font-medium text-muted-foreground">
                    {" "}
                    / {data.result.totalMaxMarks}
                  </span>
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <ClipboardCheck className="size-4.5" />
              </div>
            </div>

            <div
              className={`premium-card flex items-start justify-between gap-3 rounded-2xl border border-border/85 border-t-[3px] p-3.5 ${
                isFail ? "border-t-rose-600" : "border-t-emerald-600"
              }`}
            >
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Percentage
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tabular-nums ${
                    isFail
                      ? "text-rose-700 dark:text-rose-400"
                      : "text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {data.result.percentage}%
                </p>
              </div>
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                  isFail
                    ? "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                    : "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                }`}
              >
                <Percent className="size-4.5" />
              </div>
            </div>

            <div className="premium-card flex items-start justify-between gap-3 rounded-2xl border border-border/85 border-t-[3px] border-t-primary/60 p-3.5">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Subjects
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {data.result.subjects}
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Layers className="size-4.5" />
              </div>
            </div>

            <div
              className={`premium-card flex items-start justify-between gap-3 rounded-2xl border border-border/85 border-t-[3px] p-3.5 ${
                isPass
                  ? "border-t-emerald-600"
                  : isFail
                    ? "border-t-rose-600"
                    : "border-t-border"
              }`}
            >
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Overall Result
                </p>
                <div className="mt-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusPillClass(
                      data.result.status,
                    )}`}
                  >
                    {data.result.status}
                  </span>
                </div>
              </div>
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                  isPass
                    ? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                    : isFail
                      ? "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {isFail ? (
                  <XCircle className="size-4.5" />
                ) : (
                  <CheckCircle2 className="size-4.5" />
                )}
              </div>
            </div>
          </div>

          <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
            <CardContent className="p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-muted/30 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
                    <BookOpenCheck className="size-3.5" />
                  </span>
                  <h3 className="text-sm font-semibold">Subject Results</h3>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {selectedExam?.name} · {selectedExam?.academicYear.name}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b-2 border-primary/25 bg-[var(--workspace-table-heading)] text-left text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/75">
                    <tr>
                      <th className="px-5 py-2.5 font-bold">Subject</th>
                      <th className="px-5 py-2.5 text-right font-bold">Marks</th>
                      <th className="px-5 py-2.5 text-right font-bold">Max</th>
                      <th className="px-5 py-2.5 text-right font-bold">Pass</th>
                      <th className="px-5 py-2.5 font-bold">Status</th>
                      <th className="px-5 py-2.5 font-bold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {data.result.subjectResults.map((subject) => (
                      <tr
                        key={subject.scheduleId}
                        className="transition-colors odd:bg-card even:bg-muted/20 hover:bg-secondary/30"
                      >
                        <td className="px-5 py-3.5 font-medium">
                          {subject.subject.name}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                          {subject.status === "ABSENT"
                            ? "AB"
                            : subject.status === "EXEMPTED"
                              ? "EX"
                              : (subject.marksObtained ?? "—")}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-muted-foreground">
                          {subject.maxMarks}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-muted-foreground">
                          {subject.passMarks ?? "—"}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusPillClass(
                              subject.status,
                            )}`}
                          >
                            {subject.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground">
                          {subject.remarks || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
