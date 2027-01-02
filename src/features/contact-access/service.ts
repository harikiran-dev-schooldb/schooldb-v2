import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Prisma, Role } from "@/generated/prisma/client";
import { requireTenant, requireTeacherFeatureAccess } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { contactAccessWorkspaceEnabled, contactPrivacyBoundaryActive } from "./preview";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { establishSensitiveSession, sensitiveSessionFingerprint } from "@/lib/sensitive-session";
import { queuePrivacyEvent } from "@/features/notifications/privacy-events";
import { CONTACT_FIELDS, VIEW_REASONS, canApproveContactAccess, contactAccessDecision, isContactRequester, validContactScope, type ScopeSelection } from "./policy";

// Development-only preview. Production remains disabled until all exposure paths and checks are verified.
const id = z.string().min(1).max(128);
const scopeInput = {
  scope: z.enum(["ASSIGNED_CLASSES", "SELECTED", "SCHOOL_WIDE"]),
  classIds: z.array(id).max(100).default([]),
  sectionIds: z.array(id).max(300).default([]),
};
const requestSchema = z.object({ ...scopeInput, purpose: z.string().trim().min(3).max(500) }).strict();
const approveSchema = z.object({ ...scopeInput, expiresAt: z.iso.datetime({ offset: true }).nullable().default(null) }).strict();
const revealSchema = z.object({ studentId: id, field: z.enum(CONTACT_FIELDS), reason: z.enum(VIEW_REASONS) }).strict();
const alertSettingsSchema = z.object({ revealThresholdPerHour: z.number().int().min(1).max(1000), deniedThresholdPerHour: z.number().int().min(1).max(1000), notificationEnabled: z.boolean(), escalationMembershipId: id.nullable() }).strict();
type Tx = Prisma.TransactionClient;

