import type { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { z } from "zod";

import type { createAlumniSchema, listAlumniSchema, updateAlumniSchema } from "./alumni";
import { canContactAlumnus, compareAlumniRegister } from "./alumni";

const ADMIN_ROLES = ["SUPER_ADMIN", "SCHOOL_ADMIN"];

const alumniSelect = {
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
  lastContactedAt: true,
  notes: true,
  updatedAt: true,
  student: {
    select: {
      id: true,
      fullName: true,
      admissionNo: true,
      email: true,
      phone: true,
      imageUrl: true,
    },
  },
} satisfies Prisma.AlumniProfileSelect;

type AlumniRow = Prisma.AlumniProfileGetPayload<{ select: typeof alumniSelect }>;

function formatAlumnus(profile: AlumniRow) {
  return {
    ...profile,
    student: {
      ...profile.student,
      email: canContactAlumnus(profile) ? profile.student.email : null,
      phone: canContactAlumnus(profile) ? profile.student.phone : null,
    },
  };
}

export async function requireAlumniAccess() {
  return requireRole(ADMIN_ROLES);
}

export async function listAlumni(
  tenant: Awaited<ReturnType<typeof requireAlumniAccess>>,
  input: z.infer<typeof listAlumniSchema>,
) {
  const search = input.search || undefined;
  const where: Prisma.AlumniProfileWhereInput = {
    schoolId: tenant.schoolId,
    ...(input.studentId ? { studentId: input.studentId } : {}),
    ...(input.graduationYear ? { graduationYear: input.graduationYear } : {}),
    ...(input.engagementStatus ? { engagementStatus: input.engagementStatus } : {}),
    ...(input.graduationClass ? { graduationClass: input.graduationClass } : {}),
    ...(search ? {
      OR: [
        { student: { fullName: { contains: search, mode: "insensitive" } } },
        { student: { admissionNo: { contains: search, mode: "insensitive" } } },
        { organization: { contains: search, mode: "insensitive" } },
        { occupation: { contains: search, mode: "insensitive" } },
      ],
    } : {}),
  };

  const [index, total, consented, engaged, candidates, batches] = await Promise.all([
    prisma.alumniProfile.findMany({
      where,
      select: { id: true, graduationYear: true, graduationClass: true, student: { select: { admissionNo: true } } },
    }),
    prisma.alumniProfile.count({ where: { schoolId: tenant.schoolId } }),
    prisma.alumniProfile.count({ where: { schoolId: tenant.schoolId, contactConsent: true, engagementStatus: { not: "DO_NOT_CONTACT" } } }),
    prisma.alumniProfile.count({
      where: { schoolId: tenant.schoolId, engagementStatus: { in: ["ENGAGED", "MENTOR", "DONOR"] } },
    }),
    prisma.student.findMany({
      where: { schoolId: tenant.schoolId, status: "ACTIVE", alumniProfile: null, ...(input.studentId ? { id: input.studentId } : {}) },
      select: {
        id: true,
        fullName: true,
        admissionNo: true,
        enrollments: {
          where: { active: true },
          select: { class: { select: { name: true } }, section: { select: { name: true } } },
          take: 1,
        },
      },
      orderBy: [{ fullName: "asc" }, { admissionNo: "asc" }],
      take: 200,
    }),
    prisma.alumniProfile.findMany({ where: { schoolId: tenant.schoolId }, distinct: ["graduationYear", "graduationClass"], select: { graduationYear: true, graduationClass: true }, orderBy: { graduationYear: "desc" } }),
  ]);

  const ordered = index.sort(compareAlumniRegister);
  const page = Math.min(input.page, Math.max(1, Math.ceil(ordered.length / input.pageSize)));
  const ids = ordered.slice((page - 1) * input.pageSize, page * input.pageSize).map(item => item.id);
  const profiles = await prisma.alumniProfile.findMany({ where: { schoolId: tenant.schoolId, id: { in: ids } }, select: alumniSelect });
  const byId = new Map(profiles.map(profile => [profile.id, profile]));
  const alumni = ids.flatMap(id => { const profile = byId.get(id); return profile ? [profile] : []; });

  return {
    alumni: alumni.map(formatAlumnus),
    candidates: candidates.map((candidate) => ({
      id: candidate.id,
      fullName: candidate.fullName,
      admissionNo: candidate.admissionNo,
      currentClass: candidate.enrollments[0]
        ? `${candidate.enrollments[0].class.name} - ${candidate.enrollments[0].section.name}`
        : null,
    })),
    metrics: { total, consented, engaged, displayed: ordered.length },
    pagination: { page, pageSize: input.pageSize, totalItems: ordered.length },
    years: [...new Set(batches.map(item => item.graduationYear))],
    graduationClasses: [...new Set(batches.flatMap(item => item.graduationClass ? [item.graduationClass] : []))].sort((a, b) => compareAlumniRegister({ id: "", graduationYear: 0, graduationClass: a, student: { admissionNo: "" } }, { id: "", graduationYear: 0, graduationClass: b, student: { admissionNo: "" } })),
  };
}

export async function createAlumni(
  tenant: Awaited<ReturnType<typeof requireAlumniAccess>>,
  input: z.infer<typeof createAlumniSchema>,
) {
  return prisma.$transaction(async (tx) => {
    const student = await tx.student.findFirst({
      where: { id: input.studentId, schoolId: tenant.schoolId },
      select: {
        id: true,
        fullName: true,
        admissionNo: true,
        status: true,
        alumniProfile: { select: { id: true } },
        enrollments: {
          where: { active: true },
          select: { class: { select: { name: true } }, section: { select: { name: true } } },
          take: 1,
        },
      },
    });
    if (!student) throw new ApiError(404, "Student not found.");
    if (student.alumniProfile) throw new ApiError(409, "This student already has an alumni profile.");
    if (student.status !== "ACTIVE") throw new ApiError(409, "Only active students can be graduated into alumni.");

    const currentClass = student.enrollments[0]
      ? `${student.enrollments[0].class.name} - ${student.enrollments[0].section.name}`
      : null;
    const profile = await tx.alumniProfile.create({
      data: {
        schoolId: tenant.schoolId,
        studentId: student.id,
        graduationYear: input.graduationYear,
        graduationClass: input.graduationClass ?? currentClass,
        contactConsent: input.contactConsent,
        updatedByUserId: tenant.userId,
      },
      select: alumniSelect,
    });

    await Promise.all([
      tx.student.update({
        where: { id: student.id },
        data: { status: "ALUMNI", statusChangedAt: new Date(), statusRemarks: `Graduated in ${input.graduationYear}` },
      }),
      tx.studentEnrollment.updateMany({
        where: { schoolId: tenant.schoolId, studentId: student.id, active: true },
        data: { active: false },
      }),
      writeAuditLog(tx, {
        actor: tenant,
        module: "STUDENTS",
        action: "CREATE",
        entityType: "AlumniProfile",
        entityId: profile.id,
        summary: `Graduated ${student.fullName || student.admissionNo} into the alumni directory.`,
        metadata: { studentId: student.id, graduationYear: input.graduationYear },
      }),
    ]);

    return formatAlumnus(profile);
  });
}

export async function updateAlumni(
  tenant: Awaited<ReturnType<typeof requireAlumniAccess>>,
  id: string,
  input: z.infer<typeof updateAlumniSchema>,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.alumniProfile.findFirst({
      where: { id, schoolId: tenant.schoolId },
      select: { id: true, contactConsent: true, engagementStatus: true, student: { select: { fullName: true, admissionNo: true } } },
    });
    if (!existing) throw new ApiError(404, "Alumni profile not found.");
    if (input.lastContactedAt && !canContactAlumnus({ contactConsent: input.contactConsent ?? existing.contactConsent, engagementStatus: input.engagementStatus ?? existing.engagementStatus })) {
      throw new ApiError(400, "Outreach requires contact consent and must respect Do not contact status.");
    }

    const profile = await tx.alumniProfile.update({
      where: { id },
      data: { ...input, updatedByUserId: tenant.userId },
      select: alumniSelect,
    });
    await writeAuditLog(tx, {
      actor: tenant,
      module: "STUDENTS",
      action: "UPDATE",
      entityType: "AlumniProfile",
      entityId: id,
      summary: `Updated alumni profile for ${existing.student.fullName || existing.student.admissionNo}.`,
      metadata: { fields: Object.keys(input) },
    });
    return formatAlumnus(profile);
  });
}
