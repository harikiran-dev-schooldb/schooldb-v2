import { ParentTeacherInbox } from "@/features/parent-teacher/ParentTeacherInbox";
import { requireMembership } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function ParentMessagesPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  const [threads, links, enrollments] = await Promise.all([
    prisma.parentTeacherThread.findMany({ where: { schoolId: actor.schoolId, parentUserId: actor.userId }, include: { student: { select: { fullName: true, admissionNo: true } }, parent: { select: { firstName: true, lastName: true } }, teacher: { select: { firstName: true, lastName: true } }, messages: { include: { sender: { select: { firstName: true, lastName: true } } }, orderBy: { createdAt: "asc" }, take: 100 } }, orderBy: { lastMessageAt: "desc" }, take: 100 }),
    prisma.parentStudentLink.findMany({ where: { schoolId: actor.schoolId, parentUserId: actor.userId, active: true }, include: { student: { select: { fullName: true } } } }),
    prisma.studentEnrollment.findMany({ where: { schoolId: actor.schoolId, active: true, student: { parentLinks: { some: { parentUserId: actor.userId, active: true } } } }, select: { studentId: true, academicYearId: true, classId: true, sectionId: true } }),
  ]);
  const assignments = await prisma.classTeacherAssignment.findMany({ where: { schoolId: actor.schoolId, active: true, OR: enrollments.map((item) => ({ academicYearId: item.academicYearId, classId: item.classId, sectionId: item.sectionId })) }, include: { teacher: { select: { clerkId: true, fullName: true } } } });
  const users = await prisma.user.findMany({ where: { clerkUserId: { in: assignments.flatMap((item) => item.teacher.clerkId ? [item.teacher.clerkId] : []) } }, select: { id: true, clerkUserId: true } });
  const userByClerk = new Map(users.map((user) => [user.clerkUserId, user.id]));
  const linkByStudent = new Map(links.map((link) => [link.studentId, link.student.fullName ?? "Student"]));
  const enrollmentByScope = new Map(enrollments.map((item) => [`${item.academicYearId}:${item.classId}:${item.sectionId}`, item.studentId]));
  const teacherOptions = assignments.flatMap((assignment) => {
    const teacherUserId = assignment.teacher.clerkId ? userByClerk.get(assignment.teacher.clerkId) : undefined;
    const studentId = enrollmentByScope.get(`${assignment.academicYearId}:${assignment.classId}:${assignment.sectionId}`);
    return teacherUserId && studentId ? [{ studentId, studentName: linkByStudent.get(studentId) ?? "Student", teacherUserId, teacherName: assignment.teacher.fullName }] : [];
  });
  return <ParentTeacherInbox schoolSlug={schoolSlug} currentUserId={actor.userId} role={actor.role} threads={threads} teacherOptions={teacherOptions} selfService />;
}
