import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import {
  createPermissionTemplate,
  listPermissionTemplates,
} from "@/features/designations/service";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const templates = await listPermissionTemplates(actor.schoolId);
    return ApiResponse.success({ templates });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const body = (await request.json()) as {
      name?: string;
      description?: string | null;
      baseRole?: string;
      modulePermissions?: string[];
      actionPermissions?: string[];
      defaultScope?: unknown;
    };
    const template = await createPermissionTemplate(actor, {
      name: body.name ?? "",
      description: body.description ?? null,
      baseRole: body.baseRole ?? "",
      modulePermissions: body.modulePermissions,
      actionPermissions: body.actionPermissions,
      defaultScope: body.defaultScope,
    });
    return ApiResponse.success({ template }, "Permission template created", 201);
  });
}
