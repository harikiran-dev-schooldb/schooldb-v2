import Link from "next/link";
import { BookOpen, GraduationCap } from "lucide-react";

import {
  SelfServiceEmptyState,
  SelfServicePage,
} from "@/components/self-service/SelfServicePage";
import { WorkspaceFilters } from "@/components/self-service/WorkspaceFilters";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { lmsService } from "@/features/lms/services/lms.service";
import { studentWorkspaceYear } from "@/lib/student-workspace-filters";

export default async function StudentCoursesPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string; studentId: string }>;
  searchParams: Promise<{ academicYearId?: string }>;
}) {
  const { schoolSlug, studentId } = await params;
  const query = await searchParams;
  const { membership, enrollment, years } = await studentWorkspaceYear(
    schoolSlug,
    studentId,
    query.academicYearId,
  );

  const courses = enrollment
    ? await lmsService.getStudentCourses({
        schoolId: membership.schoolId,
        studentId,
        academicYearId: enrollment.academicYearId,
        classId: enrollment.classId,
        sectionId: enrollment.sectionId,
      })
    : [];

  return (
    <SelfServicePage
      title="Courses"
      description="Published study courses, chapters, and video lessons for your class."
    >
      <WorkspaceFilters
        filters={[
          {
            name: "academicYearId",
            label: "Academic year",
            value: enrollment?.academicYearId ?? "",
            options: years,
          },
        ]}
      />

      {courses.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <Card
              key={course.id}
              className="flex flex-col justify-between transition-shadow hover:shadow-md"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                    <GraduationCap aria-hidden="true" className="size-5" />
                  </span>
                  <Badge variant="secondary">{course.subjectName}</Badge>
                </div>
                <CardTitle className="mt-2 text-lg">
                  <Link
                    href={`/${schoolSlug}/my/${studentId}/courses/${course.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {course.title}
                  </Link>
                </CardTitle>
                {course.teacherName && (
                  <p className="text-xs font-medium text-muted-foreground">
                    Teacher: {course.teacherName}
                  </p>
                )}
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {course.description || "Open this course to view chapters and lessons."}
                </p>

                <div className="space-y-2 border-t border-border/60 pt-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {course.completedCount} / {course.lessonCount} lessons completed
                    </span>
                    <span className="font-semibold text-foreground">
                      {course.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${course.progressPercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-muted-foreground">
                      {course.moduleCount} chapter{course.moduleCount === 1 ? "" : "s"}
                    </span>
                    <Link
                      href={`/${schoolSlug}/my/${studentId}/courses/${course.id}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      Open course →
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <SelfServiceEmptyState
              icon={BookOpen}
              title="No published courses yet"
              description="When teachers publish courses and study materials for your class, they will appear here."
              className="min-h-56"
            />
          </CardContent>
        </Card>
      )}
    </SelfServicePage>
  );
}
