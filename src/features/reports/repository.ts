import { prisma } from "@/lib/prisma";

export async function findReportsScope(params: {
  schoolId: string;
  academicYearId?: string;
  classId?: string;
  sectionId?: string;
}) {
  return Promise.all([
    prisma.academicYear.findFirst({
      where: {
        schoolId: params.schoolId,
        ...(params.academicYearId ? { id: params.academicYearId } : { active: true }),
      },
      orderBy: [{ active: "desc" }, { startDate: "desc" }],
      select: { id: true, name: true, startDate: true, endDate: true },
    }),
    params.classId
      ? prisma.class.findFirst({
          where: { id: params.classId, schoolId: params.schoolId, active: true },
          select: { id: true, name: true },
        })
      : Promise.resolve(null),
    params.classId && params.sectionId
      ? prisma.section.findFirst({
          where: {
            id: params.sectionId,
            classId: params.classId,
            active: true,
            class: { schoolId: params.schoolId },
          },
          select: { id: true, name: true },
        })
      : Promise.resolve(null),
  ]);
}

export async function findActiveReportExams(params: {
  schoolId: string;
  academicYearId: string;
}) {
  return prisma.exam.findMany({
    where: {
      schoolId: params.schoolId,
      academicYearId: params.academicYearId,
      active: true,
    },
    orderBy: [{ startDate: "desc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}
