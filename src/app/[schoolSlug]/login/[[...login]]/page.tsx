import { notFound } from "next/navigation";

import { TenantOtpSignIn } from "@/features/auth/components/TenantOtpSignIn";
import { prisma } from "@/lib/prisma";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { effectivePrivacyPolicy } from "@/features/privacy/privacy-policy";
import { schoolDbEmailOtpEnabled } from "@/features/privacy/auth-privacy-core";

type Props = {
  params: Promise<{
    schoolSlug: string;
  }>;
};

export default async function TenantLoginPage({ params }: Props) {
  const { schoolSlug } = await params;
  const school = await prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: { name: true, logo: true, updatedAt: true, privacyPolicy: true },
  });
  if (!school) notFound();
  const policy = effectivePrivacyPolicy(school.privacyPolicy);

  return (
    <TenantOtpSignIn
      googleEnabled={policy.googleSignInAvailable}
      passkeyEnabled={policy.passkeyAvailable}
      emailOtpEnabled={policy.emailOtpAvailable}
      schooldbEmailOtp={schoolDbEmailOtpEnabled(process.env)}
      mobileOtpEnabled={policy.mobileOtpAvailable}
      schoolSlug={schoolSlug}
      schoolName={school.name}
      schoolLogo={publicSchoolLogoUrl(schoolSlug, school.logo, school.updatedAt)}
    />
  );
}
