import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { updateSchoolDesignation } from "@/features/designations/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      description?: string | null;
      baseRole?: string;
      permissionTemplateId?: string | null;
      isActive?: boolean;
    };
    const designation = await updateSchoolDesignation(actor, id, body);
    return ApiResponse.success({ designation });
  });
}
