import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";
import {
  buildParentWeeklyDigest,
  buildPrincipalDailyBriefing,
} from "@/features/communication/digests";
import { hasCommunicationPermission } from "@/features/communication/permissions";

export async function GET(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    const kind = new URL(request.url).searchParams.get("kind") ?? "principal";

    if (kind === "parent") {
      const parentUserId =
        new URL(request.url).searchParams.get("parentUserId") ?? actor.userId;
      if (
        parentUserId !== actor.userId &&
        !["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)
      ) {
        throw new ApiError(403, "Cannot preview another guardian's digest.");
      }
      return ApiResponse.success(
        await buildParentWeeklyDigest(
          actor.schoolId,
          actor.school.slug,
          parentUserId,
        ),
      );
    }

    if (!hasCommunicationPermission(actor, "VIEW_COMMUNICATION_ANALYTICS")) {
      throw new ApiError(403, "Executive briefing permission required.");
    }
    return ApiResponse.success(
      await buildPrincipalDailyBriefing(actor.schoolId, actor.school.slug),
    );
  });
}
