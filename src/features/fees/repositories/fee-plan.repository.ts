import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { validatedCustomSchedule } from "../custom-schedule";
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
            class: true,
          },
        },

        items: {
  include: {
    feeCategory: true,

    _count: {
      select: {
        installments: true,
        customInstallments: true,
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
            class: true,
          },
        },

        items: {
  include: {
    feeCategory: true,
    customInstallments: {orderBy:{sequence:"asc"}},
    _count: {
      select: {
        installments: true,
        customInstallments: true,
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
              installments: true,
        customInstallments: true,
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
    return runSerializableTransaction(async (tx) => {
        const year=await tx.academicYear.findFirst({where:{id:input.academicYearId,schoolId},select:{startDate:true,endDate:true}});
        if(!year)throw Error("Academic year not found.");
        const duplicate=await tx.feePlan.findFirst({where:{schoolId,academicYearId:input.academicYearId,name:{equals:input.name,mode:"insensitive"}},select:{id:true}});
        if(duplicate)throw Error("A fee plan with this name already exists for this academic year.");
        const categoryIds=[...new Set(input.items.map(item=>item.feeCategoryId))];
        if(await tx.feeCategory.count({where:{schoolId,id:{in:categoryIds}}})!==categoryIds.length)throw Error("Invalid fee category.");
        const classIds=[...new Set(input.classIds)];
        if(!input.appliesToAllClasses&&(!classIds.length||await tx.class.count({where:{schoolId,id:{in:classIds}}})!==classIds.length))throw Error("Select valid classes.");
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
                      create: classIds.map(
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
                    customInstallments: item.frequency==="CUSTOM"?{create:validatedCustomSchedule(item.customInstallments??[],item.amount,year)}:undefined,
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
    });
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
                installments: true,
        customInstallments: true,
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new Error("Fee plan not found.");
    }

    const hasInstallments = existing.items.some(
      (item) => item._count.installments > 0||item._count.customInstallments>0,
    );

    const year=await tx.academicYear.findFirst({where:{id:input.academicYearId,schoolId},select:{startDate:true,endDate:true}});
    if(!year)throw Error("Academic year not found.");
    if(hasInstallments&&existing.academicYearId!==input.academicYearId)throw Error("The academic year of a configured fee plan cannot be changed.");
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
                  create: input.classIds.map(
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
                create: input.classIds.map(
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
              customInstallments:item.frequency==="CUSTOM"?{create:validatedCustomSchedule(item.customInstallments??[],item.amount,year)}:undefined,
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
  });
},
};