import { PageContainer, PageHeader } from "@/components/common/layout";
import { PlanningEditor } from "@/features/admissions/AdmissionPlanningEditor";
import { getAdmissionSeatCounts } from "@/features/admissions/admission.service";
import { admissionWorkspaceOptions } from "@/features/admissions/workspace.service";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";

export default async function Page({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role)) {
    throw new ApiError(403, "Administrator required.");
  }

  const [options, counts] = await Promise.all([
    admissionWorkspaceOptions(actor.schoolId),
    getAdmissionSeatCounts(actor.schoolId),
  ]);

  return (
    <PageContainer>
      <PageHeader
        title="Seat Capacity"
        description="Configure class admission targets and track conversion."
      />
      <PlanningEditor
        key={options.years.map((y) => y.id).join(":")}
        {...options}
        mode="seats"
        admin
        counts={counts}
      />
    </PageContainer>
  );
}
