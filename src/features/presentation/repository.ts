import { prisma } from "@/lib/prisma";

export async function findActivePresentationAcademicYear(schoolId: string) {
  return prisma.academicYear.findFirst({
    where: { schoolId, active: true },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true },
  });
}

export async function findPresentationAggregateCounts(
  schoolId: string,
  academicYearId?: string,
) {
  const [
    activeStudents,
    activeTeachers,
    activeClasses,
    activeSections,
    attendanceSessions,
    homeworkItems,
    examinations,
    feeAssignments,
    successfulPayments,
    announcements,
  ] = await Promise.all([
    prisma.student.count({ where: { schoolId, status: "ACTIVE" } }),
    prisma.teacher.count({ where: { schoolId, active: true } }),
    prisma.class.count({ where: { schoolId, active: true } }),
    prisma.section.count({
      where: { active: true, class: { schoolId, active: true } },
    }),
    academicYearId
      ? prisma.attendanceSession.count({
          where: { schoolId, academicYearId },
        })
      : Promise.resolve(0),
    academicYearId
      ? prisma.homework.count({
          where: { schoolId, academicYearId, active: true },
        })
      : Promise.resolve(0),
    academicYearId
      ? prisma.exam.count({
          where: { schoolId, academicYearId, active: true },
        })
      : Promise.resolve(0),
    academicYearId
      ? prisma.studentFee.count({
          where: {
            schoolId,
            active: true,
            studentEnrollment: { academicYearId, active: true },
          },
        })
      : Promise.resolve(0),
    academicYearId
      ? prisma.feePayment.count({
          where: {
            schoolId,
            status: "SUCCESS",
            studentEnrollment: { academicYearId, active: true },
          },
        })
      : Promise.resolve(0),
    prisma.announcement.count({
      where: { schoolId, archived: false },
    }),
  ]);

  return {
    activeStudents,
    activeTeachers,
    activeClasses,
    activeSections,
    attendanceSessions,
    homeworkItems,
    examinations,
    feeAssignments,
    successfulPayments,
    announcements,
  };
}
