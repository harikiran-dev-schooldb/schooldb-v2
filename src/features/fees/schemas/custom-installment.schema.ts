import { z } from "zod";
import { isPositiveMoney } from "../custom-schedule-validation.ts";

export const customInstallmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Installment name is required.")
    .max(100),

  amount: z.coerce
    .number()
    .refine(isPositiveMoney, "Enter a positive amount with at most two decimal places."),

  dueDate: z
    .string()
    .refine(value => z.iso.date().safeParse(value).success, "Enter a valid due date."),

  sequence: z
    .number()
    .int()
    .positive(),

  periodStart: z
    .string()
    .optional(),

  periodEnd: z
    .string()
    .optional(),
});

export const customInstallmentsSchema = z.object({
  installments: z
    .array(customInstallmentSchema)
    .min(1, "At least one installment is required.").max(120),
});

export type CustomInstallmentsInput =
  z.infer<typeof customInstallmentsSchema>;