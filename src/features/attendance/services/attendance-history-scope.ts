import type { Prisma } from "@/generated/prisma/client";

type ClassTeacherAssignment = {
  academicYearId: string;
  classId: string;
  sectionId: string;
};

export function teacherAttendanceHistoryScope(
  teacherId: string,
  assignments: readonly ClassTeacherAssignment[],
): Prisma.AttendanceSessionWhereInput {
  const dailySessionTypes: Array<"DAILY" | "MORNING" | "AFTERNOON"> = [
    "DAILY", "MORNING", "AFTERNOON",
  ];
  return {
    OR: [
      { sessionType: "PERIOD", teacherId },
      ...assignments.flatMap(({ academicYearId, classId, sectionId }) => [
        {
          academicYearId,
          classId,
          sectionId,
          sessionType: { in: dailySessionTypes },
        },
        { academicYearId, classId, sectionId, sessionType: null },
      ]),
    ],
  };
}
