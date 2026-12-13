import { notFound } from "next/navigation";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";

import { StudentJourneyPanel } from "@/features/reports/StudentJourneyPanel";
import { StudentYearlyPerformanceReport } from "@/features/exams/components/StudentYearlyPerformanceReport";
import { getStudentYearlyPerformance } from "@/features/exams/services/student-yearly-performance.service";
import {
  requirePermission,
  requireTeacherFeatureAccess,
  requireTeacherStudent,
  requireTenant,
} from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { publicSchoolLogoUrl } from "@/lib/school-branding";

type Props = {
  params: Promise<{ schoolSlug: string; id: string }>;
  searchParams: Promise<{ academicYearId?: string }>;
};

export default async function StudentAcademicPerformancePage({ params, searchParams }: Props) {
  const [{ schoolSlug, id }, filters] = await Promise.all([params, searchParams]);
  const tenant = await requireTenant(schoolSlug);

  if (tenant.role === "TEACHER") {
    await requireTeacherFeatureAccess("RESULTS", schoolSlug);
    await requireTeacherStudent(id, filters.academicYearId, schoolSlug);
  } else {
    await requirePermission(PERMISSIONS.STUDENT_PRIVATE_READ, schoolSlug);
  }

  const data = await getStudentYearlyPerformance(
    tenant.schoolId,
    id,
    filters.academicYearId,
  );
  if (!data) notFound();

  const canCompare=["SUPER_ADMIN","SCHOOL_ADMIN"].includes(tenant.role)&&hasModuleAccess(tenant,"LEARNING","VIEW")&&isRouteAllowed(tenant.school,"exams")&&isMemberRouteAllowed(tenant,"exams");
  return (
    <>
    {canCompare&&data.enrollment&&<StudentJourneyPanel schoolId={tenant.schoolId} schoolSlug={schoolSlug} studentId={id} academicYearId={data.enrollment.academicYearId}/>}
    <StudentYearlyPerformanceReport
      data={data}
      showAcademicIntelligence={["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(tenant.role) &&
        hasModuleAccess(tenant, "LEARNING", "VIEW") &&
        isRouteAllowed(tenant.school, "exams") && isMemberRouteAllowed(tenant, "exams")}
      logoUrl={publicSchoolLogoUrl(
        schoolSlug,
        data.student.school.logo,
        data.student.school.updatedAt,
      )}
      backHref={`/${schoolSlug}/students/${id}?tab=results`}
    />
    </>
  );
}
