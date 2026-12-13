import { z } from "zod";
import { calendarDate,validMoney } from "../../../lib/form-validation.ts";

export const feePaymentAllocationSchema = z.object({
  studentFeeInstallmentId: z.string().min(1),
  amount: z.coerce.number().refine(validMoney,"Enter a positive amount in rupees with at most two decimal places."),
});

export const feePaymentSchema = z.object({
  studentEnrollmentId: z.string().min(1),

  allocations: z
    .array(feePaymentAllocationSchema)
    .min(1, "At least one installment is required.").max(1000).refine(rows=>new Set(rows.map(r=>r.studentFeeInstallmentId)).size===rows.length,"Duplicate installment allocation."),

  paymentDate: z.string().refine(v=>Boolean(calendarDate(v)),"Enter a valid payment date."),
  idempotencyKey: z.string().uuid().optional(),

  paymentMode: z.enum([
    "CASH",
    "UPI",
    "CARD",
    "BANK_TRANSFER",
    "CHEQUE",
    "ONLINE",
  ]),

  referenceNo: z.string().trim().optional(),

  remarks: z.string().trim().optional(),
});

export type FeePaymentInput =
  z.infer<typeof feePaymentSchema>;