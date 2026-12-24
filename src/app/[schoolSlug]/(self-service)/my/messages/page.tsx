import { ParentTeacherInbox } from "@/features/parent-teacher/ParentTeacherInbox";
import { getParentMessagesPageData } from "@/features/parent-teacher/service";
import { requireMembership } from "@/lib/auth";

export default async function ParentMessagesPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  const { threads, teacherOptions } = await getParentMessagesPageData({
    schoolId: actor.schoolId,
    parentUserId: actor.userId,
  });
  return <ParentTeacherInbox schoolSlug={schoolSlug} currentUserId={actor.userId} role={actor.role} threads={threads} teacherOptions={teacherOptions} selfService />;
}
