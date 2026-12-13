import { z } from "zod";

export const studentEnrollmentSchema = z.object({
  studentId: z.string().min(1),

  academicYearId: z.string().min(1),

  classId: z.string().min(1),

  sectionId: z.string().min(1),

  rollNo: z.coerce.number().int().positive().optional(),

  admissionDate: z.union([z.iso.date(), z.literal("")]).optional(),

  active: z.boolean().default(true),
  paidClassCorrection: z.object({ fingerprint: z.string().regex(/^[a-f0-9]{64}$/), reason: z.string().trim().min(5).max(500) }).strict().optional(),
});

export type StudentEnrollmentFormInput =
  z.input<typeof studentEnrollmentSchema>;

export type StudentEnrollmentFormOutput =
  z.output<typeof studentEnrollmentSchema>;
