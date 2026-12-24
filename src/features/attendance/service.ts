import {
  findAcademicYearAttendanceMode,
  findPreparedAttendanceSession,
} from "./repository";

export async function getPreparedAbsenteeSession(params: {
  schoolId: string;
  academicYearId: string;
  attendanceDate: Date;
  scope: "SCHOOL" | "SYLLABUS" | "BRANCH" | "CLASS" | "SECTION";
  syllabusId?: string;
  branchId?: string;
  classId?: string;
  sectionId?: string;
}) {
  const academicYear = await findAcademicYearAttendanceMode({
    schoolId: params.schoolId,
    academicYearId: params.academicYearId,
  });
  if (!academicYear) return null;

  const preparedSession = await findPreparedAttendanceSession(params);
  if (!preparedSession) return null;

  return { attendanceMode: academicYear.attendanceMode };
}
