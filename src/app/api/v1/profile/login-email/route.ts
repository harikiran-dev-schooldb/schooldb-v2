import { requireMembership } from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { STAFF_EMAIL_ROLES } from "@/features/auth/staff-email.service";
import { staffEmailDisplay } from "@/features/auth/staff-email-policy";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireMembership();
    if (!STAFF_EMAIL_ROLES.some(role => role === actor.role)) {
      return ApiResponse.success({ supported: false });
    }
    return ApiResponse.success({ supported: true, ...staffEmailDisplay(actor) });
  });
}
