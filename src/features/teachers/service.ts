import {
  findActiveTeacherAcademicYear,
  findTeacherDashboardAllocations,
  findTeacherDashboardClassAssignments,
} from "./repository";

export async function getTeacherDashboardPageData(params: {
  schoolId: string;
  teacherId: string;
}) {
  const academicYear = await findActiveTeacherAcademicYear(params.schoolId);
  if (!academicYear) {
    return {
      academicYear: null,
      allocations: [],
      classAssignments: [],
    };
  }

  const [allocations, classAssignments] = await Promise.all([
    findTeacherDashboardAllocations({
      schoolId: params.schoolId,
      academicYearId: academicYear.id,
      teacherId: params.teacherId,
    }),
    findTeacherDashboardClassAssignments({
      schoolId: params.schoolId,
      academicYearId: academicYear.id,
      teacherId: params.teacherId,
    }),
  ]);

  return { academicYear, allocations, classAssignments };
}
