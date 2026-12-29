import { prisma } from "@/lib/prisma";
import { publicSchoolLogoUrl } from "@/lib/school-branding";

import { LogoutClient } from "./LogoutClient";

export default async function LogoutPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const school = await prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: { name: true, logo: true, updatedAt: true },
  });

  return (
    <LogoutClient
      schoolSlug={schoolSlug}
      schoolName={school?.name ?? "SchoolDB"}
      schoolLogo={
        school
          ? publicSchoolLogoUrl(schoolSlug, school.logo, school.updatedAt)
          : null
      }
    />
  );
}
