import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { requireStudentAccess } from "@/lib/student-access";
import { selectWorkspaceOption } from "./workspace-filter-policy";

// Do not widen listAccessibleStudents or the current enrollment used by
// payments and writes. Historical enrollments are read-only page context.
export const studentWorkspaceYear = cache(async (schoolSlug: string, studentId: string, requested?: string | string[]) => {
  const context = await requireStudentAccess(schoolSlug, studentId);
  const enrollments = await prisma.studentEnrollment.findMany({
    where: { schoolId: context.membership.schoolId, studentId, academicYear: { schoolId: context.membership.schoolId } },
    orderBy: [{ active: "desc" }, { academicYear: { startDate: "desc" } }, { updatedAt: "desc" }, { id: "desc" }],
    select: { id: true, active: true, academicYearId: true, classId: true, sectionId: true,
      academicYear: { select: { id: true, name: true, startDate: true, endDate: true, attendanceMode: true } },
      class: { select: { name: true } }, section: { select: { name: true } } },
  });
  const byYear = new Map<string, (typeof enrollments)[number]>();
  for (const item of enrollments) if (!byYear.has(item.academicYearId)) byYear.set(item.academicYearId, item);
  const years = [...byYear.values()];
  const selectedId = selectWorkspaceOption(years.map(item => item.academicYearId), requested, context.enrollment?.academicYearId);
  const enrollment = years.find(item => item.academicYearId === selectedId) ?? null;
  return { ...context, enrollment, currentEnrollment: context.enrollment, years: years.map(item => ({
    value: item.academicYearId, label: item.academicYear.name + (item.academicYearId === context.enrollment?.academicYearId ? " · Active" : ""),
  })) };
});
