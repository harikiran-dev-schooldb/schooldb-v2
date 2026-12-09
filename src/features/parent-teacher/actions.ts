"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { deliverAnnouncementPushDurably } from "@/features/notifications/push-queue";

const newThreadSchema = z.object({ studentTeacher: z.string().regex(/^[^:]+:[^:]+$/), subject: z.string().trim().min(3).max(180), body: z.string().trim().min(1).max(4000) });
const replySchema = z.object({ threadId: z.string().min(1), body: z.string().trim().min(1).max(4000) });

async function canAccessThread(schoolId: string, userId: string, role: string, threadId: string) {
  if (!["PARENT", "TEACHER", "SUPER_ADMIN", "SCHOOL_ADMIN"].includes(role)) return null;
  return prisma.parentTeacherThread.findFirst({ where: { id: threadId, schoolId, ...(role === "PARENT" ? { parentUserId: userId } : role === "TEACHER" ? { teacherUserId: userId } : {}) }, include: { student: { select: { fullName: true } } } });
}

export async function createParentTeacherThread(schoolSlug: string, form: FormData) {
  const actor = await requireMembership(schoolSlug);
  if (actor.role !== "PARENT") throw new ApiError(403, "Only a linked parent can start a teacher conversation.");
  const input = newThreadSchema.parse(Object.fromEntries(form));
  const [studentId, teacherUserId] = input.studentTeacher.split(":");
  const link = await prisma.parentStudentLink.findFirst({ where: { schoolId: actor.schoolId, parentUserId: actor.userId, studentId, active: true }, include: { student: { select: { fullName: true } } } });
  if (!link) throw new ApiError(403, "This student is not linked to your account.");
  const teacherUser = await prisma.user.findFirst({ where: { id: teacherUserId, memberships: { some: { schoolId: actor.schoolId, isActive: true, role: "TEACHER" } } }, select: { id: true, clerkUserId: true } });
  if (!teacherUser) throw new ApiError(400, "Choose an active teacher.");
  const enrollment = await prisma.studentEnrollment.findFirst({ where: { schoolId: actor.schoolId, studentId, active: true }, select: { academicYearId: true, classId: true, sectionId: true } });
  const assigned = enrollment && await prisma.classTeacherAssignment.findFirst({ where: { schoolId: actor.schoolId, active: true, ...enrollment, teacher: { clerkId: teacherUser.clerkUserId } }, select: { id: true } });
  if (!assigned) throw new ApiError(403, "Choose the student's active class teacher.");
  await prisma.parentTeacherThread.create({ data: { schoolId: actor.schoolId, studentId, parentUserId: actor.userId, teacherUserId: teacherUser.id, subject: input.subject, parentLastReadAt: new Date(), messages: { create: { schoolId: actor.schoolId, senderUserId: actor.userId, body: input.body } } } });
  revalidatePath(`/${schoolSlug}/my/messages`);
}

export async function replyParentTeacherThread(schoolSlug: string, form: FormData) {
  const actor = await requireMembership(schoolSlug);
  const input = replySchema.parse(Object.fromEntries(form));
  const thread = await canAccessThread(actor.schoolId, actor.userId, actor.role, input.threadId);
  if (!thread || thread.status !== "OPEN") throw new ApiError(403, "This conversation is unavailable.");
  const now = new Date();
  await prisma.$transaction([
    prisma.parentTeacherMessage.create({ data: { schoolId: actor.schoolId, threadId: thread.id, senderUserId: actor.userId, body: input.body } }),
    prisma.parentTeacherThread.update({ where: { id: thread.id }, data: { lastMessageAt: now, ...(actor.role === "PARENT" ? { parentLastReadAt: now } : { teacherLastReadAt: now }) } }),
  ]);
  if (actor.role === "TEACHER") {
    const announcement = await prisma.announcement.create({ data: { schoolId: actor.schoolId, title: `New teacher message: ${thread.subject}`, body: input.body, category: "GENERAL", priority: "IMPORTANT", targetType: "STUDENT", targetId: thread.studentId, targetLabel: thread.student.fullName ?? "Linked family", sourceType: "PARENT_TEACHER_THREAD", sourceId: thread.id, dedupeKey: `parent-teacher:${thread.id}:${now.getTime()}`, createdBy: actor.userId, publishedAt: now } });
    await deliverAnnouncementPushDurably(announcement);
  }
  revalidatePath(`/${schoolSlug}/messages`);
  revalidatePath(`/${schoolSlug}/my/messages`);
}

export async function setParentTeacherThreadClosed(schoolSlug: string, threadId: string, closed: boolean) {
  const actor = await requireMembership(schoolSlug);
  const thread = await canAccessThread(actor.schoolId, actor.userId, actor.role, threadId);
  if (!thread) throw new ApiError(404, "Conversation not found.");
  await prisma.parentTeacherThread.update({ where: { id: thread.id }, data: { status: closed ? "CLOSED" : "OPEN" } });
  revalidatePath(`/${schoolSlug}/messages`);
  revalidatePath(`/${schoolSlug}/my/messages`);
}

export async function markParentTeacherThreadRead(schoolSlug: string, threadId: string) {
  const actor = await requireMembership(schoolSlug);
  const thread = await canAccessThread(actor.schoolId, actor.userId, actor.role, threadId);
  if (!thread) throw new ApiError(404, "Conversation not found.");
  await prisma.parentTeacherThread.update({ where: { id: thread.id }, data: actor.role === "PARENT" ? { parentLastReadAt: new Date() } : { teacherLastReadAt: new Date() } });
  revalidatePath(`/${schoolSlug}/messages`);
  revalidatePath(`/${schoolSlug}/my/messages`);
}
