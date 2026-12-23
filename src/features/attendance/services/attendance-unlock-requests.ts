import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { canUnlockAttendance } from "@/features/attendance/policy";
import {
  ATTENDANCE_UNLOCK_APPROVAL,
  approvalDueAt,
  attendanceUnlockPendingKey,
} from "@/features/governance/policy";

type Actor = {
  schoolId: string;
  userId: string;
  role: string;
  designation?: string | null;
  user?: {
    firstName?: string | null;
    lastName?: string | null;
  } | null;
};

function actorName(actor: Actor) {
  return (
    [actor.user?.firstName, actor.user?.lastName].filter(Boolean).join(" ").trim() ||
    actor.designation?.trim() ||
    "School staff"
  );
}

function formatSessionLabel(session: {
  class: { name: string };
  section: { name: string };
  attendanceDate: Date;
  sessionType: string | null;
  period: { name: string } | null;
  subject: { name: string } | null;
}) {
  const date = session.attendanceDate.toISOString().slice(0, 10);
  const base = `${session.class.name} · Section ${session.section.name}`;
  const detail =
    session.sessionType === "PERIOD"
      ? [session.subject?.name, session.period?.name].filter(Boolean).join(" · ")
      : session.sessionType === "MORNING"
        ? "Morning"
        : session.sessionType === "AFTERNOON"
          ? "Afternoon"
          : "Daily";
  return detail ? `${base} (${detail}) · ${date}` : `${base} · ${date}`;
}

export async function getPendingAttendanceUnlockRequest(
  schoolId: string,
  sessionId: string,
) {
  const request = await prisma.governanceRequest.findFirst({
    where: {
      schoolId,
      kind: ATTENDANCE_UNLOCK_APPROVAL,
      entityId: sessionId,
      status: "PENDING",
    },
    select: {
      id: true,
      entityId: true,
      entityLabel: true,
      makerName: true,
      requestNote: true,
      status: true,
      createdAt: true,
      dueAt: true,
    },
  });

  if (!request) return null;
  return {
    id: request.id,
    sessionId: request.entityId,
    label: request.entityLabel,
    makerName: request.makerName,
    requestNote: request.requestNote ?? "",
    status: request.status,
    createdAt: request.createdAt.toISOString(),
    dueAt: request.dueAt.toISOString(),
  };
}

