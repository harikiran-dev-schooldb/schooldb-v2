import { z } from "zod";

import { createParentInvitationToken, DEFAULT_PARENT_INVITATION_TTL_MS, parentInvitationTokenHash } from "@/features/privacy/parent-registration";
import { getSchoolPrivacyPolicy } from "@/features/privacy/privacy-policy";
import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

const inputSchema = z.object({
  studentId: z.string().min(1),
  expiresInHours: z.number().int().min(1).max(24 * 30).default(24 * 7),
});

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"]);
    const policy = await getSchoolPrivacyPolicy(actor.schoolId);
    if (!policy.parentSelfRegistrationEnabled) throw new ApiError(403, "Parent self-registration is disabled for this school.");
    const input = inputSchema.parse(await request.json());
    const student = await prisma.student.findFirst({ where: { id: input.studentId, schoolId: actor.schoolId, status: "ACTIVE" }, select: { id: true } });
    if (!student) throw new ApiError(404, "Student not found in this school.");
    const token = createParentInvitationToken();
    const expiresAt = new Date(Date.now() + (input.expiresInHours * 60 * 60 * 1000 || DEFAULT_PARENT_INVITATION_TTL_MS));
    const invitation = await prisma.$transaction(async (tx) => {
      const created = await tx.parentRegistrationInvitation.create({
        data: { schoolId: actor.schoolId, studentId: student.id, tokenHash: parentInvitationTokenHash(token), expiresAt, createdByUserId: actor.userId },
        select: { id: true, expiresAt: true },
      });
      await writeAuditLog(tx, { actor, module: "STUDENTS", action: "CREATE", entityType: "PARENT_REGISTRATION_INVITATION", entityId: created.id, summary: "Created a parent registration invitation." });
      return created;
    });
    return ApiResponse.success({ ...invitation, registrationUrl: `${new URL(request.url).origin}/parent-register/${token}` }, "Parent invitation created.", 201);
  });
}
