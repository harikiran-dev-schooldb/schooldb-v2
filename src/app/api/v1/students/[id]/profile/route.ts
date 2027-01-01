import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { requirePermission, requireTeacherFeatureAccess, requireTeacherStudent, requireTenant } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";

import { studentService } from "@/features/students/services/student.service";
import { prisma } from "@/lib/prisma";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  req: Request,
  { params }: Props
) {
  return apiHandler(async () => {
    const { id } = await params;

    const tenant = await requireTenant();
    if (tenant.role === "TEACHER") {
      await requireTeacherFeatureAccess("STUDENTS");
      await requireTeacherStudent(id);
    } else {
      await requirePermission(PERMISSIONS.STUDENT_PRIVATE_READ);
    }

    const student = await studentService.profile(
      id,
      tenant.schoolId
    );

    const policy = await prisma.schoolPrivacyPolicy.findUnique({ where: { schoolId: tenant.schoolId }, select: { mode: true } });
    if (policy && policy.mode !== "STANDARD") {
      for (const field of ["phone", "alternatePhone", "email", "address", "city", "district", "state", "pincode", "country", "fatherPhone", "fatherEmail", "motherPhone", "motherEmail", "guardianPhone", "doctorPhone"] as const) {
        student[field] = null;
      }
    }

    return ApiResponse.success(await studentContactReadRestricted(tenant) ? { ...redactContactPhonesDeep(student), contactPrivacyPreview: true } : student);
  });
}
