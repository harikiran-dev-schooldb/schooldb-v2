import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { createVoiceSession } from "@/features/voice-assistant/service";
import { VOICE_PERSONA_IDS } from "@/features/voice-assistant/types";

const sessionRequestSchema = z.object({
  schoolSlug: z.string().trim().min(1).max(120).optional(),
  persona: z.enum(VOICE_PERSONA_IDS).default("jarvis"),
});

export async function POST(request: Request) {
  return apiHandler(async () => {
    const rawBody = await request.json().catch(() => ({}));
    const parsed = sessionRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return ApiResponse.error("Invalid voice session request.", 400);
    }

    const session = await createVoiceSession({
      schoolSlug: parsed.data.schoolSlug,
      persona: parsed.data.persona,
    });

    return ApiResponse.success(session, "Voice session ready.");
  });
}
