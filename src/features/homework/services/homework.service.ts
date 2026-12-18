import { Prisma } from "@/generated/prisma/client";

import {
  HomeworkFormOutput,
} from "../schemas/homework.schema";

import { homeworkRepository } from "../repositories/homework.repository";
import { classRepository } from "@/features/classes/repositories/class.repository";
import { sectionRepository } from "@/features/sections/repositories/section.repository";

async function validateHomeworkTarget(
  schoolId: string,
  classId: string,
  sectionId?: string | null,
) {
  const [schoolClass, section] = await Promise.all([
    classRepository.findById(classId, schoolId),
    sectionId ? sectionRepository.findById(sectionId, schoolId) : null,
  ]);

  if (!schoolClass) throw new Error("Class not found.");

  if (sectionId && (!section || section.classId !== classId)) {
    throw new Error("Selected section does not belong to the selected class.");
  }
}

export const homeworkService = {
  async studentList(
    schoolId: string,
    enrollment: {
      academicYearId: string;
      classId: string;
      sectionId: string;
    },
  ) {
    const result = await homeworkRepository.list(
      {
        schoolId,
        active: true,
        classId: enrollment.classId,
        OR: [{ sectionId: enrollment.sectionId }, { sectionId: null }],
        AND: [
          {
            OR: [
              { academicYearId: enrollment.academicYearId },
              { academicYearId: null },
            ],
          },
        ],
      },
      { take: 100 },
    );

    return result;
  },

  async list(
    schoolId: string,
    query: {
      page: number;
      pageSize: number;
      search?: string;
      syllabusId?: string;
      branchId?: string;
      assignedFrom?: string;
      teacherScope?: Array<{ classId: string; sectionId: string }>;
    }
  ) {
    const skip =
      (query.page - 1) * query.pageSize;

    const where: Prisma.HomeworkWhereInput = {
      schoolId,
      ...(query.assignedFrom ? { assignedDate: { gte: new Date(`${query.assignedFrom}T00:00:00.000Z`) } } : {}),
      ...(query.branchId || query.syllabusId
        ? {
            class: {
              ...(query.branchId ? { branchId: query.branchId } : {}),
              ...(query.syllabusId
                ? { branch: { syllabusId: query.syllabusId } }
                : {}),
            },
          }
        : {}),

      ...(query.teacherScope && {
        OR: query.teacherScope.map((scope) => ({
          classId: scope.classId,
          OR: [{ sectionId: scope.sectionId }, { sectionId: null }],
        })),
      }),

      ...(query.search && {
        OR: [
          {
            title: {
              contains: query.search,
              mode: "insensitive",
            },
          },
          {
            description: {
              contains: query.search,
              mode: "insensitive",
            },
          },
          {
            class: {
              name: {
                contains: query.search,
                mode: "insensitive",
              },
            },
          },
          {
            section: {
              name: {
                contains: query.search,
                mode: "insensitive",
              },
            },
          },
        ],
      }),
    };

    const [data, total] =
      await Promise.all([
        homeworkRepository.list(
          where,
          {
            skip,
            take: query.pageSize,
          }
        ),

        homeworkRepository.count(where),
      ]);

    return {
      data,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(
        total / query.pageSize
      ),
    };
  },

  async get(
    id: string,
    schoolId: string
  ) {
    const homework =
      await homeworkRepository.get(
        id,
        schoolId
      );

    if (!homework) {
      throw new Error(
        "Homework not found."
      );
    }

    return homework;
  },

  async create(
    schoolId: string,
    input: HomeworkFormOutput,
    teacherContext?: {
      teacherId: string;
      academicYearId: string;
      subjectId?: string | null;
    },
    mutationId?: string | null,
  ) {
    await validateHomeworkTarget(schoolId, input.classId, input.sectionId);

    /*
     * Homework is assigned today by default.
     */
    const assignedDate = input.assignedDate
      ? new Date(input.assignedDate)
      : new Date();

    if (
      Number.isNaN(
        assignedDate.getTime()
      )
    ) {
      throw new Error(
        "Invalid assigned date."
      );
    }

    /*
     * Due date is optional.
     */
    let dueDate: Date | null = null;

    if (input.dueDate) {
      dueDate = new Date(
        input.dueDate
      );

      if (
        Number.isNaN(
          dueDate.getTime()
        )
      ) {
        throw new Error(
          "Invalid due date."
        );
      }

      if (dueDate < assignedDate) {
        throw new Error(
          "Due date cannot be before assigned date."
        );
      }
    }

    const data: Prisma.HomeworkCreateInput = {
      ...(mutationId ? { id: mutationId } : {}),
      school: {
        connect: {
          id: schoolId,
        },
      },

      ...(teacherContext
        ? {
            teacher: { connect: { id: teacherContext.teacherId } },
            academicYear: { connect: { id: teacherContext.academicYearId } },
            ...(teacherContext.subjectId
              ? { subject: { connect: { id: teacherContext.subjectId } } }
              : {}),
          }
        : {}),

      class: {
        connect: {
          id: input.classId,
        },
      },

      ...(input.sectionId
        ? {
            section: {
              connect: {
                id: input.sectionId,
              },
            },
          }
        : {}),

      title: input.title,

      description:
        input.description || null,

      assignedDate,

      dueDate,

      active: input.active,
    };

    return mutationId
      ? homeworkRepository.createIdempotent(mutationId, data)
      : homeworkRepository.create(data);
  },

  async update(
    id: string,
    schoolId: string,
    input: HomeworkFormOutput
  ) {
    await this.get(
      id,
      schoolId
    );

    await validateHomeworkTarget(schoolId, input.classId, input.sectionId);

    const assignedDate =
      input.assignedDate
        ? new Date(
            input.assignedDate
          )
        : new Date();

    if (
      Number.isNaN(
        assignedDate.getTime()
      )
    ) {
      throw new Error(
        "Invalid assigned date."
      );
    }

    let dueDate: Date | null = null;

    if (input.dueDate) {
      dueDate = new Date(
        input.dueDate
      );

      if (
        Number.isNaN(
          dueDate.getTime()
        )
      ) {
        throw new Error(
          "Invalid due date."
        );
      }

      if (dueDate < assignedDate) {
        throw new Error(
          "Due date cannot be before assigned date."
        );
      }
    }

    return homeworkRepository.update(
      id,
      schoolId,
      {
        class: {
          connect: {
            id: input.classId,
          },
        },

        /*
         * If section is selected,
         * connect it.
         *
         * If section is empty,
         * remove the existing section.
         */
        ...(input.sectionId
          ? {
              section: {
                connect: {
                  id: input.sectionId,
                },
              },
            }
          : {
              section: {
                disconnect: true,
              },
            }),

        title: input.title,

        description:
          input.description || null,

        assignedDate,

        dueDate,

        active: input.active,
      }
    );
  },

  async delete(
    id: string,
    schoolId: string
  ) {
    await this.get(
      id,
      schoolId
    );

    return homeworkRepository.delete(
      id,
      schoolId
    );
  },

  async setActive(
    id: string,
    schoolId: string,
    active: boolean,
  ) {
    await this.get(id, schoolId);

    return homeworkRepository.update(id, schoolId, { active });
  },

  async options(
    schoolId: string
  ) {
    const rows =
      await homeworkRepository.options(
        schoolId
      );

    return rows.map((row) => ({
      id: row.id,
      label: row.title,
    }));
  },
};
