import { updateOwnAlumniSchema } from "@/features/alumni/alumni";
import { getOwnAlumniProfile, updateOwnAlumniProfile } from "@/features/alumni/self-service";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";

type Context = { params: Promise<{ studentId: string }> };

export async function GET(_request: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId } = await context.params;
    return ApiResponse.success(await getOwnAlumniProfile(studentId));
  });
}

export async function PATCH(request: Request, context: Context) {
  return apiHandler(async () => {
    const [{ studentId }, body] = await Promise.all([context.params, request.json()]);
    const input = updateOwnAlumniSchema.safeParse(body);
    if (!input.success) return ApiResponse.error(input.error.issues[0]?.message || "Invalid alumni profile.", 400);
    return ApiResponse.success(await updateOwnAlumniProfile(studentId, input.data), "Your alumni profile has been updated.");
  });
}
