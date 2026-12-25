import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { lmsRepository } from "@/features/lms/repositories/lms.repository";
import { updateLmsAssignmentSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ assignmentId: string }> };

export async function PATCH(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { assignmentId } = await context.params;
    const body = await validateBody(req, updateLmsAssignmentSchema);

    if (tenant.role === "TEACHER") {
      const existing = await lmsRepository.findAssignmentById(
        tenant.schoolId,
        assignmentId,
      );
      if (!existing) throw new ApiError(404, "Assignment not found.");
      await requireTeacherClassSection(
        existing.course.classId,
        existing.course.sectionId || undefined,
      );
    }

    const updated = await lmsService.updateAssignment(
      tenant.schoolId,
      assignmentId,
      body,
    );
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "UPDATE",
      entityType: "LMS_ASSIGNMENT",
      entityId: updated.id,
      summary: `Updated LMS assignment "${updated.title}".`,
    });
    return ApiResponse.success(updated, "Assignment updated.");
  });
}

export async function DELETE(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { assignmentId } = await context.params;

    if (tenant.role === "TEACHER") {
      const existing = await lmsRepository.findAssignmentById(
        tenant.schoolId,
        assignmentId,
      );
      if (!existing) throw new ApiError(404, "Assignment not found.");
      await requireTeacherClassSection(
        existing.course.classId,
        existing.course.sectionId || undefined,
      );
    }

    const result = await lmsService.deleteAssignment(tenant.schoolId, assignmentId);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "DELETE",
      entityType: "LMS_ASSIGNMENT",
      entityId: assignmentId,
      summary: `Deleted LMS assignment (${assignmentId}).`,
    });
    return ApiResponse.success(result, "Assignment deleted.");
  });
}
