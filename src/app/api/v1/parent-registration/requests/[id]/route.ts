import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

type Context = { params: Promise<{ id: string }> };
const inputSchema = z.object({ status: z.enum(["APPROVED", "REJECTED"]), reviewNote: z.string().trim().max(500).optional() });

export async function PATCH(request: Request, { params }: Context) {
  return apiHandler(async () => {
    const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"]);
    const input = inputSchema.parse(await request.json());
    const id = (await params).id;
    const result = await prisma.$transaction(async (tx) => {
      const registration = await tx.parentRegistrationRequest.findFirst({
        where: { id, schoolId: actor.schoolId, status: "PENDING" },
        select: { id: true, studentId: true, parentUserId: true, relationship: true },
      });
      if (!registration) throw new ApiError(404, "Pending parent registration request not found.");
      const updated = await tx.parentRegistrationRequest.update({
        where: { id: registration.id },
        data: { status: input.status, reviewedAt: new Date(), reviewedByUserId: actor.userId, reviewNote: input.reviewNote },
        select: { id: true, status: true },
      });
      if (input.status === "APPROVED") {
        await tx.parentStudentLink.upsert({
          where: { schoolId_parentUserId_studentId: { schoolId: actor.schoolId, parentUserId: registration.parentUserId, studentId: registration.studentId } },
          create: { schoolId: actor.schoolId, parentUserId: registration.parentUserId, studentId: registration.studentId, relationship: registration.relationship, active: true },
          update: { relationship: registration.relationship, active: true },
        });
        await tx.membership.updateMany({
          where: { schoolId: actor.schoolId, userId: registration.parentUserId, role: "PARENT" },
          data: { isActive: true },
        });
      }
      await writeAuditLog(tx, { actor, module: "STUDENTS", action: "UPDATE", entityType: "PARENT_REGISTRATION_REQUEST", entityId: registration.id, summary: `${input.status === "APPROVED" ? "Approved" : "Rejected"} a parent registration request.` });
      return updated;
    });
    return ApiResponse.success(result, `Parent registration ${input.status.toLowerCase()}.`);
  });
}
