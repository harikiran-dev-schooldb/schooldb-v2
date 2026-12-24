import { FileBadge2 } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { CertificateSettingsForm } from "@/features/students/components/certificates/CertificateSettingsForm";
import { DEFAULT_CERTIFICATE_SETTING } from "@/features/students/certificate-settings";
import { requireRole } from "@/lib/auth";
import { getCertificateSettingsPageData } from "@/features/students/service";

type Props = { params: Promise<{ schoolSlug: string }> };

export default async function CertificateSettingsPage({ params }: Props) {
  const { schoolSlug } = await params;
  const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const setting = await getCertificateSettingsPageData(tenant.schoolId);

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      <PageHeader eyebrow="School Setup · Official Documents" title="Certificate Settings" description="Customize the official wording and signatory applied automatically to newly generated student certificates." />
      <CertificateSettingsForm initialValue={setting ?? { ...DEFAULT_CERTIFICATE_SETTING }} />
    </div>
  );
}
