import { FileBadge2 } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { CertificateSettingsForm } from "@/features/students/components/certificates/CertificateSettingsForm";
import { DEFAULT_CERTIFICATE_SETTING } from "@/features/students/certificate-settings";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Props = { params: Promise<{ schoolSlug: string }> };

export default async function CertificateSettingsPage({ params }: Props) {
  const { schoolSlug } = await params;
  const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const setting = await prisma.schoolCertificateSetting.findUnique({
    where: { schoolId: tenant.schoolId },
    select: { headerSubtitle: true, bonafideContent: true, studyContent: true, transferContent: true, footerNote: true, signatoryLabel: true },
  });

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      <PageHeader eyebrow="School Setup · Official Documents" title="Certificate Settings" description="Customize the official wording and signatory applied automatically to newly generated student certificates." />
      <CertificateSettingsForm initialValue={setting ?? { ...DEFAULT_CERTIFICATE_SETTING }} />
    </div>
  );
}