// Central predicate for active grants, including Principal-approved indefinite access.
function activeGrantWhere(now: Date): Prisma.ContactAccessGrantWhereInput {
  return { revokedAt: null, approvedAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
}
type Member = { id: string; schoolId: string; userId: string; role: Role; designation: string | null; isActive: boolean; isPrivacyAuthority: boolean; customPermissionsEnabled: boolean; permissions: string[]; contactAccessRequestsEnabled: boolean };
type Context = { schoolId: string; membershipId: string; userId: string; clerkUserId: string; sessionFingerprint: string; deviceFingerprint: string | null };

function digest(parts: readonly string[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

async function authenticatedContext(): Promise<Context> {
  const [membership, identity, requestHeaders] = await Promise.all([requireTenant(), auth(), headers()]);
  if (!identity.userId || !identity.sessionId || identity.userId !== membership.user.clerkUserId) {
    throw new ApiError(401, "An authenticated session is required.");
  }
  if (!contactAccessWorkspaceEnabled(membership.schoolId)) throw new ApiError(404, "Contact access unavailable.");
  if (!canApproveContactAccess(membership) && (!isContactRequester(membership) || !hasModuleAccess(membership, "STUDENTS", "VIEW"))) throw new ApiError(403, "Student directory access required.");
  if (membership.role === "TEACHER") await requireTeacherFeatureAccess("STUDENTS");
  if (canApproveContactAccess(membership)) await establishSensitiveSession(membership);
  const agent = requestHeaders.get("user-agent");
  return {
    schoolId: membership.schoolId, membershipId: membership.id, userId: membership.userId, clerkUserId: identity.userId,
    sessionFingerprint: sensitiveSessionFingerprint(membership.schoolId, identity.sessionId),
    // Browser/device hint, not proof of device identity or vault authorization.
    deviceFingerprint: agent ? digest(["contact-device-hint-v1", membership.schoolId, agent]) : null,
  };
}

async function freshMember(tx: Tx, context: Context): Promise<Member> {
  const member = await tx.membership.findFirst({
    where: { id: context.membershipId, schoolId: context.schoolId, userId: context.userId, isActive: true, user: { clerkUserId: context.clerkUserId } },
    select: { id: true, schoolId: true, userId: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true, customPermissionsEnabled: true, permissions: true, contactAccessRequestsEnabled: true },
  });
  if (!member) throw new ApiError(403, "Active school membership required.");
  return member;
}

async function principal(tx: Tx, context: Context) {
  const member = await freshMember(tx, context);
  if (!canApproveContactAccess(member)) throw new ApiError(403, "Only the designated Principal may manage contact access.");
  const recent = await tx.authenticationEvent.findFirst({
    where: { schoolId: member.schoolId, userId: member.userId, sessionFingerprint: context.sessionFingerprint, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (!recent) throw new ApiError(401, "Sign in again before managing contact access.");
  return member;
}

async function audit(tx: Tx, context: Context, member: Member, event: Omit<Prisma.ContactAccessEventUncheckedCreateInput, "id" | "schoolId" | "actorMembershipId" | "actorRole" | "sessionFingerprint" | "deviceFingerprint" | "createdAt">) {
  await tx.contactAccessEvent.create({ data: {
    ...event, schoolId: member.schoolId, actorMembershipId: member.id, actorRole: member.role,
    sessionFingerprint: context.sessionFingerprint, deviceFingerprint: context.deviceFingerprint,
  } });
}

export { authenticatedContext as authenticatedContactContext, freshMember as freshContactMember, audit as auditContactEvent };

async function validateScope(tx: Tx, target: Member, selection: ScopeSelection) {
  if (!hasModuleAccess(target, "STUDENTS", "VIEW") || !validContactScope(target, selection)) throw new ApiError(400, "Invalid contact access scope for this staff member.");
  const classIds = [...new Set(selection.classIds)];
  const sectionIds = [...new Set(selection.sectionIds)];
  const [classes, sections] = await Promise.all([
    tx.class.count({ where: { id: { in: classIds }, schoolId: target.schoolId, active: true } }),
    tx.section.count({ where: { id: { in: sectionIds }, active: true, class: { schoolId: target.schoolId, active: true } } }),
  ]);
  if (classes !== classIds.length || sections !== sectionIds.length) throw new ApiError(400, "Invalid class or section scope.");
  return { scope: selection.scope, classIds, sectionIds };
}

export async function requestContactAccess(value: unknown) {
  const input = requestSchema.parse(value);
  const context = await authenticatedContext();
  const limit = await consumeRateLimit("contact-access-request", context.membershipId, 5, 60 * 60_000);
  if (!limit.allowed) throw new ApiError(429, "Too many contact access requests.");
  const request = await prisma.$transaction(async tx => {
    const member = await freshMember(tx, context);
    if (!isContactRequester(member) || !hasModuleAccess(member, "STUDENTS", "VIEW")) throw new ApiError(403, "Contact access requests are for eligible school staff.");
    if (!member.contactAccessRequestsEnabled) throw new ApiError(403, "The Principal has disabled contact access requests for this account.");
    const scope = await validateScope(tx, member, input);
    const existing = await tx.contactAccessRequest.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, status: "PENDING" }, select: { id: true } });
    if (existing) throw new ApiError(409, "A contact access request is already pending.");
    const active = await tx.contactAccessGrant.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, ...activeGrantWhere(new Date()) }, select: { id: true } });
    if (active) throw new ApiError(409, "An active grant already exists.");
    const request = await tx.contactAccessRequest.create({ data: { schoolId: member.schoolId, membershipId: member.id, purpose: input.purpose, ...scope } });
    await audit(tx, context, member, { action: "REQUESTED", decisionCode: "PENDING", requestId: request.id, targetMembershipId: member.id });
    return request;
  }, { isolationLevel: "Serializable" });
  const principal = await prisma.membership.findFirst({ where: { schoolId: context.schoolId, isActive: true, role: "SCHOOL_ADMIN", isPrivacyAuthority: true }, select: { id: true } });
  if (principal) await queuePrivacyEvent({ schoolId: context.schoolId, membershipId: principal.id, kind: "CONTACT_ACCESS_REQUESTED", sourceId: request.id, eventKey: request.id });
  return request;
}

