import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { validatedCustomSchedule } from "../custom-schedule";

import {
  feeInstallmentRepository,
} from "../repositories/fee-installment.repository";

import type {
  CustomInstallmentsInput,
} from "../schemas/custom-installment.schema";

export const customInstallmentService = {
  async create(
    schoolId: string,
    feePlanItemId: string,
    input: CustomInstallmentsInput,
  ) {
    return runSerializableTransaction(async tx=>{
      const item=await tx.feePlanItem.findFirst({where:{id:feePlanItemId,feePlan:{schoolId}},include:{feePlan:{include:{academicYear:true}}}});
      if(!item)throw Error("Fee plan item not found.");
      if(item.frequency!=="CUSTOM")throw Error("Custom installments require CUSTOM fee frequency.");
      if(await tx.feePlanCustomInstallment.count({where:{feePlanItemId}}))throw Error("Custom installments are already configured.");
      if(await tx.feeInstallment.count({where:{feePlanItemId}}))throw Error("Generated installments cannot be changed.");
      const rows=validatedCustomSchedule(input.installments,Number(item.amount),item.feePlan.academicYear);
      const created=await tx.feePlanCustomInstallment.createMany({data:rows.map(row=>({...row,feePlanItemId}))});
      return {feePlanItemId,count:created.count};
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