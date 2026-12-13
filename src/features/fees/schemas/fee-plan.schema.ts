import { z } from "zod";
import { customInstallmentSchema } from "./custom-installment.schema";
import { customScheduleError, isPositiveMoney } from "../custom-schedule-validation";

export const feePlanItemSchema = z.object({
  feeCategoryId: z.string().min(1),

  frequency: z.enum([
    "MONTHLY",
    "QUARTERLY",
    "TERMLY",
    "HALF_YEARLY",
    "ANNUAL",
    "CUSTOM",
  ]),

  amount: z.coerce.number().refine(isPositiveMoney, "Enter a positive amount with at most two decimal places."),

  mandatory: z.boolean().optional().default(true),
  customInstallments: z.array(customInstallmentSchema).max(120).optional(),
});

export const feePlanSchema = z.object({
  academicYearId: z.string().min(1),

  name: z
    .string()
    .trim()
    .min(1, "Fee plan name is required.")
    .max(150),

  description: z
    .string()
    .trim()
    .max(500)
    .optional(),

  appliesToAllClasses: z.boolean().optional().default(false),

  classIds: z.array(z.string().min(1)).default([]),

  items: z
    .array(feePlanItemSchema)
    .min(1, "At least one fee item is required."),
});

export const feePlanCreateSchema = feePlanSchema.superRefine((value, ctx) => {
  const seen = new Set<string>();
  value.items.forEach((item, index) => {
    if (seen.has(item.feeCategoryId)) ctx.addIssue({ code: "custom", path: ["items", index, "feeCategoryId"], message: "Fee category is repeated." });
    seen.add(item.feeCategoryId);
    const error = item.frequency === "CUSTOM"
      ? customScheduleError(item.customInstallments ?? [], item.amount)
      : item.customInstallments?.length ? "Custom installments require CUSTOM frequency." : null;
    if (error) ctx.addIssue({ code: "custom", path: ["items", index, "customInstallments"], message: error });
  });
});

export const feePlanStatusSchema = z.object({
  active: z.boolean(),
});

export type FeePlanStatusInput = z.infer<
  typeof feePlanStatusSchema
>;

// Raw values used by React Hook Form
export type FeePlanFormValues =
  z.input<typeof feePlanSchema>;

// Validated/transformed values after Zod parsing
export type FeePlanInput =
  z.output<typeof feePlanSchema>;