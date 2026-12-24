import { prisma } from "@/lib/prisma";

export async function findRolloverAcademicYears(schoolId: string) {
  return prisma.academicYear.findMany({
    where: { schoolId },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true, active: true },
  });
}
