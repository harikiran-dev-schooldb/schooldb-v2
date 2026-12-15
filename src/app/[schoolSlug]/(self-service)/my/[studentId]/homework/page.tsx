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
  const homework = await prisma.homework.findMany({ where, skip: pagination.skip, take: pagination.take, orderBy: [{ assignedDate: "desc" }, { id: "desc" }], select: { id: true, title: true, description: true, assignedDate: true, dueDate: true, attachment: { select: { name: true } }, subject: { select: { name: true } } } });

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
              <Card key={item.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                      <BookOpenCheck aria-hidden="true" className="size-5" />
                    </span>
                    <Badge variant={overdue ? "destructive" : item.dueDate ? "warning" : "outline"}>
                      {overdue ? "Past due" : item.dueDate ? "Upcoming" : "No due date"}
                    </Badge>
                  </div>
                  <CardTitle className="mt-2 wrap-break-word text-lg">{item.title}</CardTitle>
                  <p className="text-sm font-medium text-muted-foreground">
                    {item.subject?.name || "General"}
                  </p>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col">
                  <p className="flex-1 wrap-break-word whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                    {item.description || "No additional instructions."}
                  </p>
                  {item.attachment && (
                    <a
                      className="mt-3 break-all text-sm font-medium text-primary underline"
                      href={`/api/v1/homework/${encodeURIComponent(item.id)}/attachment?${new URLSearchParams({ schoolSlug, studentId, academicYearId: enrollment?.academicYearId ?? "" })}`}
                    >
                      Download {item.attachment.name}
                    </a>
                  )}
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
