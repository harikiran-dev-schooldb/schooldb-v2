import { z } from "zod";
import { isCalendarDate, isPositiveMoney } from "../../fees/custom-schedule-validation";

export const feePaymentAllocationSchema = z.object({
  studentFeeInstallmentId: z.string().min(1),
  amount: z.coerce.number().refine(isPositiveMoney, "Enter a positive amount with at most two decimal places."),
});

export const feePaymentSchema = z.object({
  studentEnrollmentId: z.string().min(1),

  allocations: z
    .array(feePaymentAllocationSchema)
    .min(1, "At least one installment is required.").max(1000)
    .refine(rows => new Set(rows.map(row => row.studentFeeInstallmentId)).size === rows.length, "An installment cannot be selected twice."),

  paymentDate: z.string().refine(isCalendarDate, "Enter a valid payment date."),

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