import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { AuditActor } from "@/lib/audit";
import { auditToday } from "@/lib/audit-review";
import { AUDIT_STAFF_ROLES } from "@/lib/audit-filters";

const MAX_OBSERVED_CACHE = 2_000;
const observedSessionIds = new Set<string>();

export async function observeStaffSession(actor: AuditActor, sessionId: string | null | undefined, channel: "WEB" | "MOBILE_CONTEXT") {
  if (!sessionId || !AUDIT_STAFF_ROLES.some(role => role === actor.role)) return;
  // Record at most one observed session per school, user, channel and IST day.
  // No Clerk session identifiers are stored.
  const id = "session_" + createHash("sha256").update(JSON.stringify([actor.schoolId, actor.userId, sessionId, channel, auditToday()])).digest("hex");
  if (observedSessionIds.has(id)) return;
  try {
    await prisma.auditLog.createMany({
      data: [{
        id, schoolId: actor.schoolId, actorUserId: actor.userId,
        actorName: [actor.user.firstName, actor.user.lastName].filter(Boolean).join(" ") || actor.designation || "School staff",
        actorRole: actor.role, module: "SYSTEM", action: "SESSION_OBSERVED",
        entityType: "AUTHENTICATED_SESSION",
        summary: channel === "WEB" ? "Authenticated web workspace session observed today." : "Authenticated mobile context session observed today.",
        metadata: { channel },
      }],
      skipDuplicates: true,
    });
    if (observedSessionIds.size >= MAX_OBSERVED_CACHE) {
      observedSessionIds.clear();
    }
    observedSessionIds.add(id);
  } catch (error) {
    console.error("STAFF SESSION AUDIT FAILED", { schoolId: actor.schoolId, error });
  }
}
