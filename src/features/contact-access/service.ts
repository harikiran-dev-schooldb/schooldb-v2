import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Prisma, Role } from "@/generated/prisma/client";
import { requireTenant } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { CONTACT_FIELDS, VIEW_REASONS, canApproveContactAccess, contactAccessDecision, isContactRequester, validContactScope, type ScopeSelection } from "./policy";

// Internal service only. Do not register endpoints until the legacy contact
// producers, package policy, client caching and integration gates are secured.
const id = z.string().min(1).max(128);
const scopeInput = {
  scope: z.enum(["ASSIGNED_CLASSES", "SELECTED", "SCHOOL_WIDE"]),
  classIds: z.array(id).max(100).default([]),
  sectionIds: z.array(id).max(300).default([]),
};
const requestSchema = z.object({ ...scopeInput, purpose: z.string().trim().min(3).max(500) }).strict();
const approveSchema = z.object({ ...scopeInput, expiresAt: z.iso.datetime({ offset: true }) }).strict();
const revealSchema = z.object({ studentId: id, field: z.enum(CONTACT_FIELDS), reason: z.enum(VIEW_REASONS) }).strict();
type Tx = Prisma.TransactionClient;
type Member = { id: string; schoolId: string; userId: string; role: Role; designation: string | null; isActive: boolean };
type Context = { schoolId: string; membershipId: string; userId: string; clerkUserId: string; sessionFingerprint: string; deviceFingerprint: string | null };

function digest(parts: readonly string[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

async function authenticatedContext(): Promise<Context> {
  const [membership, identity, requestHeaders] = await Promise.all([requireTenant(), auth(), headers()]);
  if (!identity.userId || !identity.sessionId || identity.userId !== membership.user.clerkUserId) {
    throw new ApiError(401, "An authenticated session is required.");
  }
  const agent = requestHeaders.get("user-agent");
  return {
    schoolId: membership.schoolId, membershipId: membership.id, userId: membership.userId, clerkUserId: identity.userId,
    sessionFingerprint: digest(["contact-session-v1", membership.schoolId, identity.sessionId]),
    // Browser/device hint, not proof of device identity or vault authorization.
    deviceFingerprint: agent ? digest(["contact-device-hint-v1", membership.schoolId, agent]) : null,
  };
}

async function freshMember(tx: Tx, context: Context): Promise<Member> {
  const member = await tx.membership.findFirst({
    where: { id: context.membershipId, schoolId: context.schoolId, userId: context.userId, isActive: true, user: { clerkUserId: context.clerkUserId } },
    select: { id: true, schoolId: true, userId: true, role: true, designation: true, isActive: true },
  });
  if (!member) throw new ApiError(403, "Active school membership required.");
  return member;
}

async function principal(tx: Tx, context: Context) {
  const member = await freshMember(tx, context);
  if (!canApproveContactAccess(member)) throw new ApiError(403, "Only the designated Principal may manage contact access.");
  const recent = await tx.authenticationEvent.findFirst({
    where: { schoolId: member.schoolId, userId: member.userId, expiresAt: { gt: new Date() } },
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

async function validateScope(tx: Tx, target: Member, selection: ScopeSelection) {
  if (!validContactScope(target, selection)) throw new ApiError(400, "Invalid contact access scope for this staff member.");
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
  return prisma.$transaction(async tx => {
    const member = await freshMember(tx, context);
    if (!isContactRequester(member)) throw new ApiError(403, "Contact access requests are for eligible school staff.");
    const scope = await validateScope(tx, member, input);
    const existing = await tx.contactAccessRequest.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, status: "PENDING" }, select: { id: true } });
    if (existing) throw new ApiError(409, "A contact access request is already pending.");
    const active = await tx.contactAccessGrant.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } });
    if (active) throw new ApiError(409, "An active grant already exists.");
    const request = await tx.contactAccessRequest.create({ data: { schoolId: member.schoolId, membershipId: member.id, purpose: input.purpose, ...scope } });
    await audit(tx, context, member, { action: "REQUESTED", decisionCode: "PENDING", requestId: request.id, targetMembershipId: member.id });
    return request;
  }, { isolationLevel: "Serializable" });
}

