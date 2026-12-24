import { PageContainer, PageHeader } from "@/components/common/layout";
import { LibraryManager, type LibraryData } from "@/features/library/LibraryManager";
import { getLibraryPageData } from "@/features/library/service";
import { requireRole } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";

export default async function LibraryPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params; const membership = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const { dashboard, academicYearId, teachers } = await getLibraryPageData(membership.schoolId);
  const data: LibraryData = { ...dashboard, loans: dashboard.loans.map((loan) => ({ ...loan, issuedAt: loan.issuedAt.toISOString(), dueAt: loan.dueAt.toISOString(), returnedAt: loan.returnedAt?.toISOString() ?? null, fineAmount: loan.fineAmount.toString() })) };
  return <PageContainer><PageHeader title="Library Management" description="Manage the catalog, physical copies, borrowing, returns, renewals and overdue books." /><LibraryManager key={`${data.books.length}-${data.loans.length}`} data={data} academicYearId={academicYearId} teachers={teachers} canManage={hasModuleAccess(membership, "LIBRARY", "MANAGE")} /></PageContainer>;
}
