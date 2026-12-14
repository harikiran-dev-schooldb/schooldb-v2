import { StudentYearlyPerformanceReport } from "@/features/exams/components/StudentYearlyPerformanceReport";
import { getStudentYearlyPerformance } from "@/features/exams/services/student-yearly-performance.service";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { SelfServicePage } from "@/components/self-service/SelfServicePage";

export default async function StudentReportCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ academicYearId?: string | string[] }>;
}) {
  const [{ schoolSlug, studentId }, filters] = await Promise.all([params, searchParams]);
  const { membership, enrollment, years } = await studentWorkspaceYear(schoolSlug, studentId, filters.academicYearId);
  const data = await getStudentYearlyPerformance(
    membership.schoolId,
    studentId,
    enrollment?.academicYearId,
  );

  if (!data) return null;

  return <SelfServicePage title="Report card" description="Annual performance for the selected academic year."><WorkspaceFilters filters={[{ name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years }]} /><StudentYearlyPerformanceReport showYearPicker={false} data={data} logoUrl={publicSchoolLogoUrl(schoolSlug, data.student.school.logo, data.student.school.updatedAt)} backHref={`/${schoolSlug}/my/${studentId}`} /></SelfServicePage>;
}
