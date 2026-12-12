import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { getUnifiedOperations } from "@/features/unified-operations/service";
import { ApiResponse } from "@/lib/response";
export const dynamic="force-dynamic";
export async function GET() {
  return apiHandler(async()=>{
    const actor=await requireTenant();
    if(actor.role==="TEACHER" || !isRouteAllowed(actor.school,"dashboard") || !isMemberRouteAllowed(actor,"dashboard")) throw new ApiError(403,"Dashboard unavailable.");
    return ApiResponse.success(await getUnifiedOperations(actor));
  });
}
