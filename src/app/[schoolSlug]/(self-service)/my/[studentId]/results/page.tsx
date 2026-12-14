import Link from "next/link";
import { ScrollText, Trophy } from "lucide-react";

import { SelfServiceEmptyState, SelfServicePage, SelfServiceStatCard } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { studentExamService } from "@/features/exams/services/student-exam.service";
import { formatDate } from "@/lib/self-service-format";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { studentResultOptions } from "@/features/exams/services/student-result-options";
import { selectWorkspaceOption } from "@/lib/workspace-filter-policy";

const resultVariant = {
  PASS: "success",
  FAIL: "destructive",
  PENDING: "warning",
  ABSENT: "destructive",
  EXEMPTED: "outline",
} as const;

export default async function StudentResultsPage({
  params, searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ academicYearId?: string | string[]; exam?: string | string[] }>;
}) {
  const { schoolSlug, studentId } = await params;
  const query = await searchParams;
  const { membership, enrollment, years } = await studentWorkspaceYear(schoolSlug, studentId, query.academicYearId);
  const options = enrollment ? await studentResultOptions(membership.schoolId, enrollment) : [];
  const examId = selectWorkspaceOption(options.map(option => option.value), query.exam);
  const results = enrollment && examId
    ? await studentExamService.listResults(membership.schoolId, enrollment, examId)
    : [];

  const reportHref = enrollment
    ? `/${schoolSlug}/my/${studentId}/report-card?${new URLSearchParams({ academicYearId: enrollment.academicYearId })}`
    : null;

  return (
    <SelfServicePage
      title="Results"
      description="View subject marks and grades for a completed exam."
      action={reportHref ? (
        <Button asChild>
          <Link href={reportHref}>
            <ScrollText aria-hidden="true" className="size-4" />
            Year report card
          </Link>
        </Button>
      ) : undefined}
    >
      <WorkspaceFilters filters={[
        { name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years, reset: ["exam"] },
        { name: "exam", label: "Examination", value: examId, options },
      ]} />
      {results.length ? results.map((result) => (
        <section key={result.id} aria-labelledby={`exam-${result.id}`} className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id={`exam-${result.id}`} className="min-w-0 wrap-break-word text-xl font-bold tracking-tight">{result.name}</h2>
            <p className="text-sm text-muted-foreground">{formatDate(result.startDate)} – {formatDate(result.endDate)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SelfServiceStatCard label="Total marks" value={result.maximum > 0 ? `${result.obtained} / ${result.maximum}` : "—"} />
            <SelfServiceStatCard label="Percentage" value={result.maximum > 0 ? `${result.percentage}%` : "—"} />
            <SelfServiceStatCard label="Subjects" value={result.subjects.length} />
            <SelfServiceStatCard label="Overall result" value={<Badge variant={resultVariant[result.status]}>{result.status}</Badge>} />
          </div>
          <Card className="overflow-hidden">
            <h3 id={`subject-results-${result.id}`} className="border-b px-4 py-4 text-base font-semibold sm:px-5">Subject results</h3>
            <div role="region" aria-labelledby={`subject-results-${result.id}`} tabIndex={0}
              className="overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              <Table containerClassName="overflow-visible" aria-labelledby={`subject-results-${result.id}`}>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Subject</TableHead>
                    <TableHead scope="col">Exam date</TableHead>
                    <TableHead scope="col" className="text-right">Marks / grade</TableHead>
                    <TableHead scope="col" className="text-right">Pass mark</TableHead>
                    <TableHead scope="col">Status</TableHead>
                    <TableHead scope="col">Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.subjects.map((subject) => (
                    <TableRow key={subject.id}>
                      <TableCell className="min-w-36 font-semibold whitespace-normal">{subject.subject.name}</TableCell>
                      <TableCell>{formatDate(subject.examDate)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {subject.assessmentType === "GRADE" ? subject.grade ?? "—" : subject.marksObtained === null ? "—" : `${subject.marksObtained} / ${subject.maxMarks}`}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {subject.assessmentType === "GRADE" ? "—" : subject.passMarks ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={resultVariant[subject.status]}>{subject.status}</Badge>
                      </TableCell>
                      <TableCell className="max-w-64 whitespace-normal text-muted-foreground">{subject.remarks || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </section>
      )) : (
        <Card>
          <CardContent className="p-0">
            <SelfServiceEmptyState
              icon={Trophy}
              title="No completed results"
              description="Results will appear after an exam is completed."
            />
          </CardContent>
        </Card>
      )}
    </SelfServicePage>
  );
}
