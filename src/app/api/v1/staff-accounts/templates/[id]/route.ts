import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import {
  duplicatePermissionTemplate,
  updatePermissionTemplate,
} from "@/features/designations/service";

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
      modulePermissions?: string[];
      actionPermissions?: string[];
      defaultScope?: unknown;
      isActive?: boolean;
    };
    const result = await updatePermissionTemplate(actor, id, body);
    return ApiResponse.success(result);
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await context.params;
    let body: { name?: string } = {};
    try {
      body = (await request.json()) as { name?: string };
    } catch {
      body = {};
    }
    const template = await duplicatePermissionTemplate(actor, id, body.name);
    return ApiResponse.success({ template }, "Permission template duplicated", 201);
  });
}
