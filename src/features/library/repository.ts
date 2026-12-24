import { prisma } from "@/lib/prisma";

export async function findActiveLibraryAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true },
  });
}

export async function findActiveLibraryTeachers(schoolId: string) {
  return prisma.teacher.findMany({
    where: { schoolId, active: true },
    orderBy: { fullName: "asc" },
    select: { id: true, fullName: true, employeeId: true },
  });
}
