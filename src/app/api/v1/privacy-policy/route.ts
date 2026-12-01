import { requireMembership } from "@/lib/auth";
import { apiHandler } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import {
  accountMigrationReadiness,
  canManageSchoolPrivacy,
  getSchoolPrivacyPolicy,
  updateSchoolPrivacyPolicy,
} from "@/features/privacy/privacy-policy";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireMembership();
    if (!canManageSchoolPrivacy(actor)) {
      throw new ApiError(403, "Only the Principal can view school privacy administration.");
    }
    const [policy, readiness, recentAuthentication, audit] = await Promise.all([
      getSchoolPrivacyPolicy(actor.schoolId),
      accountMigrationReadiness(actor.schoolId),
      prisma.authenticationEvent.findFirst({
        where: { schoolId: actor.schoolId, userId: actor.userId, expiresAt: { gt: new Date() } },
        orderBy: { authenticatedAt: "desc" },
        select: { authenticatedAt: true, expiresAt: true, method: true },
      }),
      prisma.auditLog.findMany({
        where: { schoolId: actor.schoolId, entityType: "SCHOOL_PRIVACY_POLICY" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, actorName: true, actorRole: true, action: true, summary: true, metadata: true, createdAt: true },
      }),
    ]);
    return ApiResponse.success({
      policy,
      readiness,
      recentAuthentication,
      audit,
      vault: { status: "LOCKED_PENDING_STAGE_B", algorithm: "AES-256-GCM", keyVersion: null, authorizedDevices: 0, recoveryReady: false },
    });
  });
}

export async function PATCH(request: Request) {
  return apiHandler(async () => {
    const actor = await requireMembership();
    const policy = await updateSchoolPrivacyPolicy(actor, await request.json());
    return ApiResponse.success(policy, "Privacy settings updated.");
  });
}
