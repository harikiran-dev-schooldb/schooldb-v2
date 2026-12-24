import {
  findActiveParentStudentEnrollments,
  findActiveParentStudentLinks,
  findClassTeacherAssignmentsByScopes,
  findParentTeacherThreadsForParent,
  findUsersByClerkIds,
} from "./repository";

export async function getParentMessagesPageData(params: {
  schoolId: string;
  parentUserId: string;
}) {
  const [threads, links, enrollments] = await Promise.all([
    findParentTeacherThreadsForParent(params),
    findActiveParentStudentLinks(params),
    findActiveParentStudentEnrollments(params),
  ]);

  const assignments = await findClassTeacherAssignmentsByScopes({
    schoolId: params.schoolId,
    scopes: enrollments.map((item) => ({
      academicYearId: item.academicYearId,
      classId: item.classId,
      sectionId: item.sectionId,
    })),
  });

  const clerkIds = assignments.flatMap((item) =>
    item.teacher.clerkId ? [item.teacher.clerkId] : [],
  );
  const users = await findUsersByClerkIds(clerkIds);

  const userByClerk = new Map(users.map((user) => [user.clerkUserId, user.id]));
  const linkByStudent = new Map(
    links.map((link) => [link.studentId, link.student.fullName ?? "Student"]),
  );
  const enrollmentByScope = new Map(
    enrollments.map((item) => [
      `${item.academicYearId}:${item.classId}:${item.sectionId}`,
      item.studentId,
    ]),
  );

  const teacherOptions = assignments.flatMap((assignment) => {
    const teacherUserId = assignment.teacher.clerkId
      ? userByClerk.get(assignment.teacher.clerkId)
      : undefined;
    const studentId = enrollmentByScope.get(
      `${assignment.academicYearId}:${assignment.classId}:${assignment.sectionId}`,
    );
    return teacherUserId && studentId
      ? [
          {
            studentId,
            studentName: linkByStudent.get(studentId) ?? "Student",
            teacherUserId,
            teacherName: assignment.teacher.fullName,
          },
        ]
      : [];
  });

  return { threads, teacherOptions };
}

export async function getStaffMessagesPageData(params: {
  schoolId: string;
  role: string;
  userId: string;
}) {
  const { findParentTeacherThreadsForStaff } = await import("./repository");
  return findParentTeacherThreadsForStaff({
    schoolId: params.schoolId,
    teacherUserId: params.role === "TEACHER" ? params.userId : undefined,
  });
}
