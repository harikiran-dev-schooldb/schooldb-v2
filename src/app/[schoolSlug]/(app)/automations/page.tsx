import { AutomationCenter } from "@/features/automation/AutomationCenter";
import { requireAutomationAccess } from "@/features/automation/access";
import { getAutomationCenterPageData } from "@/features/automation/dashboard.service";
import { isRouteAllowed } from "@/lib/route-access";

export default async function AutomationsPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireAutomationAccess(false, schoolSlug);
  const { initialRules, initialRuns, initialPendingApproval, initialPendingByRule } =
    await getAutomationCenterPageData(actor.schoolId);
  return (
    <AutomationCenter
      schoolSlug={schoolSlug}
      canOpenCommunications={isRouteAllowed(actor.school, "communications")}
      initialRules={initialRules}
      initialRuns={initialRuns}
      initialPendingApproval={initialPendingApproval}
      initialPaused={actor.school.automationPaused}
      initialPendingByRule={initialPendingByRule}
    />
  );
}
