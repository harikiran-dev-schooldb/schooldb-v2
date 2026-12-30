import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { executeVoiceTool } from "@/features/voice-assistant/service";
import { VOICE_TOOL_NAMES } from "@/features/voice-assistant/types";

const toolRequestSchema = z.object({
  schoolSlug: z.string().trim().min(1).max(120).optional(),
  name: z.enum(VOICE_TOOL_NAMES),
});

export async function POST(request: Request) {
  return apiHandler(async () => {
    const rawBody = await request.json().catch(() => ({}));
    const parsed = toolRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return ApiResponse.error("Invalid voice tool request.", 400);
    }

    const result = await executeVoiceTool({
      schoolSlug: parsed.data.schoolSlug,
      name: parsed.data.name,
    });

    return ApiResponse.success(result);
  });
}
