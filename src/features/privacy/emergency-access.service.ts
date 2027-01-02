import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";

import { requireTenant } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { revokeStaffAuthorizations } from "@/lib/authorization/revocation";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireSensitiveSession } from "@/lib/sensitive-session";
import { canOwnSchoolVault } from "./privacy-policy-core";

const inputSchema = z.object({
  membershipId: z.string().min(1).max(128),
  reason: z.string().trim().min(10).max(1000),
}).strict();

export async function emergencyRevokeStaffAccess(value: unknown) {
  const input = inputSchema.parse(value);
  const actor = await requireTenant();
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal may perform emergency access revocation.");
  await requireSensitiveSession(actor);
  const now = new Date();
  const target = await prisma.$transaction(async (tx) => {
    const principal = await tx.membership.findFirst({
      where: { id: actor.id, schoolId: actor.schoolId, userId: actor.userId, isActive: true },
      select: { role: true, designation: true, isActive: true, isPrivacyAuthority: true },
    });
    if (!principal || !canOwnSchoolVault(principal)) throw new ApiError(403, "Principal authorization changed.");
    const member = await tx.membership.findFirst({
      where: { id: input.membershipId, schoolId: actor.schoolId, isActive: true },
      select: {
        id: true,
        userId: true,
        role: true,
        designation: true,
        isActive: true,
        isPrivacyAuthority: true,
        user: { select: { clerkUserId: true } },
      },
    });
    if (!member || member.id === actor.id) throw new ApiError(404, "Active staff membership not found.");
    if (canOwnSchoolVault(member)) {
      throw new ApiError(409, "Use the Principal succession workflow before disabling another Vault owner.");
    }
    const changed = await tx.membership.updateMany({
      where: { id: member.id, schoolId: actor.schoolId, isActive: true },
      data: { isActive: false, contactAccessRequestsEnabled: false },
    });
    if (changed.count !== 1) throw new ApiError(409, "Staff membership changed. Refresh and retry.");
    await revokeStaffAuthorizations(tx, {
      schoolId: actor.schoolId,
      targetMembershipId: member.id,
      targetUserId: member.userId,
      reason: "EMERGENCY_REVOCATION",
      actor,
      detail: input.reason,
      now,
    });
    await writeAuditLog(tx, {
      actor,
      module: "SYSTEM",
      action: "DISABLE",
      entityType: "EMERGENCY_STAFF_ACCESS",
      entityId: member.id,
      summary: "Emergency-revoked a staff membership, contact grants, trusted devices and sensitive-session authorization.",
      metadata: { reason: input.reason, clerkSessionsRequested: true },
    });
    return member;
  }, { isolationLevel: "Serializable" });

  let clerkSessionsRevoked = 0;
  let clerkRevocationPending = false;
  if (target.user.clerkUserId) {
    try {
      const client = await clerkClient();
      const sessions = await client.sessions.getSessionList({ userId: target.user.clerkUserId, limit: 100 });
      for (const session of sessions.data) {
        if (session.status === "active") {
          await client.sessions.revokeSession(session.id);
          clerkSessionsRevoked += 1;
        }
      }
    } catch {
      // Database authorization is already revoked. Surface the provider follow-up
      // without logging identities, tokens or provider error payloads.
      clerkRevocationPending = true;
    }
  }
  return {
    membershipId: target.id,
    accessRevoked: true,
    clerkSessionsRevoked,
    clerkRevocationPending,
  };
}
