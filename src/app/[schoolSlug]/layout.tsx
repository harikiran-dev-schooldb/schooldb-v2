import type { ReactNode } from "react";
import { SchoolBrandTheme } from "@/components/theme/SchoolBrandTheme";
import { prisma } from "@/lib/prisma";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { readSchoolBrandColors } from "@/lib/school-brand-palette";

export default async function SchoolBrandLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const school = await prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: { logo: true, updatedAt: true, administrationProfile: { select: { profile: true } } },
  });
  return <>
    <SchoolBrandTheme
      schoolSlug={schoolSlug}
      logoUrl={school ? publicSchoolLogoUrl(schoolSlug, school.logo, school.updatedAt) : null}
      {...readSchoolBrandColors(school?.administrationProfile?.profile)}
    />
    {children}
  </>;
}
