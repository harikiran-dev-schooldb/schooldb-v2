import { prisma } from "@/lib/prisma";

export async function findSchoolForTenantLogin(schoolSlug: string) {
  return prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: { name: true, logo: true, updatedAt: true, privacyPolicy: true },
  });
}

export async function findSchoolForGoogleComplete(schoolSlug: string) {
  return prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: { name: true, logo: true, updatedAt: true },
  });
}
