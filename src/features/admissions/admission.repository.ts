import { prisma } from "@/lib/prisma";

export async function findPublicEnquirySchool(schoolSlug: string) {
  return prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: {
      name: true,
      academicYears: {
        where: {
          admissionsEnabled: true,
          admissionPublicEnquiriesEnabled: true,
        },
        orderBy: { startDate: "desc" },
        select: { id: true, name: true },
      },
      classes: {
        where: { active: true },
        orderBy: { displayOrder: "asc" },
        select: { id: true, name: true },
      },
    },
  });
}

export async function findPublicTrackSchool(schoolSlug: string) {
  return prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: { name: true },
  });
}

export async function groupAdmissionApplicationsByStatus(schoolId: string) {
  return prisma.admissionApplication.groupBy({
    by: ["academicYearId", "applyingClassId", "status"],
    where: { schoolId },
    _count: { _all: true },
  });
}
