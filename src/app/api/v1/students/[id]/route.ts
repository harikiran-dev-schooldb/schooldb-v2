import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { redactContactPhonesDeep } from "@/features/contact-access/preview";
import { NextRequest } from "next/server";

import { ApiResponse } from "@/lib/response";
import { apiHandler } from "@/lib/api";
import { requireRole, requireTeacherFeatureAccess, requireTeacherStudent, requireTenant } from "@/lib/auth";

import { createStudentSchema } from "@/features/students/schemas/student.schema";
import { studentService } from "@/features/students/services/student.service";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { isContactRequester } from "@/features/contact-access/policy";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiHandler(async () => {
    const tenant = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "RECEPTIONIST",
    ]);
    const body = await req.json();
    const data = createStudentSchema.parse(body);
    const { id } = await params;

    const student = await studentService.update(id, tenant.schoolId, data, tenant.userId, isContactRequester(tenant));
    await recordAuditLog({
      actor: tenant,
      module: "STUDENTS",
      action: "UPDATE",
      entityType: "STUDENT",
      entityId: student.id,
      summary: `Updated student ${student.fullName || student.admissionNo} (${student.admissionNo}).`,
    });
    return ApiResponse.success(
      await studentContactReadRestricted(tenant) ? redactContactPhonesDeep(student) : student,
      `Student updated successfully. ${student.loginAccess.message}`,
    );
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return apiHandler(async () => {
    const tenant = await requireTenant();
    const { id } = await params;
    if (tenant.role === "TEACHER") {
      await requireTeacherFeatureAccess("STUDENTS");
      await requireTeacherStudent(id);
    }
    const student = await studentService.get(id, tenant.schoolId);
    // Expose presence only: ciphertext and key material stay behind the vault API.
    const encryptedContact = await prisma.encryptedStudentData.findUnique({
      where: { schoolId_studentId_category: { schoolId: tenant.schoolId, studentId: id, category: "CONTACT" } },
      select: { id: true },
    });
    return ApiResponse.success({
      ...(await studentContactReadRestricted(tenant) ? redactContactPhonesDeep(student) : student),
      hasEncryptedContacts: Boolean(encryptedContact),
    });
  });
}
