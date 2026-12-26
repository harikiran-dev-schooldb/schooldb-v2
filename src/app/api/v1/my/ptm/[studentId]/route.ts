import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { requireStudentAccess } from "@/lib/student-access";

type Context = { params: Promise<{ studentId: string }> };

const bookSchema = z.object({
  slotId: z.string().min(1),
  action: z.enum(["BOOK", "CANCEL"]).default("BOOK"),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId } = await context.params;
    const schoolSlug = new URL(req.url).searchParams.get("schoolSlug") ?? undefined;
    const { membership } = await requireStudentAccess(schoolSlug, studentId);

    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const slots = await prisma.ptmSlot.findMany({
      where: {
        schoolId: membership.schoolId,
        active: true,
        date: { gte: today },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 60,
      include: {
        teacher: { select: { id: true, fullName: true } },
        bookings: {
          where: { status: "BOOKED" },
          select: { id: true, studentId: true, notes: true },
        },
      },
    });

    return ApiResponse.success(
      slots.map((s) => ({
        id: s.id,
        teacherName: s.teacher.fullName,
        date: s.date.toISOString().slice(0, 10),
        startTime: s.startTime,
        endTime: s.endTime,
        location: s.location,
        meetingLink: s.meetingLink,
        capacity: s.capacity,
        bookedCount: s.bookings.length,
        bookedByMe: s.bookings.some((b) => b.studentId === studentId),
      })),
    );
  });
}

export async function POST(req: Request, context: Context) {
  return apiHandler(async () => {
    const { studentId } = await context.params;
    const schoolSlug = new URL(req.url).searchParams.get("schoolSlug") ?? undefined;
    const { membership } = await requireStudentAccess(schoolSlug, studentId);

    const body = await req.json().catch(() => ({}));
    const parsed = bookSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid PTM request.");
    }

    const slot = await prisma.ptmSlot.findFirst({
      where: { id: parsed.data.slotId, schoolId: membership.schoolId, active: true },
      include: { bookings: { where: { status: "BOOKED" }, select: { id: true, studentId: true } } },
    });
    if (!slot) throw new ApiError(404, "PTM slot not found.");

    if (parsed.data.action === "CANCEL") {
      await prisma.ptmBooking.updateMany({
        where: { slotId: slot.id, studentId, schoolId: membership.schoolId },
        data: { status: "CANCELLED" },
      });
      return ApiResponse.success({ slotId: slot.id }, "PTM booking cancelled.");
    }

    const alreadyBooked = slot.bookings.some((b) => b.studentId === studentId);
    if (!alreadyBooked && slot.bookings.length >= slot.capacity) {
      throw new ApiError(409, "This PTM slot is already full.");
    }

    const booking = await prisma.ptmBooking.upsert({
      where: { slotId_studentId: { slotId: slot.id, studentId } },
      create: {
        schoolId: membership.schoolId,
        slotId: slot.id,
        studentId,
        parentUserId: membership.userId,
        notes: parsed.data.notes || null,
        status: "BOOKED",
      },
      update: {
        status: "BOOKED",
        notes: parsed.data.notes || null,
      },
    });

    return ApiResponse.success(booking, "PTM slot booked.", 201);
  });
}
