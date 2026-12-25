import { notFound } from "next/navigation";

import { SelfServicePage } from "@/components/self-service/SelfServicePage";
import { StudentCourseReader } from "@/features/lms";
import { lmsService } from "@/features/lms/services/lms.service";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";

export default async function StudentCourseDetailPage({
  params,
}: {
  params: Promise<{ schoolSlug: string; studentId: string; courseId: string }>;
}) {
  const { schoolSlug, studentId, courseId } = await params;
  const { membership, enrollment } = await studentWorkspaceYear(
    schoolSlug,
    studentId,
  );

  if (!enrollment) notFound();

  const course = await lmsService.getStudentCourseDetail({
    schoolId: membership.schoolId,
    studentId,
    courseId,
    classId: enrollment.classId,
    sectionId: enrollment.sectionId,
  });

  if (!course) notFound();

  return (
    <SelfServicePage
      title={course.title}
      description="Read lessons, watch videos, and track your completion progress."
    >
      <StudentCourseReader
        schoolSlug={schoolSlug}
        studentId={studentId}
        course={course}
      />
    </SelfServicePage>
  );
}
