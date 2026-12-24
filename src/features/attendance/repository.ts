import { prisma } from "@/lib/prisma";

export async function findAcademicYearAttendanceMode(params: {
  schoolId: string;
  academicYearId: string;
}) {
  return prisma.academicYear.findFirst({
    where: { id: params.academicYearId, schoolId: params.schoolId },
    select: { attendanceMode: true },
  });
}

export async function findPreparedAttendanceSession(params: {
  schoolId: string;
  academicYearId: string;
  attendanceDate: Date;
  scope: "SCHOOL" | "SYLLABUS" | "BRANCH" | "CLASS" | "SECTION";
  syllabusId?: string;
  branchId?: string;
  classId?: string;
  sectionId?: string;
}) {
  return prisma.attendanceSession.findFirst({
    where: {
      schoolId: params.schoolId,
      academicYearId: params.academicYearId,
      attendanceDate: params.attendanceDate,
      locked: false,
      ...(params.scope !== "SCHOOL" && params.syllabusId
        ? { class: { branch: { syllabusId: params.syllabusId } } }
        : {}),
      ...(["BRANCH", "CLASS", "SECTION"].includes(params.scope) && params.branchId
        ? { class: { branchId: params.branchId } }
        : {}),
      ...(["CLASS", "SECTION"].includes(params.scope) && params.classId
        ? { classId: params.classId }
        : {}),
      ...(params.scope === "SECTION" && params.sectionId
        ? { sectionId: params.sectionId }
        : {}),
    },
    select: { id: true },
  });
}
