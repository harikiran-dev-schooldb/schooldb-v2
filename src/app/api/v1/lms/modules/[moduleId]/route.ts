import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { validateBody } from "@/lib/validation";
import { updateLmsModuleSchema } from "@/features/lms/schemas/lms.schema";
import { lmsService } from "@/features/lms/services/lms.service";

type Context = { params: Promise<{ moduleId: string }> };

export async function PATCH(req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { moduleId } = await context.params;
    const body = await validateBody(req, updateLmsModuleSchema);
    const updated = await lmsService.updateModule(tenant.schoolId, moduleId, body);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "UPDATE",
      entityType: "LMS_MODULE",
      entityId: updated.id,
      summary: `Updated chapter "${updated.title}".`,
    });
    return ApiResponse.success(updated, "Chapter updated.");
  });
}

export async function DELETE(_req: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const { moduleId } = await context.params;
    const deleted = await lmsService.deleteModule(tenant.schoolId, moduleId);
    await recordAuditLog({
      actor: tenant,
      module: "LMS",
      action: "DELETE",
      entityType: "LMS_MODULE",
      entityId: moduleId,
      summary: `Deleted LMS chapter (${moduleId}).`,
    });
    return ApiResponse.success(deleted, "Chapter deleted.");
  });
}
