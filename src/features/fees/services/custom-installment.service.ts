import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { customScheduleError } from "../custom-schedule-validation";

import {
  feeInstallmentRepository,
} from "../repositories/fee-installment.repository";

import type {
  CustomInstallmentsInput,
} from "../schemas/custom-installment.schema";

export const customInstallmentService = {
  async create(schoolId: string, feePlanItemId: string, input: CustomInstallmentsInput) {
    return runSerializableTransaction(async tx => {
      const item = await tx.feePlanItem.findFirst({
        where: { id: feePlanItemId, feePlan: { schoolId } },
        include: { feePlan: { include: { academicYear: true } }, _count: { select: { installments: true, customInstallments: true, studentFees: true, studentFeeItems: true } } },
      });
      if (!item || item.frequency !== "CUSTOM") throw new Error("Choose a custom fee item from this school.");
      if (item._count.customInstallments || item._count.installments || item._count.studentFees || item._count.studentFeeItems) throw new Error("Existing schedules or financial assignments must be preserved.");
      if (input.installments.length > 120) throw new Error("At most 120 installments may be configured.");
      const error = customScheduleError(input.installments, Number(item.amount), item.feePlan.academicYear);
      if (error) throw new Error(error);
      const result = await tx.feePlanCustomInstallment.createMany({
        data: input.installments.map(row => ({
          feePlanItemId, name: row.name.trim(), amount: row.amount, sequence: row.sequence,
          dueDate: new Date(row.dueDate + "T00:00:00.000Z"),
          periodStart: row.periodStart ? new Date(row.periodStart + "T00:00:00.000Z") : null,
          periodEnd: row.periodEnd ? new Date(row.periodEnd + "T00:00:00.000Z") : null,
        })),
      });
      return { feePlanItemId, count: result.count };
    });
  },

  async list(
    schoolId: string,
    feePlanItemId: string,
  ) {
    const item =
      await prisma.feePlanItem.findFirst({
        where: {
          id: feePlanItemId,

          feePlan: {
            schoolId,
          },
        },
      });

    if (!item) {
      throw new Error(
        "Fee plan item not found.",
      );
    }

    return feeInstallmentRepository.findCustomInstallments(
      feePlanItemId,
    );
  },
};