export async function requestAttendanceUnlock(
  actor: Actor,
  sessionId: string,
  note: string,
) {
  const cleanNote = note.trim();
  if (cleanNote.length < 5 || cleanNote.length > 500) {
    throw new ApiError(400, "Please provide a reason between 5 and 500 characters.");
  }

  return runSerializableTransaction(async (tx) => {
    const session = await tx.attendanceSession.findFirst({
      where: {
        id: sessionId,
        schoolId: actor.schoolId,
      },
      include: {
        class: { select: { name: true } },
        section: { select: { name: true } },
        period: { select: { name: true } },
        subject: { select: { name: true } },
      },
    });

    if (!session) {
      throw new ApiError(404, "Attendance session not found.");
    }
    if (!session.locked) {
      throw new ApiError(409, "This attendance session is already unlocked.");
    }

    const pendingKey = attendanceUnlockPendingKey(sessionId);
    const existing = await tx.governanceRequest.findUnique({
      where: {
        schoolId_pendingKey: {
          schoolId: actor.schoolId,
          pendingKey,
        },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "An approval request is already pending for this register.");
    }

    const now = new Date();
    const label = formatSessionLabel(session);
    const maker = actorName(actor);

    const request = await tx.governanceRequest.create({
      data: {
        schoolId: actor.schoolId,
        kind: ATTENDANCE_UNLOCK_APPROVAL,
        entityId: sessionId,
        entityLabel: label,
        entityRevision: session.updatedAt,
        makerUserId: actor.userId,
        makerName: maker,
        requestNote: cleanNote,
        status: "PENDING",
        pendingKey,
        dueAt: approvalDueAt(now, 24),
      },
      select: {
        id: true,
        entityId: true,
        entityLabel: true,
        makerName: true,
        requestNote: true,
        status: true,
        createdAt: true,
        dueAt: true,
      },
    });

    const announcementKey = `attendance-unlock-request:${request.id}`;
    const announcement = await tx.announcement.upsert({
      where: { dedupeKey: announcementKey },
      create: {
        schoolId: actor.schoolId,
        title: "Attendance unlock approval requested",
        body: `An attendance unlock request is waiting for Principal review (${label}). Open Attendance → Attendance History to review.`,
        category: "ATTENDANCE",
        priority: "HIGH",
        targetType: "ADMIN",
        targetLabel: "Principal & administrators",
        sourceType: "ATTENDANCE_UNLOCK_REQUEST",
        sourceId: request.id,
        dedupeKey: announcementKey,
        createdBy: actor.userId,
        publishedAt: now,
        expiresAt: new Date(now.getTime() + 7 * 86400000),
      },
      update: {},
      select: { id: true },
    });

    await tx.pushDeliveryJob.upsert({
      where: { announcementId: announcement.id },
      create: {
        schoolId: actor.schoolId,
        announcementId: announcement.id,
        nextAttemptAt: now,
      },
      update: {},
    });

    await writeAuditLog(tx, {
      actor: actor as Parameters<typeof writeAuditLog>[1]["actor"],
      module: "ATTENDANCE",
      action: "CREATE",
      entityType: "GOVERNANCE_REQUEST",
      entityId: request.id,
      summary: "Requested Principal approval to unlock a locked attendance register.",
      metadata: { sessionId, label },
    });

    return {
      id: request.id,
      sessionId: request.entityId,
      label: request.entityLabel,
      makerName: request.makerName,
      requestNote: request.requestNote ?? "",
      status: request.status,
      createdAt: request.createdAt.toISOString(),
      dueAt: request.dueAt.toISOString(),
    };
  });
}

export async function listAttendanceUnlockRequests(
  schoolId: string,
  status: string | undefined,
) {
  const validStatus =
    status && ["PENDING", "APPROVED", "REJECTED"].includes(status)
      ? status
      : undefined;

  const rows = await prisma.governanceRequest.findMany({
    where: {
      schoolId,
      kind: ATTENDANCE_UNLOCK_APPROVAL,
      ...(validStatus ? { status: validStatus } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
    select: {
      id: true,
      entityId: true,
      entityLabel: true,
      makerName: true,
      requestNote: true,
      status: true,
      decisionName: true,
      decisionNote: true,
      decidedAt: true,
      createdAt: true,
      dueAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    sessionId: row.entityId,
    label: row.entityLabel,
    makerName: row.makerName,
    requestNote: row.requestNote ?? "",
    status: row.status,
    decisionName: row.decisionName,
    decisionNote: row.decisionNote,
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    dueAt: row.dueAt.toISOString(),
  }));
}

export async function decideAttendanceUnlockRequest(
  actor: Actor,
  requestId: string,
  decision: "APPROVED" | "REJECTED",
  note?: string,
) {
  if (!canUnlockAttendance(actor.role, actor.designation)) {
    throw new ApiError(403, "Only a Super Admin or Principal can approve or reject unlock requests.");
  }

  const cleanNote = note?.trim() ? note.trim().slice(0, 500) : null;

  return runSerializableTransaction(async (tx) => {
    const current = await tx.governanceRequest.findFirst({
      where: {
        id: requestId,
        schoolId: actor.schoolId,
        kind: ATTENDANCE_UNLOCK_APPROVAL,
        status: "PENDING",
      },
    });
    if (!current) {
      throw new ApiError(404, "Pending unlock request not found.");
    }

    const now = new Date();
    const claim = await tx.governanceRequest.updateMany({
      where: {
        id: current.id,
        schoolId: actor.schoolId,
        status: "PENDING",
      },
      data: {
        status: decision,
        pendingKey: null,
        decisionUserId: actor.userId,
        decisionName: actorName(actor),
        decisionNote: cleanNote,
        decidedAt: now,
      },
    });
    if (claim.count !== 1) {
      throw new ApiError(409, "This unlock request has already been decided.");
    }

    let unlocked = false;
    if (decision === "APPROVED") {
      const unlockResult = await tx.attendanceSession.updateMany({
        where: {
          id: current.entityId,
          schoolId: actor.schoolId,
          locked: true,
          updatedAt: current.entityRevision,
        },
        data: {
          locked: false,
        },
      });
      unlocked = unlockResult.count === 1;
      if (!unlocked) {
        throw new ApiError(409, "This register changed since the unlock request. Reject this request and submit a new one.");
      }
    }

    await writeAuditLog(tx, {
      actor: actor as Parameters<typeof writeAuditLog>[1]["actor"],
      module: "ATTENDANCE",
      action: decision === "APPROVED" ? "UNLOCK" : "UPDATE",
      entityType: "GOVERNANCE_REQUEST",
      entityId: current.id,
      summary:
        decision === "APPROVED"
          ? "Approved attendance unlock request and unlocked session for correction."
          : "Rejected attendance unlock request.",
      metadata: {
        sessionId: current.entityId,
        decision,
        unlocked,
      },
    });

    return {
      id: current.id,
      sessionId: current.entityId,
      status: decision,
      unlocked,
      decisionName: actorName(actor),
      decisionNote: cleanNote,
      decidedAt: now.toISOString(),
    };
  });
}
