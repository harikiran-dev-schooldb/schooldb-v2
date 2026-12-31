import { z } from "zod";

import { getParentMessagesPageData } from "@/features/parent-teacher/service";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { listAccessibleStudents } from "@/lib/student-access";
import { validateBody } from "@/lib/validation";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE"),
    studentId: z.string().min(1),
    teacherUserId: z.string().min(1),
    subject: z.string().trim().min(3).max(180),
    body: z.string().trim().min(1).max(4000),
  }),
  z.object({
    action: z.literal("REPLY"),
    threadId: z.string().min(1),
    body: z.string().trim().min(1).max(4000),
  }),
  z.object({
    action: z.literal("MARK_READ"),
    threadId: z.string().min(1),
  }),
]);

function fullName(user: { firstName: string | null; lastName: string | null }, fallback: string) {
  return [user.firstName, user.lastName].filter(Boolean).join(" ") || fallback;
}

export async function GET(request: Request) {
  return apiHandler(async () => {
    const { membership } = await listAccessibleStudents();
    if (membership.role !== "PARENT") {
      return ApiResponse.success({
        canMessageTeachers: false,
        unreadCount: 0,
        threads: [],
        teacherOptions: [],
      });
    }

    const studentFilter = new URL(request.url).searchParams.get("studentId")?.trim() || null;
    const data = await getParentMessagesPageData({
      schoolId: membership.schoolId,
      parentUserId: membership.userId,
    });

    const filteredThreads = studentFilter
      ? data.threads.filter((thread) => thread.studentId === studentFilter)
      : data.threads;
    const filteredTeachers = studentFilter
      ? data.teacherOptions.filter((option) => option.studentId === studentFilter)
      : data.teacherOptions;

    const threads = filteredThreads.map((thread) => {
      const unread =
        !thread.parentLastReadAt || thread.lastMessageAt > thread.parentLastReadAt;
      return {
        id: thread.id,
        studentId: thread.studentId,
        studentName: thread.student.fullName || "Student",
        teacherUserId: thread.teacherUserId,
        teacherName: fullName(thread.teacher, "Class teacher"),
        subject: thread.subject,
        status: thread.status,
        unread,
        lastMessageAt: thread.lastMessageAt.toISOString(),
        messages: thread.messages.map((message) => ({
          id: message.id,
          senderName: fullName(message.sender, "User"),
          isMine: message.senderUserId === membership.userId,
          body: message.body,
          createdAt: message.createdAt.toISOString(),
        })),
      };
    });

    return ApiResponse.success({
      canMessageTeachers: true,
      unreadCount: threads.filter((thread) => thread.unread).length,
      threads,
      teacherOptions: filteredTeachers,
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const { membership } = await listAccessibleStudents();
    if (membership.role !== "PARENT") {
      throw new ApiError(403, "Only a linked parent can message teachers.");
    }

    const input = await validateBody(request, actionSchema);

    if (input.action === "CREATE") {
      const link = await prisma.parentStudentLink.findFirst({
        where: {
          schoolId: membership.schoolId,
          parentUserId: membership.userId,
          studentId: input.studentId,
          active: true,
        },
        select: { studentId: true },
      });
      if (!link) throw new ApiError(403, "This student is not linked to your account.");

      const teacherUser = await prisma.user.findFirst({
        where: {
          id: input.teacherUserId,
          memberships: { some: { schoolId: membership.schoolId, isActive: true, role: "TEACHER" } },
        },
        select: { id: true, clerkUserId: true },
      });
      if (!teacherUser) throw new ApiError(400, "Choose an active teacher.");

      const enrollment = await prisma.studentEnrollment.findFirst({
        where: { schoolId: membership.schoolId, studentId: input.studentId, active: true },
        select: { academicYearId: true, classId: true, sectionId: true },
      });
      const assigned =
        enrollment &&
        (await prisma.classTeacherAssignment.findFirst({
          where: {
            schoolId: membership.schoolId,
            active: true,
            ...enrollment,
            teacher: { clerkId: teacherUser.clerkUserId },
          },
          select: { id: true },
        }));
      if (!assigned) throw new ApiError(403, "Choose the student's active class teacher.");

      const now = new Date();
      const created = await prisma.parentTeacherThread.create({
        data: {
          schoolId: membership.schoolId,
          studentId: input.studentId,
          parentUserId: membership.userId,
          teacherUserId: teacherUser.id,
          subject: input.subject,
          parentLastReadAt: now,
          lastMessageAt: now,
          messages: {
            create: {
              schoolId: membership.schoolId,
              senderUserId: membership.userId,
              body: input.body,
            },
          },
        },
        select: { id: true },
      });
      return ApiResponse.success({ id: created.id }, "Message sent.", 201);
    }

    const thread = await prisma.parentTeacherThread.findFirst({
      where: {
        id: input.threadId,
        schoolId: membership.schoolId,
        parentUserId: membership.userId,
      },
      select: { id: true, status: true },
    });
    if (!thread) throw new ApiError(404, "Conversation not found.");

    if (input.action === "MARK_READ") {
      await prisma.parentTeacherThread.update({
        where: { id: thread.id },
        data: { parentLastReadAt: new Date() },
      });
      return ApiResponse.success({ id: thread.id, unread: false });
    }

    if (thread.status !== "OPEN") {
      throw new ApiError(403, "This conversation is closed.");
    }
    const now = new Date();
    await prisma.$transaction([
      prisma.parentTeacherMessage.create({
        data: {
          schoolId: membership.schoolId,
          threadId: thread.id,
          senderUserId: membership.userId,
          body: input.body,
        },
      }),
      prisma.parentTeacherThread.update({
        where: { id: thread.id },
        data: { lastMessageAt: now, parentLastReadAt: now },
      }),
    ]);
    return ApiResponse.success({ id: thread.id, replied: true });
  });
}
