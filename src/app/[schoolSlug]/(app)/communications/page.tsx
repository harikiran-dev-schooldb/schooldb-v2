import { PageContainer, PageHeader } from "@/components/common/layout";
import { CommunicationCentre } from "@/features/communication/CommunicationCentre";
import { requireRole } from "@/lib/auth";

export default async function CommunicationsPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Communication & Automation"
        title="Communication Centre"
        description="Unified multi-channel messaging, templates, Google Workspace senders, support email sync, executive briefings and delivery analytics — governed by school privacy policies."
      />
      <CommunicationCentre schoolSlug={schoolSlug} />
    </PageContainer>
  );
}
