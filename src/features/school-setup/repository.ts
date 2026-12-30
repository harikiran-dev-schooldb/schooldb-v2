import { prisma } from "@/lib/prisma";

export async function findSetupAcademicYears(schoolId: string) {
  return prisma.academicYear.findMany({
    where: { schoolId },
    select: { id: true, name: true, active: true },
    orderBy: { startDate: "desc" },
  });
}

export async function findSetupGoLiveCounts(schoolId: string) {
  return Promise.all([
    prisma.student.count({ where: { schoolId, status: "ACTIVE" } }).catch(() => 0),
    prisma.communicationTemplate
      .count({ where: { OR: [{ schoolId }, { schoolId: null }] } })
      .catch(() => 0),
    prisma.schoolPrivacyPolicy
      .findUnique({ where: { schoolId }, select: { schoolId: true } })
      .catch(() => null),
  ]);
}

export async function findSetupCoverageCounts(params: {
  schoolId: string;
  yearId?: string;
  canOpenStructure: boolean;
  canOpenSubjects: boolean;
  canOpenPeriods: boolean;
  canOpenTeachers: boolean;
  canOpenFeePlans: boolean;
  canLoadClasses: boolean;
  canMapSubjects: boolean;
  canAllocateTeachers: boolean;
  canBuildTimetable: boolean;
}) {
  const yearScope = (enabled: boolean) =>
    params.yearId && enabled
      ? { academicYearId: params.yearId }
      : { id: { in: [] as string[] } };

  return Promise.all([
    params.canOpenStructure
      ? prisma.syllabus.count({ where: { schoolId: params.schoolId, active: true } })
      : Promise.resolve(0),
    params.canOpenSubjects
      ? prisma.subject.count({ where: { schoolId: params.schoolId, active: true } })
      : Promise.resolve(0),
    params.canOpenPeriods
      ? prisma.period.count({ where: { schoolId: params.schoolId, active: true } })
      : Promise.resolve(0),
    params.canOpenTeachers
      ? prisma.teacher.count({ where: { schoolId: params.schoolId, active: true } })
      : Promise.resolve(0),
    params.yearId && params.canOpenFeePlans
      ? prisma.feePlan.count({
          where: {
            schoolId: params.schoolId,
            academicYearId: params.yearId,
            active: true,
          },
        })
      : Promise.resolve(0),
    params.canLoadClasses
      ? prisma.class.findMany({
          where: {
            schoolId: params.schoolId,
            active: true,
            branch: {
              schoolId: params.schoolId,
              active: true,
              syllabus: { schoolId: params.schoolId, active: true },
            },
          },
          orderBy: [{ displayOrder: "asc" }, { name: "asc" }, { id: "asc" }],
          select: {
            id: true,
            name: true,
            branch: {
              select: { name: true, syllabus: { select: { name: true } } },
            },
            sections: {
              where: { active: true },
              orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
              select: { id: true, name: true },
            },
            classSubjects: {
              where: {
                schoolId: params.schoolId,
                ...yearScope(
                  params.canMapSubjects ||
                    params.canAllocateTeachers ||
                    params.canBuildTimetable,
                ),
                active: true,
                subject: { schoolId: params.schoolId, active: true },
              },
              orderBy: { subject: { name: "asc" } },
              select: { subject: { select: { id: true, name: true } } },
            },
            allocations: {
              where: {
                schoolId: params.schoolId,
                ...yearScope(
                  params.canAllocateTeachers || params.canBuildTimetable,
                ),
                active: true,
                section: { active: true },
                teacher: { schoolId: params.schoolId, active: true },
                subject: { schoolId: params.schoolId, active: true },
              },
              orderBy: { id: "asc" },
              select: {
                id: true,
                sectionId: true,
                subjectId: true,
                timetables: {
                  where: {
                    schoolId: params.schoolId,
                    ...yearScope(params.canBuildTimetable),
                    active: true,
                    period: { schoolId: params.schoolId, active: true },
                  },
                  take: 1,
                  select: { id: true },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);
}
