import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { requireCurrentTeacher, requireRole, requireTenant } from "@/lib/auth";
import { validateBody } from "@/lib/validation";
import { z } from "zod";

import { homeworkSchema } from "@/features/homework/schemas/homework.schema";
import { homeworkService } from "@/features/homework/services/homework.service";
import { recordAuditLog } from "@/lib/audit";
import { notifyHomeworkPublished } from "@/features/notifications/events";
import { prisma } from "@/lib/prisma";
import { runOfflineMutation } from "@/lib/offline-mutation";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  _req: Request,
  { params }: Props,
) {
  return apiHandler(async () => {
    const tenant = await requireTenant();
    const { id } = await params;

    const item = await homeworkService.get(id, tenant.schoolId);

    const attachment = await prisma.homeworkAttachment.findUnique({
      where: { homeworkId: id },
      select: { name: true },
    });
    const canUploadAttachment = tenant.role === "SUPER_ADMIN" || tenant.role === "SCHOOL_ADMIN" ||
      (tenant.role === "TEACHER" && item.teacherId !== null &&
        (await requireCurrentTeacher(tenant.schoolId)).id === item.teacherId);
    return ApiResponse.success({ ...item, attachment, canUploadAttachment });
  });
}

export async function PUT(
  req: Request,
  { params }: Props,
) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await params;

    const body = await validateBody(req, homeworkSchema);
    const mutation = await runOfflineMutation(
      req,
      tenant,
      `homework:update:${id}`,
      async () => {
        const previous = await homeworkService.get(id, tenant.schoolId);
        const item = await homeworkService.update(id, tenant.schoolId, body);

        if (!previous.active && item.active) {
          await notifyHomeworkPublished(item.id, tenant.schoolId);
        }

        await recordAuditLog({
          actor: tenant,
          module: "HOMEWORK",
          action: "UPDATE",
          entityType: "HOMEWORK",
          entityId: item.id,
          summary: `Updated homework: ${item.title}.`,
        });
        return item;
      },
    );

    return ApiResponse.success(
      mutation.data,
      mutation.replayed
        ? "Homework changes were already synchronized."
        : "Homework updated successfully.",
    );
  });
}

export async function PATCH(
  req: Request,
  { params }: Props,
) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await params;
    const body = await validateBody(
      req,
      z.object({ active: z.boolean() }),
    );
    const previous = await homeworkService.get(id, tenant.schoolId);

    const item = await homeworkService.setActive(
      id,
      tenant.schoolId,
      body.active,
    );

    if (!previous.active && body.active) {
      await notifyHomeworkPublished(item.id, tenant.schoolId);
    }

    await recordAuditLog({
      actor: tenant,
      module: "HOMEWORK",
      action: body.active ? "PUBLISH" : "ARCHIVE",
      entityType: "HOMEWORK",
      entityId: item.id,
      summary: `${body.active ? "Published" : "Archived"} homework: ${item.title}.`,
    });

    return ApiResponse.success(
      item,
      body.active ? "Homework published." : "Homework archived.",
    );
  });
}

export async function DELETE(
  _req: Request,
  { params }: Props,
) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const { id } = await params;

    const item = await homeworkService.get(id, tenant.schoolId);
    await homeworkService.delete(id, tenant.schoolId);
    await recordAuditLog({
      actor: tenant,
      module: "HOMEWORK",
      action: "DELETE",
      entityType: "HOMEWORK",
      entityId: id,
      summary: `Deleted homework: ${item.title}.`,
    });

    return ApiResponse.success(
      null,
      "Homework deleted successfully.",
    );
  });
}
