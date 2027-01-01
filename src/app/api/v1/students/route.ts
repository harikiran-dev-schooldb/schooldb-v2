import { studentContactReadRestricted } from "@/features/contact-access/enforcement";
import { redactContactPhones } from "@/features/contact-access/preview";
import { apiHandler } from "@/lib/api";
import { requirePermission, requireRole, requireTeacherFeatureAccess, teacherClassScope } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { ApiResponse } from "@/lib/response";

import { createStudentSchema } from "@/features/students/schemas/student.schema";
import { studentService } from "@/features/students/services/student.service";
import { StudentStatus } from "@/features/students/constants/student-status";
import { Gender } from "@/generated/prisma/enums";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole([
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "RECEPTIONIST",
    ]);

    const body = await createStudentSchema.parseAsync(await req.json());

    const student = await studentService.create(tenant.schoolId, body, tenant.userId);

    await recordAuditLog({
      actor: tenant,
      module: "STUDENTS",
      action: "CREATE",
      entityType: "STUDENT",
      entityId: student.id,
      summary: `Created student ${student.fullName || student.admissionNo} (${student.admissionNo}).`,
    });

    return ApiResponse.success(
      await studentContactReadRestricted(tenant) ? redactContactPhones(student) : student,
      `Student created successfully. ${student.loginAccess.message}`,
      201,
    );
  });
}

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requirePermission(PERMISSIONS.STUDENT_DIRECTORY_READ);
    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");

    let status: StudentStatus | undefined;
    if (statusParam) {
      const validStatuses = Object.values(StudentStatus);
      if (!validStatuses.includes(statusParam as StudentStatus)) {
        return ApiResponse.error("Invalid student status.", 400);
      }
      status = statusParam as StudentStatus;
    }

    const pageParam = Number(searchParams.get("page") ?? "1");
    const pageSizeParam = Number(searchParams.get("pageSize") ?? "10");
    const page =
      Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;
    const pageSize =
      Number.isFinite(pageSizeParam) && pageSizeParam > 0
        ? Math.min(Math.floor(pageSizeParam), 100)
        : 10;
    const search = searchParams.get("search") ?? undefined;
    const classId = searchParams.get("classId") || undefined;
    const sectionId = searchParams.get("sectionId") || undefined;
    const syllabusId = searchParams.get("syllabusId") || undefined;
    const branchId = searchParams.get("branchId") || undefined;
    const genderParam = searchParams.get("gender");
    const gender = genderParam && Object.values(Gender).includes(genderParam as Gender)
      ? genderParam as Gender
      : undefined;
    if (genderParam && !gender) {
      return ApiResponse.error("Invalid gender.", 400);
    }
    const isRteParam = searchParams.get("isRte");
    const isRte =
      isRteParam === "true" ? true : isRteParam === "false" ? false : undefined;

    let teacherScope:
      | Array<{ classId: string; sectionId: string }>
      | undefined;

    if (tenant.role === "TEACHER") {
      await requireTeacherFeatureAccess("STUDENTS");
      const allocations = await teacherClassScope(tenant.schoolId);

      teacherScope = allocations;

      if (
        classId &&
        !allocations.some(
          (item) =>
            item.classId === classId &&
            (!sectionId || item.sectionId === sectionId),
        )
      ) {
        return ApiResponse.error("This class or section is not assigned to you.", 403);
      }
    }

    const students = await studentService.list(tenant.schoolId, {
      protectContacts: await studentContactReadRestricted(tenant),
      sortBy: searchParams.get("sortBy") || undefined,
      sortOrder: searchParams.get("sortOrder") === "desc" ? "desc" : "asc",
      page,
      pageSize,
      search,
      status,
      classId,
      sectionId,
      syllabusId,
      branchId,
      gender,
      isRte,
      teacherScope,
    });
    return ApiResponse.success(students);
  });
}
