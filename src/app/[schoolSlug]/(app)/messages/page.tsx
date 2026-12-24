import { ParentTeacherInbox } from "@/features/parent-teacher/ParentTeacherInbox";
import { getStaffMessagesPageData } from "@/features/parent-teacher/service";
import { requireRole } from "@/lib/auth";

export default async function StaffMessagesPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"], schoolSlug);
  const threads = await getStaffMessagesPageData({
    schoolId: actor.schoolId,
    role: actor.role,
    userId: actor.userId,
  });
  return <ParentTeacherInbox schoolSlug={schoolSlug} currentUserId={actor.userId} role={actor.role} threads={threads} />;
}