export async function approveContactAccess(requestId: string, value: unknown) {
  const targetId = id.parse(requestId);
  const input = approveSchema.parse(value);
  const context = await authenticatedContext();
  const grant = await prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    const request = await tx.contactAccessRequest.findFirst({
      where: { id: targetId, schoolId: approver.schoolId, status: "PENDING", membershipId: { not: approver.id } },
      include: { requester: { select: { id: true, schoolId: true, userId: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true, customPermissionsEnabled: true, permissions: true, contactAccessRequestsEnabled: true } } },
    });
    if (!request) throw new ApiError(404, "Pending request not found.");
    const scope = await validateScope(tx, request.requester, input);
    const now = new Date();
    const expiresAt = input.expiresAt === null ? null : new Date(input.expiresAt);
    if (expiresAt !== null && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= now || expiresAt.getTime() - now.getTime() > 365 * 24 * 60 * 60_000)) {
      throw new ApiError(400, "Choose an expiry within the next 365 days.");
    }
    const changed = await tx.contactAccessRequest.updateMany({
      where: { id: request.id, schoolId: approver.schoolId, status: "PENDING" },
      data: { status: "APPROVED", resolvedAt: now, resolvedBy: approver.id },
    });
    if (changed.count !== 1) throw new ApiError(409, "Request changed. Refresh and retry.");
    const previous = await tx.contactAccessGrant.findMany({
      where: { schoolId: approver.schoolId, membershipId: request.membershipId, ...activeGrantWhere(now) }, select: { id: true, requestId: true },
    });
    for (const old of previous) {
      await tx.contactAccessGrant.update({ where: { id: old.id }, data: { revokedAt: now, revokedBy: approver.id } });
      await audit(tx, context, approver, { action: "REVOKED", decisionCode: "SUPERSEDED", grantId: old.id, requestId: old.requestId, targetMembershipId: request.membershipId });
    }
    const grant = await tx.contactAccessGrant.create({ data: {
      schoolId: approver.schoolId, membershipId: request.membershipId, requestId: request.id, approvedBy: approver.id, approvedAt: now, expiresAt, ...scope,
    } });
    await audit(tx, context, approver, { action: "APPROVED", decisionCode: expiresAt === null ? "APPROVED_NO_EXPIRY" : "APPROVED", requestId: request.id, grantId: grant.id, targetMembershipId: request.membershipId });
    return grant;
  }, { isolationLevel: "Serializable" });
  await queuePrivacyEvent({ schoolId: context.schoolId, membershipId: grant.membershipId, kind: "CONTACT_ACCESS_APPROVED", sourceId: grant.id, eventKey: grant.id });
  return grant;
}

export async function rejectContactAccess(requestId: string) {
  const targetId = id.parse(requestId);
  const context = await authenticatedContext();
  const result = await prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    const request = await tx.contactAccessRequest.findFirst({ where: { id: targetId, schoolId: approver.schoolId, status: "PENDING", membershipId: { not: approver.id } }, select: { id: true, membershipId: true } });
    if (!request) throw new ApiError(404, "Pending request not found.");
    const changed = await tx.contactAccessRequest.updateMany({ where: { id: request.id, schoolId: approver.schoolId, status: "PENDING" }, data: { status: "REJECTED", resolvedAt: new Date(), resolvedBy: approver.id } });
    if (changed.count !== 1) throw new ApiError(409, "Request changed. Refresh and retry.");
    await audit(tx, context, approver, { action: "REJECTED", decisionCode: "REJECTED", requestId: request.id, targetMembershipId: request.membershipId });
    return { status: "REJECTED" as const, membershipId: request.membershipId, requestId: request.id };
  }, { isolationLevel: "Serializable" });
  await queuePrivacyEvent({ schoolId: context.schoolId, membershipId: result.membershipId, kind: "CONTACT_ACCESS_REJECTED", sourceId: result.requestId, eventKey: result.requestId });
  return { status: result.status };
}

