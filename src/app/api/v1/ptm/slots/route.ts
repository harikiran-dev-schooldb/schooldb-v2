import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireCurrentTeacher, requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

const createSlotSchema = z.object({
  teacherId: z.string().min(1).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  startTime: z.string().trim().min(4).max(8),
  endTime: z.string().trim().min(4).max(8),
  location: z.string().trim().max(120).optional(),
  meetingLink: z.string().trim().url().optional().or(z.literal("")),
  capacity: z.coerce.number().int().min(1).max(10).default(1),
});

export async function GET() {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const teacher =
      tenant.role === "TEACHER"
        ? await requireCurrentTeacher(tenant.schoolId)
        : null;

    const [slots, teachers] = await Promise.all([
      prisma.ptmSlot.findMany({
        where: {
          schoolId: tenant.schoolId,
          active: true,
          ...(teacher ? { teacherId: teacher.id } : {}),
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        take: 100,
        include: {
          teacher: { select: { id: true, fullName: true } },
          bookings: {
            where: { status: "BOOKED" },
            include: {
              student: { select: { id: true, fullName: true, admissionNo: true } },
            },
          },
        },
      }),
      tenant.role === "TEACHER"
        ? Promise.resolve([])
        : prisma.teacher.findMany({
            where: { schoolId: tenant.schoolId, active: true },
            orderBy: { fullName: "asc" },
            select: { id: true, fullName: true },
          }),
    ]);

    return ApiResponse.success({ slots, teachers });
  });
}

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const body = await req.json().catch(() => ({}));
    const parsed = createSlotSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid PTM slot.");
    }

    let teacherId = parsed.data.teacherId;
    if (tenant.role === "TEACHER") {
      const teacher = await requireCurrentTeacher(tenant.schoolId);
      teacherId = teacher.id;
    } else if (!teacherId) {
      throw new ApiError(400, "Select a teacher for this PTM slot.");
    }

    const slot = await prisma.ptmSlot.create({
      data: {
        schoolId: tenant.schoolId,
        teacherId,
        date: new Date(`${parsed.data.date}T00:00:00.000Z`),
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        location: parsed.data.location || null,
        meetingLink: parsed.data.meetingLink || null,
        capacity: parsed.data.capacity,
      },
      include: {
        teacher: { select: { id: true, fullName: true } },
        bookings: true,
      },
    });

    await recordAuditLog({
      actor: tenant,
      module: "ACADEMICS",
      action: "CREATE",
      entityType: "PTM_SLOT",
      entityId: slot.id,
      summary: `Published PTM slot for ${slot.teacher.fullName} on ${parsed.data.date} (${slot.startTime}–${slot.endTime}).`,
    });

    return ApiResponse.success(slot, "PTM slot published.", 201);
  });
}

export async function DELETE(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) throw new ApiError(400, "Slot id is required.");

    const teacher =
      tenant.role === "TEACHER"
        ? await requireCurrentTeacher(tenant.schoolId)
        : null;

    const updated = await prisma.ptmSlot.updateMany({
      where: {
        id,
        schoolId: tenant.schoolId,
        ...(teacher ? { teacherId: teacher.id } : {}),
      },
      data: { active: false },
    });
    if (updated.count === 0) throw new ApiError(404, "PTM slot not found.");

    return ApiResponse.success({ id }, "PTM slot removed.");
  });
}
