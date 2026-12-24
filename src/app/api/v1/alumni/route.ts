import { createAlumniSchema, listAlumniSchema } from "@/features/alumni/alumni";
import { createAlumni, listAlumni, requireAlumniAccess } from "@/features/alumni/service";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireAlumniAccess();
    const params = new URL(request.url).searchParams;
    const input = listAlumniSchema.safeParse({
      search: params.get("search") ?? undefined,
      studentId: params.get("studentId") ?? undefined,
      graduationYear: params.get("graduationYear") ?? undefined,
      engagementStatus: params.get("engagementStatus") ?? undefined,
      graduationClass: params.get("graduationClass") ?? undefined,
      page: params.get("page") ?? undefined,
      pageSize: params.get("pageSize") ?? undefined,
    });
    if (!input.success) return ApiResponse.error("Invalid alumni filters.", 400);
    return ApiResponse.success(await listAlumni(tenant, input.data));
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const tenant = await requireAlumniAccess();
    const input = createAlumniSchema.safeParse(await request.json());
    if (!input.success) return ApiResponse.error(input.error.issues[0]?.message || "Invalid alumni record.", 400);
    return ApiResponse.success(await createAlumni(tenant, input.data), "Student graduated into the alumni directory.", 201);
  });
}