export async function revokeContactAccess(grantId: string) {
  const targetId = id.parse(grantId);
  const context = await authenticatedContext();
  const result = await prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    const grant = await tx.contactAccessGrant.findFirst({ where: { id: targetId, schoolId: approver.schoolId, revokedAt: null }, select: { id: true, requestId: true, membershipId: true } });
    if (!grant) throw new ApiError(404, "Active grant not found.");
    const changed = await tx.contactAccessGrant.updateMany({ where: { id: grant.id, schoolId: approver.schoolId, revokedAt: null }, data: { revokedAt: new Date(), revokedBy: approver.id } });
    if (changed.count !== 1) throw new ApiError(409, "Grant changed. Refresh and retry.");
    await audit(tx, context, approver, { action: "REVOKED", decisionCode: "REVOKED", grantId: grant.id, requestId: grant.requestId, targetMembershipId: grant.membershipId });
    return { revoked: true, membershipId: grant.membershipId, grantId: grant.id };
  }, { isolationLevel: "Serializable" });
  await queuePrivacyEvent({ schoolId: context.schoolId, membershipId: result.membershipId, kind: "CONTACT_ACCESS_REVOKED", sourceId: result.grantId, eventKey: result.grantId });
  return { revoked: true };
}

// Switching off is a persistent deny plus revocation, never a reversible pause.
export async function setStaffContactAccess(value: unknown) {
  const input = z.object({ membershipId: id, enabled: z.boolean() }).strict().parse(value);
  const context = await authenticatedContext();
  return prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    const target = await tx.membership.findFirst({
      where: { schoolId: approver.schoolId, id: { equals: input.membershipId, not: approver.id }, isActive: true },
      select: { id: true, schoolId: true, userId: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true, customPermissionsEnabled: true, permissions: true, contactAccessRequestsEnabled: true },
    });
    if (!target || !isContactRequester(target)) throw new ApiError(404, "Eligible staff member not found.");
    if (input.enabled && !hasModuleAccess(target, "STUDENTS", "VIEW")) throw new ApiError(403, "Student directory access is required.");
    if (target.contactAccessRequestsEnabled === input.enabled) return { enabled: input.enabled };
    const now = new Date();
    const changed = await tx.membership.updateMany({ where: { id: target.id, schoolId: approver.schoolId, isActive: true, contactAccessRequestsEnabled: target.contactAccessRequestsEnabled }, data: { contactAccessRequestsEnabled: input.enabled, authorizationVersion: { increment: 1 } } });
    if (changed.count !== 1) throw new ApiError(409, "Staff access changed. Refresh and retry.");
    if (!input.enabled) {
      const grants = await tx.contactAccessGrant.findMany({ where: { schoolId: approver.schoolId, membershipId: target.id, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, select: { id: true, requestId: true } });
      for (const grant of grants) {
        await tx.contactAccessGrant.update({ where: { id: grant.id }, data: { revokedAt: now, revokedBy: approver.id } });
        await audit(tx, context, approver, { action: "REVOKED", decisionCode: "STAFF_DISABLED", grantId: grant.id, requestId: grant.requestId, targetMembershipId: target.id });
      }
      const pending = await tx.contactAccessRequest.findMany({ where: { schoolId: approver.schoolId, membershipId: target.id, status: "PENDING" }, select: { id: true } });
      for (const request of pending) {
        const rejected = await tx.contactAccessRequest.updateMany({ where: { id: request.id, schoolId: approver.schoolId, status: "PENDING" }, data: { status: "REJECTED", resolvedAt: now, resolvedBy: approver.id } });
        if (rejected.count !== 1) throw new ApiError(409, "Request changed. Refresh and retry.");
        await audit(tx, context, approver, { action: "REJECTED", decisionCode: "STAFF_DISABLED", requestId: request.id, targetMembershipId: target.id });
      }
      await tx.contactRevealRequest.updateMany({ where: { schoolId: approver.schoolId, membershipId: target.id, status: { in: ["PENDING", "DELIVERED"] } }, data: { status: "REVOKED" } });
    }
    await audit(tx, context, approver, { action: input.enabled ? "STAFF_ENABLED" : "STAFF_DISABLED", decisionCode: input.enabled ? "REQUESTS_ENABLED" : "REQUESTS_DISABLED", targetMembershipId: target.id });
    return { enabled: input.enabled };
  }, { isolationLevel: "Serializable" });
}

