import { schoolContactInventory } from "@/features/privacy/contact-inventory.service";
import { canManageSchoolPrivacy, requireRecentAuthentication } from "@/features/privacy/privacy-policy";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export async function GET() {
  let response: Response;
  try {
    const actor = await requireMembership();
    if (!canManageSchoolPrivacy(actor)) throw new ApiError(403, "School privacy management permission required.");
    await requireRecentAuthentication(actor);
    response = ApiResponse.success(await schoolContactInventory(actor.schoolId));
  } catch (error) {
    response = error instanceof ApiError ? ApiResponse.error(error.message, error.status) : ApiResponse.error("Contact inventory could not be loaded.", 500);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
