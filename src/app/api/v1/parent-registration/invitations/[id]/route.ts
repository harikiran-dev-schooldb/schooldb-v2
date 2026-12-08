import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Context) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"]);
    const id = (await params).id;
    const revokedAt = new Date();
    const revoked = await prisma.$transaction(async (tx) => {
      const result = await tx.parentRegistrationInvitation.updateMany({
        where: { id, schoolId: actor.schoolId, usedAt: null, revokedAt: null },
        data: { revokedAt },
      });
      if (result.count !== 1) throw new ApiError(404, "Active invitation not found.");
      await writeAuditLog(tx, { actor, module: "STUDENTS", action: "DISABLE", entityType: "PARENT_REGISTRATION_INVITATION", entityId: id, summary: "Revoked a parent registration invitation." });
      return { id, revokedAt };
    });
    return ApiResponse.success(revoked, "Parent invitation revoked.");
  });
}
