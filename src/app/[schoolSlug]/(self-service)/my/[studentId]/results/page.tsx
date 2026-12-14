import { Award, Sparkles, Trophy } from "lucide-react";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  return (
    <SelfServicePage title="Results" description="Select an academic year and completed examination to view results.">
      <WorkspaceFilters filters={[
        { name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years, reset: ["exam"] },
        { name: "exam", label: "Examination", value: examId, options },
      ]} />
      {results.length ? (
        <>
          <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card to-primary/5 p-4 text-foreground sm:p-5">
            
            
            <div className="relative flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary"><Sparkles className="size-4" />Academic progress</p>
                <h3 className="mt-2 break-words text-2xl font-bold tracking-tight sm:text-3xl">{results[0].name}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{results[0].subjects.length} subjects · {enrollment?.academicYear.name}</p>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-3">
                <Award className="size-5 text-amber-600" />
                <div><p className="text-xs text-muted-foreground">Selected exam percentage</p><p className="text-2xl font-black text-foreground">{results[0].percentage}%</p></div>
              </div>
            </div>
          </section>
          {results.map((result) => (
          <Card key={result.id} className="rounded-[20px] border-border/70 bg-card shadow-sm">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <CardTitle>{result.name}</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatDate(result.startDate)} – {formatDate(result.endDate)}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-2xl font-bold">{result.percentage}%</p>
                  <Badge variant={resultVariant[result.status]} className="mt-2">
                    {result.status}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 pt-4">
              <Table containerClassName="overflow-x-auto" aria-label="Subject results">
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Exam date</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Pass mark</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.subjects.map((subject) => (
                    <TableRow key={subject.id}>
                      <TableCell className="font-semibold whitespace-normal">{subject.subject.name}</TableCell>
                      <TableCell>{formatDate(subject.examDate)}</TableCell>
                      <TableCell>
                        {subject.assessmentType === "GRADE" ? subject.grade ?? "—" : subject.marksObtained === null ? "—" : `${subject.marksObtained} / ${subject.maxMarks}`}
                      </TableCell>
                      <TableCell>{subject.assessmentType === "GRADE" ? "—" : subject.passMarks ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={resultVariant[subject.status]}>{subject.status}</Badge>
                      </TableCell>
                      <TableCell className="max-w-64 whitespace-normal text-muted-foreground">
                        {subject.remarks || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex justify-end border-t border-border/60 px-5 py-4 text-sm font-semibold">
                Total: {result.obtained} / {result.maximum}
              </div>
            </CardContent>
          </Card>
          ))}
        </>
      ) : (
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
