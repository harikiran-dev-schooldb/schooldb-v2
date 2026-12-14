import { StudentYearlyPerformanceReport } from "@/features/exams/components/StudentYearlyPerformanceReport";
import { getStudentYearlyPerformance } from "@/features/exams/services/student-yearly-performance.service";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { ScrollText } from "lucide-react";
import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Card } from "@/components/ui/card";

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

  return (
    <SelfServicePage title="Report card" description="Annual performance for the selected academic year.">
      {years.length > 0 && (
        <WorkspaceFilters filters={[{ name: "academicYearId", label: "Academic year", value: enrollment?.academicYearId ?? "", options: years }]} />
      )}
      {data ? (
        <StudentYearlyPerformanceReport
          showYearPicker={false}
          data={data}
          logoUrl={publicSchoolLogoUrl(schoolSlug, data.student.school.logo, data.student.school.updatedAt)}
          backHref={`/${schoolSlug}/my/${studentId}`}
        />
      ) : (
        <Card>
          <SelfServiceEmptyState icon={ScrollText} title="No report card available" description="Choose another academic year or check back when your school publishes the yearly report." />
        </Card>
      )}
    </SelfServicePage>
  );
}
