import { previewAutomationRule } from "@/features/automation/service";
import { requireAutomationAccess } from "@/features/automation/access";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { ApiResponse } from "@/lib/response";

export async function GET(_: Request,{params}:{params:Promise<{id:string}>}) {
  return apiHandler(async()=>{
    const actor=await requireAutomationAccess();
    const {id}=await params;
    const preview=await previewAutomationRule(actor.schoolId,id);
    if(!preview) throw new ApiError(404,"Rule or source unavailable.");
    return ApiResponse.success(preview);
  });
}
