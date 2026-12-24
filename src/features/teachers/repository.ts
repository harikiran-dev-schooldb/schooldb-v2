import { prisma } from "@/lib/prisma";

export async function findActiveTeacherAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true },
  });
}

export async function findTeacherDashboardAllocations(params: {
  schoolId: string;
  academicYearId: string;
  teacherId: string;
}) {
  return prisma.teacherAllocation.findMany({
    where: {
      schoolId: params.schoolId,
      academicYearId: params.academicYearId,
      teacherId: params.teacherId,
      active: true,
    },
    orderBy: [
      { class: { displayOrder: "asc" } },
      { section: { displayOrder: "asc" } },
    ],
    select: {
      id: true,
      class: { select: { name: true } },
      section: { select: { name: true } },
      subject: { select: { name: true } },
    },
  });
}

export async function findTeacherDashboardClassAssignments(params: {
  schoolId: string;
  academicYearId: string;
  teacherId: string;
}) {
  return prisma.classTeacherAssignment.findMany({
    where: {
      schoolId: params.schoolId,
      academicYearId: params.academicYearId,
      teacherId: params.teacherId,
      active: true,
    },
    orderBy: [
      { class: { displayOrder: "asc" } },
      { section: { displayOrder: "asc" } },
    ],
    select: {
      id: true,
      class: { select: { name: true } },
      section: { select: { name: true } },
    },
  });
}
