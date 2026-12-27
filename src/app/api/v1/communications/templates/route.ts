import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { hasCommunicationPermission } from "@/features/communication/permissions";
import {
  renderBrandedEmail,
  validateTemplateVariables,
} from "@/features/communication/templates";

const createTemplateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9_]+$/i, "Use letters, numbers, and underscores."),
    name: z.string().trim().min(2).max(160),
    category: z.string().trim().min(2).max(48).default("GENERAL"),
    channel: z.enum(["EMAIL", "WHATSAPP", "PUSH", "IN_APP", "SMS"]),
    language: z.enum(["en", "te", "hi"]).default("en"),
    subject: z.string().trim().max(240).optional(),
    preheader: z.string().trim().max(240).optional(),
    bodyText: z.string().trim().min(4).max(10_000),
    ctaLabel: z.string().trim().max(80).optional(),
    ctaUrlTemplate: z.string().trim().max(500).optional(),
    accentColor: z.string().trim().regex(/^#[0-9a-f]{6}$/i).optional(),
    headerText: z.string().trim().max(240).optional(),
    footerText: z.string().trim().max(500).optional(),
    changeSummary: z.string().trim().max(300).optional(),
  })
  .strict();

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "VIEW_COMMUNICATIONS")) {
      throw new ApiError(403, "Communication access required.");
    }
    const templates = await prisma.communicationTemplate.findMany({
      where: { OR: [{ schoolId: actor.schoolId }, { schoolId: null }] },
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 3 },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 100,
    });
    return ApiResponse.success({ templates });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "MANAGE_COMMUNICATION_TEMPLATES")) {
      throw new ApiError(403, "Template management permission required.");
    }

    const input = createTemplateSchema.parse(await request.json());
    const validation = validateTemplateVariables({
      templateText: `${input.subject ?? ""}\n${input.bodyText}\n${input.ctaUrlTemplate ?? ""}`,
    });
    if (validation.unknown.length > 0) {
      throw new ApiError(
        400,
        `Unknown template variables: ${validation.unknown.join(", ")}`,
      );
    }

    const preview = renderBrandedEmail({
      schoolName: actor.school.name,
      schoolLogoUrl: actor.school.logo,
      accentColor: input.accentColor,
      language: input.language,
      subject: input.subject ?? input.name,
      preheader: input.preheader,
      headerText: input.headerText,
      bodyText: input.bodyText,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrlTemplate,
      footerText: input.footerText,
      variables: {
        studentName: "Sample Student",
        parentName: "Sample Parent",
        schoolName: actor.school.name,
        className: "Class 10",
        sectionName: "A",
        attendanceDate: new Date().toISOString().slice(0, 10),
        feeAmount: "₹5,000",
        dueDate: new Date().toISOString().slice(0, 10),
        receiptNumber: "RCPT-0001",
        academicYear: "2026-27",
      },
    });

    const created = await prisma.$transaction(async (tx) => {
      const existing = await tx.communicationTemplate.findUnique({
        where: {
          schoolId_code_channel_language: {
            schoolId: actor.schoolId,
            code: input.code,
            channel: input.channel,
            language: input.language,
          },
        },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });

      const nextVersionNumber = (existing?.versions[0]?.versionNumber ?? 0) + 1;
      const template =
        existing ??
        (await tx.communicationTemplate.create({
          data: {
            schoolId: actor.schoolId,
            code: input.code,
            name: input.name,
            category: input.category,
            channel: input.channel,
            language: input.language,
            status: "DRAFT",
            variables: validation.used,
            createdByUserId: actor.userId,
          },
        }));

      const version = await tx.communicationTemplateVersion.create({
        data: {
          templateId: template.id,
          versionNumber: nextVersionNumber,
          subject: input.subject ?? null,
          preheader: input.preheader ?? null,
          bodyText: input.bodyText,
          bodyHtml: input.channel === "EMAIL" ? preview.html : null,
          ctaLabel: input.ctaLabel ?? null,
          ctaUrlTemplate: input.ctaUrlTemplate ?? null,
          accentColor: input.accentColor ?? null,
          headerText: input.headerText ?? null,
          footerText: input.footerText ?? null,
          changeSummary: input.changeSummary ?? `Version ${nextVersionNumber}`,
          createdByUserId: actor.userId,
        },
      });

      const updated = await tx.communicationTemplate.update({
        where: { id: template.id },
        data: {
          name: input.name,
          category: input.category,
          variables: validation.used,
          activeVersionId: version.id,
          status: "PENDING_APPROVAL",
        },
      });

      return { template: updated, version };
    });

    return ApiResponse.success(
      { ...created, preview },
      "Template version saved and queued for approval.",
      201,
    );
  });
}
