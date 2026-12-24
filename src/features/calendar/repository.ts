import { prisma } from "@/lib/prisma";

export async function findActiveCalendarAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    select: { id: true },
    orderBy: { startDate: "desc" },
  });
}

export async function findCalendarEventsPage(
  schoolId: string,
  skip: number,
  take: number,
) {
  return Promise.all([
    prisma.schoolCalendarEvent.findMany({
      where: { schoolId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      skip,
      take,
    }),
    prisma.schoolCalendarEvent.count({ where: { schoolId } }),
  ]);
}
