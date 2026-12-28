import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { hasFeePlanFinancialLinks, sameFeePlanStructure } from "../fee-plan-structure";
import { customScheduleError } from "../custom-schedule-validation";
import type { FeePlanInput } from "../schemas/fee-plan.schema";

export const feePlanRepository = {
  list(schoolId: string) {
    return prisma.feePlan.findMany({
      where: {
        schoolId,
      },

      include: {
        academicYear: true,

        classes: {
          include: {
            class: {
              include: {
                branch: {
                  select: {
                    id: true,
                    syllabusId: true,
                  },
                },
              },
            },
          },
        },

        items: {
  include: {
    feeCategory: true,

    _count: {
      select: {
        installments: true, customInstallments: true, studentFees: true, studentFeeItems: true,
      },
    },
  },
},
      },

      orderBy: {
        createdAt: "desc",
      },
    });
  },

  findById(
    id: string,
    schoolId: string,
  ) {
    return prisma.feePlan.findFirst({
      where: {
        id,
        schoolId,
      },

      include: {
        academicYear: true,

        classes: {
          include: {
            class: {
              include: {
                branch: {
                  select: {
                    id: true,
                    syllabusId: true,
                  },
                },
              },
            },
          },
        },

        items: {
  include: {
    feeCategory: true,
    _count: {
      select: {
        installments: true, customInstallments: true, studentFees: true, studentFeeItems: true,
      },
    },
  },
},
      },
    });
  },

  updateStatus(
  id: string,
  schoolId: string,
  active: boolean,
) {
  return prisma.feePlan.update({
    where: {
      id,
      schoolId,
    },
    data: {
      active,
    },
    include: {
      academicYear: true,

      classes: {
        include: {
          class: true,
        },
      },

      items: {
        include: {
          feeCategory: true,

          _count: {
            select: {
              installments: true, customInstallments: true, studentFees: true, studentFeeItems: true,
            },
          },
        },
      },
    },
  });
},

  create(
    schoolId: string,
    input: FeePlanInput,
  ) {
    return runSerializableTransaction(
      async (tx) => {
        const year = await tx.academicYear.findFirst({ where: { id: input.academicYearId, schoolId } });
        if (!year) throw new ApiError(400, "Academic year not found.");
        const classes = [...new Set(input.classIds)];
        if (!input.appliesToAllClasses && (!classes.length || await tx.class.count({ where: { schoolId, id: { in: classes } } }) !== classes.length)) {
          throw new ApiError(400, "Select valid classes from this school.");
        }
        const categories = [...new Set(input.items.map(item => item.feeCategoryId))];
        if (categories.length !== input.items.length || await tx.feeCategory.count({ where: { schoolId, id: { in: categories } } }) !== categories.length) {
          throw new ApiError(400, "Select unique fee categories from this school.");
        }
        const duplicate = await tx.feePlan.findFirst({ where: { schoolId, academicYearId: year.id, name: { equals: input.name, mode: "insensitive" } } });
        if (duplicate) throw new ApiError(409, "A fee plan with this name already exists for this academic year.");
        for (const item of input.items) {
          if (item.frequency === "CUSTOM") {
            const error = customScheduleError(item.customInstallments ?? [], item.amount, year);
            if (error) throw new ApiError(400, error);
          }
        }
        const plan =
          await tx.feePlan.create({
            data: {
              schoolId,
              academicYearId:
                input.academicYearId,

              name: input.name,

              description:
                input.description || null,

              appliesToAllClasses:
                input.appliesToAllClasses,

              classes:
                input.appliesToAllClasses
                  ? undefined
                  : {
                      create: classes.map(
                        (classId) => ({
                          classId,
                        }),
                      ),
                    },

              items: {
                create: input.items.map(
                  (item) => ({
                    feeCategoryId:
                      item.feeCategoryId,

                    frequency:
                      item.frequency,

                    amount: item.amount,

                    mandatory:
                      item.mandatory ?? true,
                    customInstallments: item.frequency === "CUSTOM" ? {
                      create: (item.customInstallments ?? []).map(row => ({
                        name: row.name, amount: row.amount, sequence: row.sequence,
                        dueDate: new Date(row.dueDate + "T00:00:00.000Z"),
                        periodStart: row.periodStart ? new Date(row.periodStart + "T00:00:00.000Z") : null,
                        periodEnd: row.periodEnd ? new Date(row.periodEnd + "T00:00:00.000Z") : null,
                      })),
                    } : undefined,
                  }),
                ),
              },
            },

            include: {
              academicYear: true,

              classes: {
                include: {
                  class: true,
                },
              },

              items: {
                include: {
                  feeCategory: true,
                },
              },
            },
          });

        return plan;
      },
    );
  },

  async update(
  id: string,
  schoolId: string,
  input: FeePlanInput,
) {
  return runSerializableTransaction(async (tx) => {
    const existing = await tx.feePlan.findFirst({
      where: {
        id,
        schoolId,
      },
      include: {
        items: {
          include: {
            _count: {
              select: {
                installments: true, customInstallments: true, studentFees: true, studentFeeItems: true,
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new Error("Fee plan not found.");
    }

    const hasInstallments = hasFeePlanFinancialLinks(existing.items);
    const year = await tx.academicYear.findFirst({ where: { id: input.academicYearId, schoolId } });
    if (!year) throw new ApiError(400, "Academic year not found.");
    const classes = [...new Set(input.classIds)];
    if (!input.appliesToAllClasses && (!classes.length || await tx.class.count({ where: { schoolId, id: { in: classes } } }) !== classes.length)) {
      throw new ApiError(400, "Select valid classes from this school.");
    }
    const categories = [...new Set(input.items.map(item => item.feeCategoryId))];
    if (categories.length !== input.items.length || await tx.feeCategory.count({ where: { schoolId, id: { in: categories } } }) !== categories.length) {
      throw new ApiError(400, "Select unique fee categories from this school.");
    }
    if (await tx.feePlan.findFirst({ where: { id: { not: id }, schoolId, academicYearId: year.id, name: { equals: input.name, mode: "insensitive" } } })) {
      throw new ApiError(409, "A fee plan with this name already exists for this academic year.");
    }
    if (hasInstallments && (existing.academicYearId !== input.academicYearId || !sameFeePlanStructure(existing.items, input.items) || input.items.some(item => item.customInstallments?.length))) {
      throw new ApiError(409, "Financial structure is locked because schedules or student fees already exist. Create a new plan instead.");
    }
    if (!hasInstallments) {
      for (const item of input.items) {
        const error = item.frequency === "CUSTOM" ? customScheduleError(item.customInstallments ?? [], item.amount, year) :
          item.customInstallments?.length ? "Custom schedules require CUSTOM frequency." : null;
        if (error) throw new ApiError(400, error);
      }
    }

    // Always update the plan itself and classes.
    await tx.feePlanClass.deleteMany({
      where: {
        feePlanId: id,
      },
    });

    // If installments already exist, DO NOT touch FeePlanItems.
    if (hasInstallments) {
      return tx.feePlan.update({
        where: {
          id,
        },

        data: {
          academicYearId:
            input.academicYearId,

          name: input.name,

          description:
            input.description || null,

          appliesToAllClasses:
            input.appliesToAllClasses,

          classes:
            input.appliesToAllClasses
              ? undefined
              : {
                  create: classes.map(
                    (classId) => ({
                      classId,
                    }),
                  ),
                },
        },

        include: {
          academicYear: true,

          classes: {
            include: {
              class: true,
            },
          },

          items: {
            include: {
              feeCategory: true,
            },
          },
        },
      });
    }

    // No installments yet → full structure can be replaced.
    await tx.feePlanItem.deleteMany({
      where: {
        feePlanId: id,
      },
    });

    return tx.feePlan.update({
      where: {
        id,
      },

      data: {
        academicYearId:
          input.academicYearId,

        name: input.name,

        description:
          input.description || null,

        appliesToAllClasses:
          input.appliesToAllClasses,

        classes:
          input.appliesToAllClasses
            ? undefined
            : {
                create: classes.map(
                  (classId) => ({
                    classId,
                  }),
                ),
              },

        items: {
          create: input.items.map(
            (item) => ({
              feeCategoryId:
                item.feeCategoryId,

              frequency:
                item.frequency,

              amount: item.amount,

              mandatory:
                item.mandatory ?? true,
              customInstallments: item.frequency === "CUSTOM" ? {
                create: (item.customInstallments ?? []).map(row => ({
                  name: row.name, amount: row.amount, sequence: row.sequence,
                  dueDate: new Date(row.dueDate + "T00:00:00.000Z"),
                  periodStart: row.periodStart ? new Date(row.periodStart + "T00:00:00.000Z") : null,
                  periodEnd: row.periodEnd ? new Date(row.periodEnd + "T00:00:00.000Z") : null,
                })),
              } : undefined,
            }),
          ),
        },
      },

      include: {
        academicYear: true,

        classes: {
          include: {
            class: {
              include: {
                branch: {
                  select: {
                    id: true,
                    syllabusId: true,
                  },
                },
              },
            },
          },
        },

        items: {
          include: {
            feeCategory: true,
          },
        },
      },
    });
  });
},
};