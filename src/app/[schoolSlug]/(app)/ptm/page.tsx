import { PageContainer, PageHeader } from "@/components/common/layout";
import { PtmManager } from "@/features/ptm/PtmManager";
import { requireRole } from "@/lib/auth";

export default async function PtmPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const membership = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"],
    schoolSlug,
  );

  return (
    <PageContainer>
      <PageHeader
        title="Parent-Teacher Meetings (PTM)"
        description="Publish appointment slots for parents and track upcoming PTM bookings."
      />
      <PtmManager isTeacher={membership.role === "TEACHER"} schoolSlug={schoolSlug} />
    </PageContainer>
  );
}
