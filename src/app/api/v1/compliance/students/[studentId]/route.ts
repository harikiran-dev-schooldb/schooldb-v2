import { z } from "zod";

import { updateComplianceStudentProfile } from "@/features/compliance/service";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";

const nullableText = (max: number) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();
const nullableEmail = z.string().trim().max(320).refine(
  (value) => value === "" || z.string().email().safeParse(value).success,
  "Enter a valid email address.",
).transform((value) => value || null).nullable().optional();

const profileSchema = z.object({
  fullName: nullableText(255),
  fatherName: nullableText(255),
  motherName: nullableText(255),
  guardianName: nullableText(255),
  fatherPhone: nullableText(30),
  motherPhone: nullableText(30),
  guardianPhone: nullableText(30),
  fatherEmail: nullableEmail,
  motherEmail: nullableEmail,
  email: nullableEmail,
  address: nullableText(1000),
  city: nullableText(100),
  state: nullableText(100),
  pincode: nullableText(20),
  joinedDate: z.string().date().nullable().optional(),
  nationality: nullableText(100),
  apaarId: nullableText(100),
  penNo: nullableText(100),
}).strict().refine((value) => Object.keys(value).length > 0, "Submit at least one field.");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ studentId: string }> },
) {
  return apiHandler(async () => {
    const [actor, { studentId }, profile] = await Promise.all([
      requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]),
      context.params,
      request.json().then((body) => profileSchema.parse(body)),
    ]);
    const restricted = await studentContactReadRestricted(actor);
    if (restricted) {
      for (const key of ["fatherPhone", "motherPhone", "guardianPhone", "fatherEmail", "motherEmail", "email", "address", "city", "state", "pincode"] as const) delete profile[key];
    }
    const student = await updateComplianceStudentProfile({ actor, studentId, profile });
    return ApiResponse.success(
      restricted ? redactContactPhonesDeep(student) : student,
      "Student compliance record updated.",
    );
  });
}
