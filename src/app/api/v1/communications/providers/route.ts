import { z } from "zod";

import { apiHandler } from "@/lib/api";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import {
  DNS_VERIFICATION_RECORDS,
  OFFICIAL_SENDER_IDENTITIES,
  getCommunicationFeatureFlags,
} from "@/features/communication/constants";
import { hasCommunicationPermission } from "@/features/communication/permissions";
import { validateGoogleWorkspaceSenderIdentity } from "@/features/communication/providers";

const senderSchema = z
  .object({
    email: z.string().trim().email().max(254),
    displayName: z.string().trim().min(2).max(120),
    replyTo: z.string().trim().email().max(254).optional(),
    purpose: z.string().trim().max(160).optional(),
    isDefault: z.boolean().optional().default(false),
  })
  .strict();

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "VIEW_COMMUNICATIONS")) {
      throw new ApiError(403, "Communication access required.");
    }

    const [providers, senderIdentities, emailIntegrations] = await Promise.all([
      prisma.communicationProviderConfig.findMany({
        where: { OR: [{ schoolId: actor.schoolId }, { schoolId: null }] },
        select: {
          id: true,
          schoolId: true,
          provider: true,
          channel: true,
          displayName: true,
          enabled: true,
          isPrimary: true,
          priority: true,
          sendingDomain: true,
          rateLimitPerMinute: true,
          rateLimitPerDay: true,
          healthStatus: true,
          lastHealthCheckAt: true,
          lastError: true,
        },
        orderBy: [{ priority: "asc" }],
      }),
      prisma.communicationSenderIdentity.findMany({
        where: { OR: [{ schoolId: actor.schoolId }, { schoolId: null }] },
        orderBy: [{ isDefault: "desc" }, { displayName: "asc" }, { id: "asc" }],
      }),
      prisma.emailIntegration.findMany({
        where: { OR: [{ schoolId: actor.schoolId }, { schoolId: null }] },
        select: {
          id: true,
          schoolId: true,
          provider: true,
          integrationType: true,
          mailboxEmail: true,
          displayName: true,
          scopes: true,
          aliases: true,
          enabled: true,
          healthStatus: true,
          lastSyncAt: true,
          lastError: true,
        },
      }),
    ]);

    return ApiResponse.success({
      featureFlags: getCommunicationFeatureFlags(),
      officialSenderCatalog: OFFICIAL_SENDER_IDENTITIES,
      dnsRecords: DNS_VERIFICATION_RECORDS,
      providers,
      senderIdentities,
      emailIntegrations,
    });
  });
}

export async function POST(request: Request) {
  return apiHandler(async () => {
    const actor = await requireTenant();
    if (!hasCommunicationPermission(actor, "MANAGE_COMMUNICATION_PROVIDERS")) {
      throw new ApiError(403, "Super admin provider permission required.");
    }

    const input = senderSchema.parse(await request.json());
    const identityCheck = validateGoogleWorkspaceSenderIdentity(input.email);

    const saved = await prisma.$transaction(async tx => {
      const existing = await tx.communicationSenderIdentity.findFirst({ where: { schoolId: actor.schoolId, email: input.email.toLowerCase() }, select: { id: true } });
      const values = {
        displayName: input.displayName, replyTo: input.replyTo ?? null,
        identityKind: identityCheck.identityKind, purpose: input.purpose ?? null, isDefault: input.isDefault,
      };
      return existing ? tx.communicationSenderIdentity.update({ where: { id: existing.id }, data: values }) : tx.communicationSenderIdentity.create({ data: {
        schoolId: actor.schoolId,
        email: input.email.toLowerCase(),
        ...values,
        verified: false,
      } });
    }, { isolationLevel: "Serializable" });

    return ApiResponse.success({ sender: saved, identityCheck }, "Sender identity saved.");
  });
}
