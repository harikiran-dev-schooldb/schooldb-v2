import { audienceVisibility } from "@/features/audiences/types";
import { prisma } from "@/lib/prisma";
import { listAccessibleStudents } from "@/lib/student-access";
import { workspacePage, selectWorkspaceOption } from "@/lib/workspace-filter-policy";

export async function listVisibleCalendarEvents(schoolSlug: string, studentId?:string, from?: Date) {
  const { membership, students } = await listAccessibleStudents(schoolSlug);
  return prisma.schoolCalendarEvent.findMany({
    where: {
      schoolId: membership.schoolId,
      archived: false,
      ...(from ? { endDate: { gte: from } } : {}),
      OR: audienceVisibility(studentId ? students.filter(student=>student.id===studentId) : students),
    },
    orderBy: [{ startDate: "asc" }, { title: "asc" }],
    take: 500,
  });
}

export async function listStudentCalendarPage(schoolSlug: string, query: { period?: unknown; category?: unknown; page?: unknown }, today: Date) {
  const { membership, students } = await listAccessibleStudents(schoolSlug);
  const scope = { schoolId: membership.schoolId, archived: false, OR: audienceVisibility(students) };
  const periodOptions = [{ value: "UPCOMING", label: "Upcoming events" }, { value: "PAST", label: "Past events" }];
  const period = selectWorkspaceOption(periodOptions.map(option => option.value), query.period);
  const dateScope = { ...scope, endDate: period === "UPCOMING" ? { gte: today } : { lt: today } };
  const categories = await prisma.schoolCalendarEvent.findMany({ where: dateScope, distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } });
  const categoryOptions = [{ value: "ALL", label: "All categories" }, ...categories.map(item => ({ value: item.category, label: item.category.replaceAll("_", " ").toLowerCase().replace(/^./, char => char.toUpperCase()) }))];
  const category = selectWorkspaceOption(categoryOptions.map(option => option.value), query.category);
  const where = { ...dateScope, ...(category !== "ALL" ? { category } : {}) };
  const total = await prisma.schoolCalendarEvent.count({ where });
  const pagination = workspacePage(query.page, total, 12);
  const events = await prisma.schoolCalendarEvent.findMany({ where, orderBy: [{ startDate: period === "UPCOMING" ? "asc" : "desc" }, { id: "asc" }], skip: pagination.skip, take: pagination.take });
  return { events, total, pagination, period, periodOptions, category, categoryOptions };
}

export async function getCalendarManagementPageData(
  schoolId: string,
  page: number,
  pageSize: number,
) {
  const { findActiveCalendarAcademicYear, findCalendarEventsPage } = await import(
    "./repository"
  );
  const [academicYear, [events, totalCount]] = await Promise.all([
    findActiveCalendarAcademicYear(schoolId),
    findCalendarEventsPage(schoolId, (page - 1) * pageSize, pageSize),
  ]);
  return {
    academicYearId: academicYear?.id ?? null,
    events,
    totalCount,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  };
}
