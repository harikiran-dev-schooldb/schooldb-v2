import { notFound } from "next/navigation";

import { TenantOtpSignIn } from "@/features/auth/components/TenantOtpSignIn";
import { getSchoolForTenantLogin } from "@/features/auth/service";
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
  const school = await getSchoolForTenantLogin(schoolSlug);
  if (!school) notFound();
  const policy = effectivePrivacyPolicy(school.privacyPolicy);

  return (
    <TenantOtpSignIn
      googleEnabled={policy.googleSignInAvailable}
      emailOtpEnabled={policy.emailOtpAvailable}
      schooldbEmailOtp={schoolDbEmailOtpEnabled(process.env)}
      mobileOtpEnabled={policy.mobileOtpAvailable}
      schoolSlug={schoolSlug}
      schoolName={school.name}
      schoolLogo={publicSchoolLogoUrl(schoolSlug, school.logo, school.updatedAt)}
    />
  );
}
