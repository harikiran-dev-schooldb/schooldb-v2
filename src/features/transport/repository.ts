import { prisma } from "@/lib/prisma";

export async function findActiveTransportAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true },
  });
}
