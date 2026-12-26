import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { recordAuditLog } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

const settingsSchema = z.object({
  enabled: z.boolean(),
  prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,12}$/, "Prefix must be 2–12 letters/digits.")
    .optional()
    .or(z.literal("")),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid 11-character IFSC code.")
    .optional()
    .or(z.literal("")),
  bankName: z.string().trim().max(80).optional().or(z.literal("")),
  upiSuffix: z.string().trim().max(60).optional().or(z.literal("")),
});

export async function GET() {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const school = await prisma.school.findUnique({
      where: { id: tenant.schoolId },
      select: {
        virtualAccountEnabled: true,
        virtualAccountPrefix: true,
        virtualAccountIfsc: true,
        virtualAccountBankName: true,
        virtualUpiSuffix: true,
      },
    });
    return ApiResponse.success({
      enabled: Boolean(school?.virtualAccountEnabled),
      prefix: school?.virtualAccountPrefix ?? "",
      ifsc: school?.virtualAccountIfsc ?? "",
      bankName: school?.virtualAccountBankName ?? "",
      upiSuffix: school?.virtualUpiSuffix ?? "",
    });
  });
}

export async function PUT(req: Request) {
  return apiHandler(async () => {
    const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const body = await req.json().catch(() => ({}));
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid virtual account settings.");
    }

    if (
      parsed.data.enabled &&
      (!parsed.data.prefix || !parsed.data.ifsc || !parsed.data.bankName)
    ) {
      throw new ApiError(
        400,
        "Prefix, IFSC code, and Bank name are required to enable Virtual Accounts.",
      );
    }

    const updated = await prisma.school.update({
      where: { id: tenant.schoolId },
      data: {
        virtualAccountEnabled: parsed.data.enabled,
        virtualAccountPrefix: parsed.data.prefix || null,
        virtualAccountIfsc: parsed.data.ifsc || null,
        virtualAccountBankName: parsed.data.bankName || null,
        virtualUpiSuffix: parsed.data.upiSuffix?.replace(/^@+/, "") || null,
      },
      select: {
        virtualAccountEnabled: true,
        virtualAccountPrefix: true,
        virtualAccountIfsc: true,
        virtualAccountBankName: true,
        virtualUpiSuffix: true,
      },
    });

    await recordAuditLog({
      actor: tenant,
      module: "FEES",
      action: "UPDATE",
      entityType: "VIRTUAL_ACCOUNT_SETTINGS",
      entityId: tenant.schoolId,
      summary: `${updated.virtualAccountEnabled ? "Enabled" : "Disabled"} Virtual Account auto-collect.`,
    });

    return ApiResponse.success(
      {
        enabled: updated.virtualAccountEnabled,
        prefix: updated.virtualAccountPrefix ?? "",
        ifsc: updated.virtualAccountIfsc ?? "",
        bankName: updated.virtualAccountBankName ?? "",
        upiSuffix: updated.virtualUpiSuffix ?? "",
      },
      "Virtual account settings saved.",
    );
  });
}
