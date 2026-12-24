import { prisma } from "@/lib/prisma";

export async function findActiveFeeAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true },
  });
}

export async function findFeeAcademicYearById(schoolId: string, academicYearId: string) {
  return prisma.academicYear.findFirst({
    where: { id: academicYearId, schoolId },
    select: { id: true },
  });
}