// Development-only preview; old APIs must be secured before production rollout.
export async function revealLegacyContact(value: unknown) {
  const input = revealSchema.parse(value);
  const context = await authenticatedContext();
  const limit = await consumeRateLimit("contact-access-reveal", context.membershipId, 20, 60_000);
  const result = await prisma.$transaction(async tx => {
    const member = await freshMember(tx, context);
    if (!limit.allowed) {
      await audit(tx, context, member, { action: "DENIED", reason: input.reason, field: input.field, decisionCode: "DENIED_RATE_LIMIT" });
      return { ok: false as const, status: 429 };
    }
    const student = await tx.student.findFirst({
      where: { id: input.studentId, schoolId: member.schoolId },
      select: {
        id: true, schoolId: true, status: true,
        enrollments: { where: { schoolId: member.schoolId, active: true, academicYear: { schoolId: member.schoolId, active: true }, class: { schoolId: member.schoolId, active: true }, section: { active: true, class: { schoolId: member.schoolId, active: true } } },
          select: { schoolId: true, active: true, academicYearId: true, classId: true, sectionId: true, section: { select: { classId: true } } } },
        encryptedData: { where: { schoolId: member.schoolId, category: "CONTACT" }, select: { id: true }, take: 1 },
      },
    });
    if (!student || student.status !== "ACTIVE") {
      await audit(tx, context, member, { action: "DENIED", reason: input.reason, field: input.field, decisionCode: "DENIED_STUDENT" });
      return { ok: false as const, status: 403 };
    }
    const [privacy, grant, teacher, rollout, emergencyHold] = await Promise.all([
      tx.schoolPrivacyPolicy.findUnique({ where: { schoolId: member.schoolId }, select: { mode: true } }),
      tx.contactAccessGrant.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, ...activeGrantWhere(new Date()), request: { status: "APPROVED" } }, orderBy: { approvedAt: "desc" } }),
      member.role === "TEACHER" ? tx.teacher.findFirst({ where: { schoolId: member.schoolId, clerkId: context.clerkUserId, active: true }, select: { id: true, studentDetailsAccess: true } }) : Promise.resolve(null),
      tx.schoolPrivacyRollout.findUnique({ where: { schoolId: member.schoolId }, select: { productionEnabled: true, state: true } }),
      tx.privacyRolloutEvent.findFirst({ where: { schoolId: member.schoolId, toState: "EMERGENCY_PROTECTION_HOLD" }, select: { id: true } }),
    ]);
    const [allocations, assignments] = teacher ? await Promise.all([
      tx.teacherAllocation.findMany({ where: { schoolId: member.schoolId, teacherId: teacher.id, active: true, academicYear: { schoolId: member.schoolId, active: true }, class: { schoolId: member.schoolId, active: true }, section: { active: true, class: { schoolId: member.schoolId, active: true } } }, select: { academicYearId: true, classId: true, sectionId: true, section: { select: { classId: true } } } }),
      tx.classTeacherAssignment.findMany({ where: { schoolId: member.schoolId, teacherId: teacher.id, active: true, academicYear: { schoolId: member.schoolId, active: true }, class: { schoolId: member.schoolId, active: true }, section: { active: true, class: { schoolId: member.schoolId, active: true } } }, select: { academicYearId: true, classId: true, sectionId: true, section: { select: { classId: true } } } }),
    ]) : [[], []];
    const currentEnrollments = student.enrollments.filter(e => e.section.classId === e.classId && student.status === "ACTIVE").map(e => ({ ...e, academicYearActive: true }));
    const teacherAssignments = [...allocations, ...assignments].filter(a => a.section.classId === a.classId);
    const decision = !canApproveContactAccess(member) && !hasModuleAccess(member, "STUDENTS", "VIEW") ? "DENIED_MODULE_ACCESS" : contactAccessDecision({ actor: member, studentSchoolId: student.schoolId, enrollments: currentEnrollments, assignments: teacherAssignments, activeTeacher: teacher?.studentDetailsAccess === true, grant, privacyMode: privacy?.mode ?? "STANDARD", privacyBoundaryActive: contactPrivacyBoundaryActive({ previewEnabled: false, privacyMode: privacy?.mode, productionEnabled: rollout?.productionEnabled, rolloutState: rollout?.state, emergencyHoldRecorded: emergencyHold !== null }), hasEncryptedContact: student.encryptedData.length > 0, now: new Date() });
    const enrollment = currentEnrollments.find(e => member.role === "TEACHER"
      ? teacherAssignments.some(a => a.academicYearId === e.academicYearId && a.classId === e.classId && a.sectionId === e.sectionId)
      : grant?.scope === "SELECTED" ? grant.classIds.includes(e.classId) || grant.sectionIds.includes(e.sectionId) : true);
    const event = { studentId: student.id, classId: enrollment?.classId, sectionId: enrollment?.sectionId, grantId: grant?.id, requestId: grant?.requestId, reason: input.reason, field: input.field };
    if (decision !== "ALLOWED") {
      await audit(tx, context, member, { ...event, action: "DENIED", decisionCode: decision });
      return { ok: false as const, status: 403 };
    }
    // Fixed allowlist; no arbitrary columns or whole-roster results. Read only
    // after policy success, and commit the event before returning any contact.
    const row = await tx.student.findFirst({ where: { id: student.id, schoolId: member.schoolId }, select: { phone: input.field === "phone", alternatePhone: input.field === "alternatePhone", fatherPhone: input.field === "fatherPhone", motherPhone: input.field === "motherPhone", guardianPhone: input.field === "guardianPhone" } });
    const phone = row?.[input.field];
    if (!phone) {
      await audit(tx, context, member, { ...event, action: "DENIED", decisionCode: "DENIED_NO_CONTACT" });
      return { ok: false as const, status: 404 };
    }
    // Round down to avoid extending a finite grant on integer-second clients.
    const hideAfterSeconds = canApproveContactAccess(member) || !grant?.expiresAt
      ? 30 : Math.min(30, Math.floor((grant.expiresAt.getTime() - Date.now()) / 1000));
    if (hideAfterSeconds < 1) {
      await audit(tx, context, member, { ...event, action: "DENIED", decisionCode: "DENIED_EXPIRED_OR_REVOKED" });
      return { ok: false as const, status: 403 };
    }
    await audit(tx, context, member, { ...event, action: "REVEALED", decisionCode: "ALLOWED" });
    return { ok: true as const, field: input.field, phone, hideAfterSeconds };
  }, { isolationLevel: "Serializable" });
  await maybeQueueContactAlert(context.schoolId, context.membershipId, result.ok ? "REVEALED" : "DENIED");
  if (!result.ok) throw new ApiError(result.status, result.status === 429 ? "Too many contact access attempts." : result.status === 404 ? "No number has been saved for this contact field. Ask the school office to add it." : "Contact unavailable or access denied.");
  return result;
}