export async function approveContactAccess(requestId: string, value: unknown) {
  const targetId = id.parse(requestId);
  const input = approveSchema.parse(value);
  const context = await authenticatedContext();
  return prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    const request = await tx.contactAccessRequest.findFirst({
      where: { id: targetId, schoolId: approver.schoolId, status: "PENDING", membershipId: { not: approver.id } },
      include: { requester: { select: { id: true, schoolId: true, userId: true, role: true, designation: true, isActive: true } } },
    });
    if (!request) throw new ApiError(404, "Pending request not found.");
    const scope = await validateScope(tx, request.requester, input);
    const now = new Date();
    const expiresAt = new Date(input.expiresAt);
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= now || expiresAt.getTime() - now.getTime() > 365 * 24 * 60 * 60_000) {
      throw new ApiError(400, "Choose an expiry within the next 365 days.");
    }
    const changed = await tx.contactAccessRequest.updateMany({
      where: { id: request.id, schoolId: approver.schoolId, status: "PENDING" },
      data: { status: "APPROVED", resolvedAt: now, resolvedBy: approver.id },
    });
    if (changed.count !== 1) throw new ApiError(409, "Request changed. Refresh and retry.");
    const previous = await tx.contactAccessGrant.findMany({
      where: { schoolId: approver.schoolId, membershipId: request.membershipId, revokedAt: null, expiresAt: { gt: now } }, select: { id: true, requestId: true },
    });
    for (const old of previous) {
      await tx.contactAccessGrant.update({ where: { id: old.id }, data: { revokedAt: now, revokedBy: approver.id } });
      await audit(tx, context, approver, { action: "REVOKED", decisionCode: "SUPERSEDED", grantId: old.id, requestId: old.requestId, targetMembershipId: request.membershipId });
    }
    const grant = await tx.contactAccessGrant.create({ data: {
      schoolId: approver.schoolId, membershipId: request.membershipId, requestId: request.id, approvedBy: approver.id, approvedAt: now, expiresAt, ...scope,
    } });
    await audit(tx, context, approver, { action: "APPROVED", decisionCode: "APPROVED", requestId: request.id, grantId: grant.id, targetMembershipId: request.membershipId });
    return grant;
  }, { isolationLevel: "Serializable" });
}

export async function rejectContactAccess(requestId: string) {
  const targetId = id.parse(requestId);
  const context = await authenticatedContext();
  return prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    const request = await tx.contactAccessRequest.findFirst({ where: { id: targetId, schoolId: approver.schoolId, status: "PENDING", membershipId: { not: approver.id } }, select: { id: true, membershipId: true } });
    if (!request) throw new ApiError(404, "Pending request not found.");
    const changed = await tx.contactAccessRequest.updateMany({ where: { id: request.id, schoolId: approver.schoolId, status: "PENDING" }, data: { status: "REJECTED", resolvedAt: new Date(), resolvedBy: approver.id } });
    if (changed.count !== 1) throw new ApiError(409, "Request changed. Refresh and retry.");
    await audit(tx, context, approver, { action: "REJECTED", decisionCode: "REJECTED", requestId: request.id, targetMembershipId: request.membershipId });
    return { status: "REJECTED" as const };
  }, { isolationLevel: "Serializable" });
}

