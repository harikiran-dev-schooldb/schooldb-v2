import { z } from "zod";

import { notificationVisibility } from "@/features/notifications/visibility";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { listAccessibleStudents } from "@/lib/student-access";
import { validateBody } from "@/lib/validation";

async function familyNotificationContext() {
  const { membership, students } = await listAccessibleStudents();
  const visibility = notificationVisibility(membership.schoolId, students);
  return {
    membership,
    where: visibility,
  };
}

export async function GET(request: Request) {
  return apiHandler(async () => {
    const { membership, where } = await familyNotificationContext();
    const query = new URL(request.url).searchParams;
    const scoped = query.has("page");
    const page = Math.max(1, Math.min(10000, /^\d{1,5}$/.test(query.get("page") ?? "") ? Number(query.get("page")) : 1));
    const unreadWhere = { ...where, reads: { none: { userId: membership.userId } } };
    const filtered: import("@/generated/prisma/client").Prisma.AnnouncementWhereInput = query.get("filter") === "UNREAD" ? unreadWhere : query.get("filter") === "IMPORTANT" ? { AND: [where, { OR: [{ priority: "URGENT" }, { category: { in: ["LEAVE_REQUEST", "ATTENDANCE", "FEES", "EXAM", "RESULTS"] } }] }] } : where;
    const rows = await prisma.announcement.findMany({
      where: scoped ? filtered : where,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: scoped ? 26 : 50,
      skip: scoped ? (page - 1) * 25 : 0,
      select: {
        id: true,
        title: true,
        body: true,
        category: true,
        priority: true,
        targetLabel: true,
        publishedAt: true,
        reads: { where: { userId: membership.userId }, select: { id: true } },
      },
    });
    const items = (scoped ? rows.slice(0, 25) : rows)
      .map(({ reads, ...item }) => ({ ...item, read: reads.length > 0 }))
      .sort((a, b) => scoped ? 0 : Number(a.read) - Number(b.read));

    return ApiResponse.success({
      unreadCount: await prisma.announcement.count({ where: unreadWhere }),
      ...(scoped ? { page, hasNext: rows.length > 25 } : {}),
      items,
    });
  });
}

export async function POST(req: Request) {
  return apiHandler(async () => {
    const { membership, where } = await familyNotificationContext();
    const body = await validateBody(req, z.object({ id: z.string().min(1) }));
    const item = await prisma.announcement.findFirst({
      where: { ...where, id: body.id },
      select: { id: true },
    });
    if (!item) throw new ApiError(404, "Notification unavailable.");

    await prisma.announcementRead.upsert({
      where: {
        announcementId_userId: {
          announcementId: item.id,
          userId: membership.userId,
        },
      },
      create: { announcementId: item.id, userId: membership.userId },
      update: {},
    });

    return ApiResponse.success({ id: item.id, read: true });
  });
}
