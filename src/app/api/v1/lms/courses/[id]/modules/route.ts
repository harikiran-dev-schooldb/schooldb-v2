import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTeacherClassSection } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { createLmsModuleSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { id } = await context.params;
    const body = await validateBody(req, createLmsModuleSchema);

    if (tenant.role === "TEACHER") {
      const course = await lmsService.getCourseDetail(tenant.schoolId, id);
      await requireTeacherClassSection(
        course.class.id,
        course.section?.id || undefined,
      );
    }

    const mod = await lmsService.createModule(tenant.schoolId, id, body);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "CREATE",
      entityType: "LMS_MODULE",
      entityId: mod.id,
      summary: `Added chapter "${mod.title}" to LMS course.`,
    });
    return ApiResponse.success(mod, "Chapter added.", 201);
  });
}
