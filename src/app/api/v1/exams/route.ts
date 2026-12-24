import { apiHandler } from "@/lib/api";
import {
  classTeacherScope,
  requireRole,
  requireTeacherFeatureAccess,
  teacherAllocationScope,
} from "@/lib/auth";
import { ApiResponse } from "@/lib/response";

import { examService } from "@/features/exams/services/exam.service";
import { createExamSchema } from "@/features/exams/schemas/exam.schema";
import { resolveDefaultAcademicYearId } from "@/lib/academic-year";
import { recordAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    if (tenant.role === "TEACHER") await requireTeacherFeatureAccess("EXAMS");
    const teacherScope = tenant.role === "TEACHER"
      ? await Promise.all([
          teacherAllocationScope(tenant.schoolId),
          classTeacherScope(tenant.schoolId),
        ]).then(([subjectAllocations, classAssignments]) => [
          ...subjectAllocations,
          ...classAssignments.map((item) => ({ ...item, subjectId: undefined })),
        ])
      : undefined;
    const academicYearId = await resolveDefaultAcademicYearId(
      tenant.schoolId,
      new URL(request.url).searchParams.get("academicYearId"),
    );
    const exams = await examService.getAll(tenant.schoolId, teacherScope, academicYearId);
    return ApiResponse.success(exams);
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const body = await request.json();
    const parsed = createExamSchema.safeParse(body);
    if (!parsed.success) {
      return ApiResponse.error(
        parsed.error.issues[0]?.message || "Invalid exam data.",
        400,
      );
    }
    const exam = await examService.create(tenant.schoolId, {
      academicYearId: parsed.data.academicYearId,
      name: parsed.data.name,
      startDate: new Date(parsed.data.startDate),
      endDate: new Date(parsed.data.endDate),
    });
    await recordAuditLog({
      actor: tenant,
      module: "ACADEMICS",
      action: "CREATE",
      entityType: "EXAM",
      entityId: exam.id,
      summary: `Created exam: ${exam.name}.`,
    });
    return ApiResponse.success(exam, "Exam created successfully.", 201);
  });
}