export async function maybeQueueContactAlert(schoolId: string, membershipId: string, action: "REVEALED" | "DENIED") {
  const setting = await prisma.schoolPrivacyAlertSetting.findUnique({ where: { schoolId } });
  if (setting?.notificationEnabled === false) return;
  const threshold = action === "REVEALED" ? setting?.revealThresholdPerHour ?? 30 : setting?.deniedThresholdPerHour ?? 5;
  const count = await prisma.contactAccessEvent.count({ where: { schoolId, actorMembershipId: membershipId, action: action === "REVEALED" ? { in: ["REVEALED", "CONSUMED"] } : "DENIED", createdAt: { gte: new Date(Date.now() - 60 * 60_000) } } });
  if (count < threshold) return;
  const recipient = setting?.escalationMembershipId
    ? await prisma.membership.findFirst({ where: { id: setting.escalationMembershipId, schoolId, isActive: true }, select: { id: true } })
    : await prisma.membership.findFirst({ where: { schoolId, isActive: true, role: "SCHOOL_ADMIN", isPrivacyAuthority: true }, select: { id: true } });
  if (!recipient) return;
  const bucket = Math.floor(Date.now() / (60 * 60_000));
  await queuePrivacyEvent({ schoolId, membershipId: recipient.id, kind: action === "REVEALED" ? "UNUSUAL_REVEAL_ACTIVITY" : "SUSPICIOUS_ACCESS", sourceId: membershipId, eventKey: `${membershipId}:${bucket}` });
}

