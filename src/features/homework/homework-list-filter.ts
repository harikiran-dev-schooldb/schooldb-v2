import type { Prisma } from "@/generated/prisma/client";

export type HomeworkListFilters = {
  schoolId: string;
  academicYearId?: string;
  search?: string;
  syllabusId?: string;
  branchId?: string;
  assignedFrom?: string;
  teacherScope?: Array<{ classId: string; sectionId: string }>;
};

export function homeworkListWhere(query: HomeworkListFilters): Prisma.HomeworkWhereInput {
  const scope: Prisma.HomeworkWhereInput | null = query.teacherScope
    ? query.teacherScope.length === 0
      ? { id: { in: [] } }
      : {
        OR: query.teacherScope.map(({ classId, sectionId }) => ({
          classId,
          OR: [{ sectionId }, { sectionId: null }],
        })),
        }
    : null;
  const search: Prisma.HomeworkWhereInput | null = query.search
    ? {
        OR: [
          { title: { contains: query.search, mode: "insensitive" } },
          { description: { contains: query.search, mode: "insensitive" } },
          { class: { name: { contains: query.search, mode: "insensitive" } } },
          { section: { name: { contains: query.search, mode: "insensitive" } } },
        ],
      }
    : null;
  const yearFilter: Prisma.HomeworkWhereInput | null = query.academicYearId
    ? {
        OR: [
          { academicYearId: query.academicYearId },
          { academicYearId: null },
        ],
      }
    : null;

  return {
    schoolId: query.schoolId,
    ...(query.assignedFrom
      ? { assignedDate: { gte: new Date(`${query.assignedFrom}T00:00:00.000Z`) } }
      : {}),
    ...(query.branchId || query.syllabusId
      ? {
          class: {
            ...(query.branchId ? { branchId: query.branchId } : {}),
            ...(query.syllabusId ? { branch: { syllabusId: query.syllabusId } } : {}),
          },
        }
      : {}),
    // Keep the assignment restriction when a teacher searches by title,
    // description, class, or section.
    AND: [scope, search, yearFilter].filter((item): item is Prisma.HomeworkWhereInput => item !== null),
  };
}
