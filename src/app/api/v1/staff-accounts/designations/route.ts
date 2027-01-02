import { apiHandler } from "@/lib/api";
import { requireRoleStrict } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import {
  createSchoolDesignation,
  listSchoolDesignations,
} from "@/features/designations/service";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const designations = await listSchoolDesignations(actor.schoolId);
    return ApiResponse.success({ designations });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRoleStrict(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const body = (await request.json()) as {
      name?: string;
      description?: string | null;
      baseRole?: string;
      permissionTemplateId?: string | null;
    };
    const designation = await createSchoolDesignation(actor, {
      name: body.name ?? "",
      description: body.description ?? null,
      baseRole: body.baseRole ?? "",
      permissionTemplateId: body.permissionTemplateId ?? null,
    });
    return ApiResponse.success({ designation }, "Designation created", 201);
  });
}
