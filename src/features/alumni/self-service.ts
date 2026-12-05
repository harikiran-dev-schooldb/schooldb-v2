import type { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireStudentAccess } from "@/lib/student-access";
import type { z } from "zod";

import type { updateOwnAlumniSchema } from "./alumni";

const selfServiceSelect = {
  id: true,
  graduationYear: true,
  graduationClass: true,
  currentCity: true,
  higherEducation: true,
  occupation: true,
  organization: true,
  linkedinUrl: true,
  contactConsent: true,
  engagementStatus: true,
  updatedAt: true,
  student: { select: { id: true, fullName: true, admissionNo: true, imageUrl: true } },
} satisfies Prisma.AlumniProfileSelect;

async function ownAlumniContext(studentId: string, schoolSlug?: string) {
  const context = await requireStudentAccess(schoolSlug, studentId);
  if (context.membership.role !== "STUDENT" || context.student.status !== "ALUMNI") {
    throw new ApiError(403, "Alumni self-service is available only to the linked alumnus account.");
  }
  return context;
}

export async function getOwnAlumniProfile(studentId: string, schoolSlug?: string) {
  const { membership } = await ownAlumniContext(studentId, schoolSlug);
  const profile = await prisma.alumniProfile.findFirst({
    where: { schoolId: membership.schoolId, studentId },
    select: selfServiceSelect,
  });
  if (!profile) throw new ApiError(404, "Alumni profile not found. Ask the school office to complete graduation first.");
  return profile;
}

export async function updateOwnAlumniProfile(
  studentId: string,
  input: z.infer<typeof updateOwnAlumniSchema>,
  schoolSlug?: string,
) {
  const { membership } = await ownAlumniContext(studentId, schoolSlug);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.alumniProfile.findFirst({
      where: { schoolId: membership.schoolId, studentId },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Alumni profile not found.");

    const profile = await tx.alumniProfile.update({
      where: { id: existing.id },
      data: { ...input, updatedByUserId: membership.userId },
      select: selfServiceSelect,
    });
    await writeAuditLog(tx, {
      actor: membership,
      module: "STUDENTS",
      action: "UPDATE",
      entityType: "AlumniProfile",
      entityId: existing.id,
      summary: "Alumnus updated their self-service profile.",
      metadata: { studentId, fields: Object.keys(input), source: "ALUMNI_SELF_SERVICE" },
    });
    return profile;
  });
}
