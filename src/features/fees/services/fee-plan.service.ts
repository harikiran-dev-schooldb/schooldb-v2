import { prisma } from "@/lib/prisma";
import { hasFeePlanFinancialLinks, sameFeePlanStructure } from "../fee-plan-structure";

import { feePlanRepository } from "../repositories/fee-plan.repository";
import type { FeePlanInput } from "../schemas/fee-plan.schema";

export const feePlanService = {
  list(schoolId: string) {
    return feePlanRepository.list(schoolId);
  },

  findById(
    id: string,
    schoolId: string,
  ) {
    return feePlanRepository.findById(
      id,
      schoolId,
    );
  },

  async validateReferences(
    schoolId: string,
    input: FeePlanInput,
  ) {
    /*
     * Academic year must belong to this school.
     */
    const academicYear =
      await prisma.academicYear.findFirst({
        where: {
          id: input.academicYearId,
          schoolId,
        },
        select: {
          id: true,
        },
      });

    if (!academicYear) {
      throw new Error(
        "Academic year not found.",
      );
    }

    /*
     * Classes must belong to this school.
     *
     * Only validate classIds when the fee plan
     * is not applied to all classes.
     */
    if (
      !input.appliesToAllClasses &&
      input.classIds.length > 0
    ) {
      const uniqueClassIds = [
        ...new Set(input.classIds),
      ];

      const classes =
        await prisma.class.findMany({
          where: {
            schoolId,
            id: {
              in: uniqueClassIds,
            },
          },
          select: {
            id: true,
          },
        });

      if (
        classes.length !==
        uniqueClassIds.length
      ) {
        throw new Error(
          "One or more selected classes were not found.",
        );
      }
    }

    /*
     * Every fee category used by the plan must
     * belong to this school.
     */
    const feeCategoryIds = [
      ...new Set(
        input.items.map(
          (item) => item.feeCategoryId,
        ),
      ),
    ];

    if (feeCategoryIds.length > 0) {
      const categories =
        await prisma.feeCategory.findMany({
          where: {
            schoolId,
            id: {
              in: feeCategoryIds,
            },
          },
          select: {
            id: true,
          },
        });

      if (
        categories.length !==
        feeCategoryIds.length
      ) {
        throw new Error(
          "One or more selected fee categories were not found.",
        );
      }
    }
  },

  async create(
    schoolId: string,
    input: FeePlanInput,
  ) {
    if (
      !input.appliesToAllClasses &&
      input.classIds.length === 0
    ) {
      throw new Error(
        "Select at least one class or apply the fee plan to all classes.",
      );
    }

    await this.validateReferences(
      schoolId,
      input,
    );

    const existing =
      await feePlanRepository.list(
        schoolId,
      );

    const duplicate = existing.some(
      (plan) =>
        plan.academicYearId ===
          input.academicYearId &&
        plan.name.trim().toLowerCase() ===
          input.name.trim().toLowerCase(),
    );

    if (duplicate) {
      throw new Error(
        "A fee plan with this name already exists for this academic year.",
      );
    }

    return feePlanRepository.create(
      schoolId,
      input,
    );
  },

  async update(
    id: string,
    schoolId: string,
    input: FeePlanInput,
  ) {
    if (
      !input.appliesToAllClasses &&
      input.classIds.length === 0
    ) {
      throw new Error(
        "Select at least one class or apply the fee plan to all classes.",
      );
    }

    const existing =
      await feePlanRepository.findById(
        id,
        schoolId,
      );

    if (!existing) {
      throw new Error(
        "Fee plan not found.",
      );
    }

    /*
     * Validate all incoming references before
     * allowing the update.
     */
    await this.validateReferences(
      schoolId,
      input,
    );

    /*
     * Once installments exist, the financial
     * structure of the fee plan becomes immutable.
     */
    if (hasFeePlanFinancialLinks(existing.items) &&
      (input.academicYearId !== existing.academicYearId || !sameFeePlanStructure(existing.items, input.items))) {
      throw new Error("This fee plan has configured schedules or assigned fees. Create a new fee plan to change the financial structure.");
    }

    const plans =
      await feePlanRepository.list(
        schoolId,
      );

    const duplicate = plans.some(
      (plan) =>
        plan.id !== id &&
        plan.academicYearId ===
          input.academicYearId &&
        plan.name.trim().toLowerCase() ===
          input.name.trim().toLowerCase(),
    );

    if (duplicate) {
      throw new Error(
        "A fee plan with this name already exists for this academic year.",
      );
    }

    return feePlanRepository.update(
      id,
      schoolId,
      input,
    );
  },

    async changeStatus(
  id: string,
  schoolId: string,
  active: boolean,
) {
  const existing =
    await feePlanRepository.findById(
      id,
      schoolId,
    );

  if (!existing) {
    throw new Error(
      "Fee plan not found.",
    );
  }

  if (existing.active === active) {
    return existing;
  }

  return feePlanRepository.updateStatus(
    id,
    schoolId,
    active,
  );
},
};