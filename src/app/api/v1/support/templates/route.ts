import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { supportActor } from "@/lib/support-tickets";

export async function GET() {
  return apiHandler(async () => {
    const actor = await supportActor();
    if (!actor.isAdmin && !["TEACHER", "STAFF"].includes(actor.role)) throw new ApiError(403, "Support staff only.");
    const item = await prisma.supportReplyTemplate.findUnique({ where: { schoolId: actor.schoolId } });
    return ApiResponse.success({ body: item?.body ?? "" });
  });
}

export async function PUT(request: Request) {
  return apiHandler(async () => {
    const actor = await supportActor();
    if (!actor.isAdmin) throw new ApiError(403, "Only support administrators can edit the shared template.");
    const input = z.object({ body: z.string().trim().max(2000) }).safeParse(await request.json());
    if (!input.success) throw new ApiError(400, "Use a template of up to 2000 characters.");
    const item = await prisma.supportReplyTemplate.upsert({
      where: { schoolId: actor.schoolId },
      create: { schoolId: actor.schoolId, body: input.data.body },
      update: { body: input.data.body },
    });
    return ApiResponse.success({ body: item.body });
  });
}