export async function revokeContactAccess(grantId: string) {
  const targetId = id.parse(grantId);
  const context = await authenticatedContext();
  return prisma.$transaction(async tx => {
    const approver = await principal(tx, context);
    const grant = await tx.contactAccessGrant.findFirst({ where: { id: targetId, schoolId: approver.schoolId, revokedAt: null }, select: { id: true, requestId: true, membershipId: true } });
    if (!grant) throw new ApiError(404, "Active grant not found.");
    const changed = await tx.contactAccessGrant.updateMany({ where: { id: grant.id, schoolId: approver.schoolId, revokedAt: null }, data: { revokedAt: new Date(), revokedBy: approver.id } });
    if (changed.count !== 1) throw new ApiError(409, "Grant changed. Refresh and retry.");
    await audit(tx, context, approver, { action: "REVOKED", decisionCode: "REVOKED", grantId: grant.id, requestId: grant.requestId, targetMembershipId: grant.membershipId });
    return { revoked: true };
  }, { isolationLevel: "Serializable" });
}

// Deliberately not routed: the old APIs must be secured before rollout.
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
    if (!student) {
      await audit(tx, context, member, { action: "DENIED", reason: input.reason, field: input.field, decisionCode: "DENIED_STUDENT" });
      return { ok: false as const, status: 403 };
    }
    const [privacy, grant, teacher] = await Promise.all([
      tx.schoolPrivacyPolicy.findUnique({ where: { schoolId: member.schoolId }, select: { mode: true } }),
      tx.contactAccessGrant.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, revokedAt: null, expiresAt: { gt: new Date() }, request: { status: "APPROVED" } }, orderBy: { approvedAt: "desc" } }),
      member.role === "TEACHER" ? tx.teacher.findFirst({ where: { schoolId: member.schoolId, clerkId: context.clerkUserId, active: true }, select: { id: true } }) : Promise.resolve(null),
    ]);
    const [allocations, assignments] = teacher ? await Promise.all([
      tx.teacherAllocation.findMany({ where: { schoolId: member.schoolId, teacherId: teacher.id, active: true, academicYear: { schoolId: member.schoolId, active: true }, class: { schoolId: member.schoolId, active: true }, section: { active: true, class: { schoolId: member.schoolId, active: true } } }, select: { academicYearId: true, classId: true, sectionId: true, section: { select: { classId: true } } } }),
      tx.classTeacherAssignment.findMany({ where: { schoolId: member.schoolId, teacherId: teacher.id, active: true, academicYear: { schoolId: member.schoolId, active: true }, class: { schoolId: member.schoolId, active: true }, section: { active: true, class: { schoolId: member.schoolId, active: true } } }, select: { academicYearId: true, classId: true, sectionId: true, section: { select: { classId: true } } } }),
    ]) : [[], []];
    const currentEnrollments = student.enrollments.filter(e => e.section.classId === e.classId && student.status === "ACTIVE").map(e => ({ ...e, academicYearActive: true }));
    const teacherAssignments = [...allocations, ...assignments].filter(a => a.section.classId === a.classId);
    const decision = contactAccessDecision({ actor: member, studentSchoolId: student.schoolId, enrollments: currentEnrollments, assignments: teacherAssignments, activeTeacher: Boolean(teacher), grant, privacyMode: privacy?.mode ?? "STANDARD", hasEncryptedContact: student.encryptedData.length > 0, now: new Date() });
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
    const row = await tx.student.findFirst({ where: { id: student.id, schoolId: member.schoolId }, select: { phone: true, alternatePhone: true, fatherPhone: true, motherPhone: true, guardianPhone: true } });
    const phone = row?.[input.field];
    if (!phone) {
      await audit(tx, context, member, { ...event, action: "DENIED", decisionCode: "DENIED_NO_CONTACT" });
      return { ok: false as const, status: 404 };
    }
    await audit(tx, context, member, { ...event, action: "REVEALED", decisionCode: "ALLOWED" });
    return { ok: true as const, field: input.field, phone, hideAfterSeconds: 30 };
  }, { isolationLevel: "Serializable" });
  if (!result.ok) throw new ApiError(result.status, result.status === 429 ? "Too many contact access attempts." : "Contact unavailable or access denied.");
  return result;
}
