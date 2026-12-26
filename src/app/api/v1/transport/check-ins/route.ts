import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole, requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

const createCheckInSchema = z.object({
  routeId: z.string().min(1, "Select a transport route."),
  stopName: z.string().trim().min(1, "Stop name is required.").max(160),
  status: z.enum(["DEPARTED", "ARRIVING", "ARRIVED"]).default("ARRIVING"),
  note: z.string().trim().max(300).optional(),
});

export async function GET(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireTenant();
    const { searchParams } = new URL(req.url);
    const routeId = searchParams.get("routeId")?.trim() || undefined;

    const checkIns = await prisma.transportCheckIn.findMany({
      where: {
        schoolId: tenant.schoolId,
        ...(routeId ? { routeId } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
      take: 30,
      include: {
        route: { select: { id: true, code: true, name: true } },
      },
    });

    return ApiResponse.success(checkIns);
  });
}

export async function POST(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "STAFF"]);
    const body = await req.json().catch(() => ({}));
    const parsed = createCheckInSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid transport check-in.");
    }

    const route = await prisma.transportRoute.findFirst({
      where: { id: parsed.data.routeId, schoolId: tenant.schoolId },
      select: { id: true, name: true },
    });
    if (!route) throw new ApiError(404, "Transport route not found.");

    const checkIn = await prisma.transportCheckIn.create({
      data: {
        schoolId: tenant.schoolId,
        routeId: route.id,
        stopName: parsed.data.stopName,
        status: parsed.data.status,
        note: parsed.data.note || null,
        recordedByUserId: tenant.userId,
      },
      include: {
        route: { select: { id: true, code: true, name: true } },
      },
    });

    await recordAuditLog({
      actor: tenant,
      module: "OPERATIONS",
      action: "CREATE",
      entityType: "TRANSPORT_CHECK_IN",
      entityId: checkIn.id,
      summary: `Transport route "${route.name}" ${parsed.data.status.toLowerCase()} at ${parsed.data.stopName}.`,
    });

    return ApiResponse.success(checkIn, "Route check-in recorded.", 201);
  });
}
