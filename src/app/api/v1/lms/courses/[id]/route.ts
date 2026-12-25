import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { updateLmsCourseSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { id } = await context.params;
    const course = await lmsService.getCourseDetail(tenant.schoolId, id);
    if (tenant.role === "TEACHER") {
      await requireTeacherClassSection(
        course.class.id,
        course.section?.id || undefined,
      );
    }
    return ApiResponse.success(course);
  });
}

export async function PATCH(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { id } = await context.params;
    const body = await validateBody(req, updateLmsCourseSchema);

    if (tenant.role === "TEACHER") {
      const existing = await lmsService.getCourseDetail(tenant.schoolId, id);
      await requireTeacherClassSection(
        body.classId ?? existing.class.id,
        (body.sectionId ?? existing.section?.id) || undefined,
      );
    }

    const updated = await lmsService.updateCourse(tenant.schoolId, id, body);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "UPDATE",
      entityType: "LMS_COURSE",
      entityId: updated.id,
      summary: `Updated LMS course: ${updated.title}.`,
    });

    return ApiResponse.success(updated, "Course updated.");
  });
}

export async function DELETE(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { id } = await context.params;
    if (tenant.role === "TEACHER") {
      const existing = await lmsService.getCourseDetail(tenant.schoolId, id);
      await requireTeacherClassSection(
        existing.class.id,
        existing.section?.id || undefined,
      );
    }
    const deleted = await lmsService.deleteCourse(tenant.schoolId, id);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "DELETE",
      entityType: "LMS_COURSE",
      entityId: id,
      summary: `Deleted LMS course (${id}).`,
    });
    return ApiResponse.success(deleted, "Course deleted.");
  });
}
