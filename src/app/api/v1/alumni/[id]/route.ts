import { updateAlumniSchema } from "@/features/alumni/alumni";
import { requireAlumniAccess, updateAlumni } from "@/features/alumni/service";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  return apiHandler(async () => {
    const tenant = await requireAlumniAccess();
    const [{ id }, body] = await Promise.all([context.params, request.json()]);
    const input = updateAlumniSchema.safeParse(body);
    if (!input.success) return ApiResponse.error(input.error.issues[0]?.message || "Invalid alumni update.", 400);
    return ApiResponse.success(await updateAlumni(tenant, id, input.data), "Alumni profile updated.");
  });
}
