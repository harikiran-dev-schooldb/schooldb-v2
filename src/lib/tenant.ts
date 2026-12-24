import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const getSchoolBySlug = cache(async (slug: string) => {
  return prisma.school.findUnique({
    where: {
      slug,
    },
  });
});

export const getMembership = cache(async (userId: string, schoolId: string) => {
  return prisma.membership.findFirst({
    where: {
      userId,
      schoolId,
      isActive: true,
    },
    include: {
      school: true,
      user: true,
    },
  });
});