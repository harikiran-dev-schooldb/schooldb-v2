import { PageContainer, PageHeader } from "@/components/common/layout";
import { TransportCheckInPanel } from "@/features/transport/TransportCheckInPanel";
import { TransportManager, type TransportDashboardData } from "@/features/transport/TransportManager";
import { getTransportPageData } from "@/features/transport/service";
import { requireRole } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";

export default async function TransportPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const { dashboard, academicYearId } = await getTransportPageData(membership.schoolId);

  const data: TransportDashboardData = {
    vehicles: dashboard.vehicles,
    routes: dashboard.routes.map((route) => ({
      ...route,
      stops: route.stops.map((stop) => ({
        ...stop,
        monthlyFee: stop.monthlyFee?.toString() ?? null,
      })),
    })),
    assignments: dashboard.assignments.map((assignment) => ({
      ...assignment,
      startDate: assignment.startDate.toISOString(),
    })),
  };

  return (
    <PageContainer>
      <PageHeader title="Transport Management" description="Manage the school fleet, routes, boarding stops and student travel assignments." />
      <TransportManager
        key={`${data.vehicles.length}-${data.routes.length}-${data.assignments.length}`}
        data={data}
        academicYearId={academicYearId}
        canManage={hasModuleAccess(membership, "TRANSPORT", "MANAGE")}
      />
      <TransportCheckInPanel
        routes={data.routes}
        canManage={hasModuleAccess(membership, "TRANSPORT", "MANAGE")}
      />
    </PageContainer>
  );
}