export async function updateContactAlertSettings(value: unknown) {
  const input = alertSettingsSchema.parse(value);
  const context = await authenticatedContext();
  return prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    if (input.escalationMembershipId) {
      const valid = await tx.membership.count({ where: { id: input.escalationMembershipId, schoolId: approver.schoolId, isActive: true, role: "SCHOOL_ADMIN" } });
      if (valid !== 1) throw new ApiError(400, "Escalation recipient must be an active school administrator.");
    }
    const setting = await tx.schoolPrivacyAlertSetting.upsert({ where: { schoolId: approver.schoolId }, create: { schoolId: approver.schoolId, ...input, updatedByUserId: approver.userId }, update: { ...input, updatedByUserId: approver.userId } });
    await audit(tx, context, approver, { action: "APPROVED", decisionCode: "ALERT_POLICY_UPDATED" });
    return setting;
  });
}

const staffPageSize = 50;
const staffQuerySchema = z.object({
  page: z.coerce.number().int().min(0).max(10000).default(0),
  search: z.string().trim().max(100).default(""),
}).strict();

export async function contactAccessWorkspace(query: unknown = {}) {
  const staffQuery = staffQuerySchema.parse(query);
  const context = await authenticatedContext();
  return prisma.$transaction(async tx => {
    const member = await freshMember(tx, context);
    const isPrincipal = canApproveContactAccess(member);
    if (!isPrincipal && (!isContactRequester(member) || !hasModuleAccess(member, "STUDENTS", "VIEW"))) throw new ApiError(403, "Contact access is unavailable.");
    const now = new Date();
    const where = { schoolId: member.schoolId, ...(isPrincipal ? {} : { membershipId: member.id }) };
    const terms = staffQuery.search.split(/\s+/).filter(Boolean);
    const staffWhere: Prisma.MembershipWhereInput = {
      schoolId: member.schoolId, isActive: true, id: { not: member.id },
      role: { in: ["TEACHER", "RECEPTIONIST", "ACCOUNTANT", "SCHOOL_ADMIN"] },
      AND: terms.map(term => ({
        OR: [
          { user: { firstName: { contains: term, mode: "insensitive" } } },
          { user: { lastName: { contains: term, mode: "insensitive" } } },
          { designation: { contains: term, mode: "insensitive" } },
          ...(["TEACHER", "RECEPTIONIST", "ACCOUNTANT", "SCHOOL_ADMIN"].filter(role => role.includes(term.toUpperCase())).map(role => ({ role: role as Role }))),
        ],
      })),
    };
    const [requests, grants, classes, events, bulk, denied, staffMembers, alertSetting] = await Promise.all([
      tx.contactAccessRequest.findMany({ where, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 50, select: { id: true, membershipId: true, purpose: true, scope: true, classIds: true, sectionIds: true, status: true, createdAt: true, requester: { select: { role: true, designation: true, user: { select: { firstName: true, lastName: true } } } } } }),
      tx.contactAccessGrant.findMany({ where, orderBy: { approvedAt: "desc" }, take: 100, select: { id: true, membershipId: true, scope: true, classIds: true, sectionIds: true, expiresAt: true, revokedAt: true, member: { select: { id: true, schoolId: true, isActive: true, isPrivacyAuthority: true, role: true, designation: true, customPermissionsEnabled: true, permissions: true, contactAccessRequestsEnabled: true, user: { select: { firstName: true, lastName: true } } } } } }),
      member.role === "TEACHER" ? Promise.resolve([]) : tx.class.findMany({ where: { schoolId: member.schoolId, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, sections: { where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } } } }),
      isPrincipal ? tx.contactAccessEvent.findMany({ where: { schoolId: member.schoolId }, orderBy: { createdAt: "desc" }, take: 100 }) : Promise.resolve([]),
      isPrincipal ? tx.contactAccessEvent.groupBy({ by: ["actorMembershipId"], where: { schoolId: member.schoolId, action: { in: ["REVEALED", "CONSUMED"] }, createdAt: { gte: new Date(now.getTime() - 3600000) } }, _count: { _all: true } }) : Promise.resolve([]),
      isPrincipal ? tx.contactAccessEvent.groupBy({ by: ["actorMembershipId"], where: { schoolId: member.schoolId, action: "DENIED", createdAt: { gte: new Date(now.getTime() - 3600000) } }, _count: { _all: true } }) : Promise.resolve([]),
      isPrincipal ? tx.membership.findMany({ where: staffWhere, orderBy: [{ role: "asc" }, { id: "asc" }], skip: staffQuery.page * staffPageSize, take: staffPageSize + 1, select: { id: true, schoolId: true, role: true, designation: true, isActive: true, isPrivacyAuthority: true, customPermissionsEnabled: true, permissions: true, contactAccessRequestsEnabled: true, user: { select: { firstName: true, lastName: true } } } }) : Promise.resolve([]),
      isPrincipal ? tx.schoolPrivacyAlertSetting.findUnique({ where: { schoolId: member.schoolId } }) : Promise.resolve(null),
    ]);
    const actorIds = [...new Set([...events.map(e => e.actorMembershipId), ...bulk.map(e => e.actorMembershipId), ...denied.map(e => e.actorMembershipId)])];
    const actors = isPrincipal ? await tx.membership.findMany({ where: { schoolId: member.schoolId, id: { in: actorIds } }, select: { id: true, designation: true, user: { select: { firstName: true, lastName: true } } } }) : [];
    const label = (u: { firstName: string | null; lastName: string | null }) => [u.firstName, u.lastName].filter(Boolean).join(" ") || "School staff";
    const actorName = (id: string) => { const actor = actors.find(a => a.id === id); return actor ? label(actor.user) : id; };
    const revealThreshold = alertSetting?.revealThresholdPerHour ?? 30;
    const deniedThreshold = alertSetting?.deniedThresholdPerHour ?? 5;
    return {
      enabled: true as const, isPrincipal, role: member.role, schoolId: member.schoolId, requestsEnabled: member.contactAccessRequestsEnabled,
      staffPage: { page: staffQuery.page, search: staffQuery.search, hasMore: isPrincipal && staffMembers.length > staffPageSize },
      staff: staffMembers.slice(0, staffPageSize).filter(isContactRequester).map(staff => ({ id: staff.id, name: label(staff.user), role: staff.role, enabled: staff.contactAccessRequestsEnabled, canRequest: hasModuleAccess(staff, "STUDENTS", "VIEW") })),
      requests: requests.map(({ requester, ...request }) => ({ ...request, name: label(requester.user), role: requester.role, designation: requester.designation })),
      grants: grants.map(({ member: staff, ...grant }) => ({ ...grant, name: label(staff.user), role: staff.role, state: grant.revokedAt ? "REVOKED" : (!staff.isActive || !staff.contactAccessRequestsEnabled || !isContactRequester(staff) || !hasModuleAccess(staff,"STUDENTS","VIEW") || !validContactScope(staff,grant)) ? "DISABLED" : grant.expiresAt !== null && grant.expiresAt <= now ? "EXPIRED" : "ACTIVE" })),
      classes,
      events: events.map(event => ({ ...event, actorName: actorName(event.actorMembershipId) })),
      alerts: [...bulk.filter(e => e._count._all >= revealThreshold).map(e => ({ actor: actorName(e.actorMembershipId), type: "BULK_REVEAL", count: e._count._all })), ...denied.filter(e => e._count._all >= deniedThreshold).map(e => ({ actor: actorName(e.actorMembershipId), type: "REPEATED_DENIAL", count: e._count._all }))],
      alertSetting: alertSetting ?? { revealThresholdPerHour: 30, deniedThresholdPerHour: 5, notificationEnabled: true, escalationMembershipId: null },
      refreshedAt: now,
    };
  }, { isolationLevel: "RepeatableRead" });
}
