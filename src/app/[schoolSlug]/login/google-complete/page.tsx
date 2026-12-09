import { notFound } from "next/navigation";
import { GoogleLoginComplete } from "@/features/auth/components/GoogleLoginComplete";
import { prisma } from "@/lib/prisma";
import { publicSchoolLogoUrl } from "@/lib/school-branding";

export default async function GoogleCompletePage({ params, searchParams }: { params: Promise<{ schoolSlug: string }>; searchParams: Promise<{ status?: string }> }) {
  const { schoolSlug } = await params;
  const { status } = await searchParams;
  const school = await prisma.school.findUnique({ where: { slug: schoolSlug }, select: { name: true, logo: true, updatedAt: true } });
  if (!school) notFound();
  return <GoogleLoginComplete schoolSlug={schoolSlug} schoolName={school.name} schoolLogo={publicSchoolLogoUrl(schoolSlug, school.logo, school.updatedAt)} status={status ?? "denied"} />;
}
