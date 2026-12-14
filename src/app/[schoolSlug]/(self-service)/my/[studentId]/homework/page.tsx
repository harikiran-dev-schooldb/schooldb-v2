import { BookOpenCheck, CalendarClock } from "lucide-react";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { workspacePage, selectWorkspaceOption } from "@/lib/workspace-filter-policy";
import { WorkspaceFilters, WorkspacePagination } from "@/components/self-service/WorkspaceFilters";
import { formatDate } from "@/lib/self-service-format";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";

export default async function StudentHomeworkPage({
  params, searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ academicYearId?: string; status?: string; subject?: string; page?: string }>;
}) {
  const { schoolSlug, studentId } = await params;
  const query = await searchParams;
  const { membership, enrollment, years } = await studentWorkspaceYear(schoolSlug, studentId, query.academicYearId);
  const now = new Date();
  const statusOptions = [{ value: "ALL", label: "All assignments" }, { value: "CURRENT", label: "Current / no due date" }, { value: "PAST", label: "Past due date" }];
  const status = selectWorkspaceOption(statusOptions.map(option => option.value), query.status);
  const scope: Prisma.HomeworkWhereInput = enrollment ? {
    schoolId: membership.schoolId, active: true, classId: enrollment.classId,
    AND: [
      { OR: [{ sectionId: enrollment.sectionId }, { sectionId: null }] },
      { OR: [{ academicYearId: enrollment.academicYearId }, { academicYearId: null, assignedDate: { gte: enrollment.academicYear.startDate, lte: enrollment.academicYear.endDate } }] },
    ],
  } : { id: { in: [] } };
  const subjects = await prisma.homework.findMany({ where: scope, distinct: ["subjectId"], select: { subjectId: true, subject: { select: { name: true } } } });
  const subjectOptions = [{ value: "ALL", label: "All subjects" }, ...subjects.map(item => ({ value: item.subjectId ?? "GENERAL", label: item.subject?.name ?? "General" })).sort((a, b) => a.label.localeCompare(b.label))];
  const subject = selectWorkspaceOption(subjectOptions.map(option => option.value), query.subject);
  const where: Prisma.HomeworkWhereInput = { AND: [scope,
    ...(subject !== "ALL" ? [{ subjectId: subject === "GENERAL" ? null : subject }] : []),
    ...(status === "CURRENT" ? [{ OR: [{ dueDate: null }, { dueDate: { gte: now } }] }] : status === "PAST" ? [{ dueDate: { lt: now } }] : []),
  ] };
  const total = await prisma.homework.count({ where });
  const pagination = workspacePage(query.page, total, 12);
  const homework = await prisma.homework.findMany({ where, skip: pagination.skip, take: pagination.take, orderBy: [{ assignedDate: "desc" }, { id: "desc" }], select: { id: true, title: true, description: true, assignedDate: true, dueDate: true, subject: { select: { name: true } } } });

  return (
    <SelfServicePage title="Homework" description="Active assignments for the student’s class and section.">
      <WorkspaceFilters filters={[
        { name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years, reset: ["subject", "status"] },
        { name: "subject", label: "Subject", value: subject, options: subjectOptions },
        { name: "status", label: "Due date", value: status, options: statusOptions },
      ]} />
      {homework.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {homework.map((item) => {
            const overdue = item.dueDate ? item.dueDate.getTime() < now.getTime() : false;

            return (
              <Card key={item.id} className="rounded-[24px] border-border/60 bg-card/90 shadow-[0_16px_42px_rgba(15,23,42,0.05)]">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 ring-1 ring-indigo-500/10 dark:text-indigo-400">
                      <BookOpenCheck className="size-5" />
                    </span>
                    <Badge variant={overdue ? "destructive" : item.dueDate ? "warning" : "outline"}>
                      {overdue ? "Past due" : item.dueDate ? "Upcoming" : "No due date"}
                    </Badge>
                  </div>
                  <CardTitle className="mt-4 text-lg">{item.title}</CardTitle>
                  <p className="text-sm font-medium text-indigo-600">
                    {item.subject?.name || "General"}
                  </p>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                    {item.description || "No additional instructions."}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
                    <span>Assigned {formatDate(item.assignedDate)}</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CalendarClock className="size-3.5" />
                      Due {formatDate(item.dueDate)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <SelfServiceEmptyState
              icon={BookOpenCheck}
              title="No matching homework"
              description="Try a different filter. New assignments will appear here."
              className="min-h-56"
            />
          </CardContent>
        </Card>
      )}
      <WorkspacePagination page={pagination.page} pages={pagination.pages} total={total} />
    </SelfServicePage>
  );
}
