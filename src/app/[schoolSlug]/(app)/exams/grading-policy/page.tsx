import { PageContainer, PageHeader } from "@/components/common/layout";
import { GradingPolicyPage } from "@/features/exams/components/GradingPolicyPage";
import { getGradingPolicyPageData } from "@/features/exams/grading-policy.service";
import { requireRole } from "@/lib/auth";

export default async function Page({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const { policy, initialExams } = await getGradingPolicyPageData(membership.schoolId);

  return <PageContainer><PageHeader title="Grading & annual results" description="Configure grade bands, pass rules, grace allowance and examination weightage." /><GradingPolicyPage initialPolicy={policy} initialExams={initialExams} /></PageContainer>;
}
