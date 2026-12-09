import { ParentTeacherInbox } from "@/features/parent-teacher/ParentTeacherInbox";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function StaffMessagesPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"], schoolSlug);
  const threads = await prisma.parentTeacherThread.findMany({
    where: { schoolId: actor.schoolId, ...(actor.role === "TEACHER" ? { teacherUserId: actor.userId } : {}) },
    include: { student: { select: { fullName: true, admissionNo: true } }, parent: { select: { firstName: true, lastName: true } }, teacher: { select: { firstName: true, lastName: true } }, messages: { include: { sender: { select: { firstName: true, lastName: true } } }, orderBy: { createdAt: "asc" }, take: 100 } },
    orderBy: { lastMessageAt: "desc" }, take: 100,
  });
  return <ParentTeacherInbox schoolSlug={schoolSlug} currentUserId={actor.userId} role={actor.role} threads={threads} />;
}
