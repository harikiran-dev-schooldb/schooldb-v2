import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { requireMembership, requireTeacherFeatureAccess } from "@/lib/auth";
import { canApproveContactAccess, contactScopeDecision, CONTACT_FIELDS, VIEW_REASONS } from "./policy";
import { auditContactEvent, authenticatedContactContext, freshContactMember, maybeQueueContactAlert } from "./service";
import { vaultDevicePublicJwkSchema } from "@/features/privacy/vault-device-enrollment-core";
import { requireAuthorizedVaultDevice, validateDevicePublicKey } from "@/features/privacy/vault.service";
import { requireCurrentVaultDevice } from "@/features/privacy/vault-authorization";
import { canOwnSchoolVault, requireRecentAuthentication } from "@/features/privacy/privacy-policy";
import { contactDeliveryBindingDigest, type ContactDeliveryBinding } from "./delivery-crypto";

const id = z.string().min(1).max(128);
const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);
export const contactDeliveryRequestSchema = z.object({ studentId: id, field: z.enum(CONTACT_FIELDS), reason: z.enum(VIEW_REASONS), publicKeyJwk: vaultDevicePublicJwkSchema, publicKeyFingerprint: base64url.length(43) }).strict();
export const contactDeliverySubmitSchema = z.object({ requestId: id, keyVersion: z.number().int().positive(), wrappedKey: base64url.length(512), ciphertext: base64url.min(24).max(4000), nonce: base64url.length(16), bindingDigest: z.string().regex(/^[0-9a-f]{64}$/), expiresAt: z.iso.datetime() }).strict();

type Tx = Prisma.TransactionClient;
type Context = Awaited<ReturnType<typeof authenticatedContactContext>>;
type Member = Awaited<ReturnType<typeof freshContactMember>>;

const activeGrantWhere = (now: Date): Prisma.ContactAccessGrantWhereInput => ({ revokedAt: null, approvedAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], request: { status: "APPROVED" } });

export async function authorizedEncryptedStudent(tx: Tx, context: Context, member: Member, studentId: string) {
  const student = await tx.student.findFirst({ where: { id: studentId, schoolId: member.schoolId, status: "ACTIVE" }, select: {
    id: true, schoolId: true,
    enrollments: { where: { schoolId: member.schoolId, active: true, academicYear: { schoolId: member.schoolId, active: true }, class: { schoolId: member.schoolId, active: true }, section: { active: true, class: { schoolId: member.schoolId, active: true } } }, select: { schoolId: true, active: true, academicYearId: true, classId: true, sectionId: true, section: { select: { classId: true } } } },
    encryptedData: { where: { schoolId: member.schoolId, category: "CONTACT" }, select: { id: true, ciphertext: true, nonce: true, keyVersion: true, updatedAt: true }, take: 1 },
  } });
  if (!student || !student.encryptedData[0]) throw new ApiError(404, "An encrypted contact record is not available.");
  const grant = await tx.contactAccessGrant.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, ...activeGrantWhere(new Date()) }, orderBy: { approvedAt: "desc" } });
  const teacher = member.role === "TEACHER" ? await tx.teacher.findFirst({ where: { schoolId: member.schoolId, clerkId: context.clerkUserId, active: true }, select: { id: true, studentDetailsAccess: true } }) : null;
  if (member.role === "TEACHER") await requireTeacherFeatureAccess("STUDENTS");
  const [allocations, assignments] = teacher ? await Promise.all([
    tx.teacherAllocation.findMany({ where: { schoolId: member.schoolId, teacherId: teacher.id, active: true, academicYear: { active: true }, class: { active: true }, section: { active: true } }, select: { academicYearId: true, classId: true, sectionId: true } }),
    tx.classTeacherAssignment.findMany({ where: { schoolId: member.schoolId, teacherId: teacher.id, active: true, academicYear: { active: true }, class: { active: true }, section: { active: true } }, select: { academicYearId: true, classId: true, sectionId: true } }),
  ]) : [[], []];
  const enrollments = student.enrollments.filter(item => item.section.classId === item.classId).map(item => ({ ...item, academicYearActive: true }));
  const decision = !hasModuleAccess(member, "STUDENTS", "VIEW") ? "DENIED_MODULE_ACCESS" : contactScopeDecision({ actor: member, studentSchoolId: student.schoolId, enrollments, assignments: [...allocations, ...assignments], activeTeacher: teacher?.studentDetailsAccess === true, grant, now: new Date() });
  if (decision !== "ALLOWED" || !grant) throw new ApiError(403, "Contact unavailable or access denied.");
  return { student, grant, encrypted: student.encryptedData[0], enrollment: enrollments[0] };
}

export async function requestEncryptedContactDelivery(value: unknown) {
  const input = contactDeliveryRequestSchema.parse(value);
  validateDevicePublicKey(input.publicKeyJwk, input.publicKeyFingerprint);
  const context = await authenticatedContactContext();
  const limit = await consumeRateLimit("contact-delivery-request", context.membershipId, 10, 60_000);
  if (!limit.allowed) throw new ApiError(429, "Too many encrypted contact requests.");
  return prisma.$transaction(async tx => {
    const member = await freshContactMember(tx, context);
    const { student, grant, enrollment } = await authorizedEncryptedStudent(tx, context, member, input.studentId);
    const now = new Date();
    await tx.contactEncryptedDelivery.deleteMany({ where: { schoolId: member.schoolId, expiresAt: { lte: now } } });
    await tx.contactRevealRequest.updateMany({ where: { schoolId: member.schoolId, membershipId: member.id, status: "PENDING", expiresAt: { lte: now } }, data: { status: "EXPIRED" } });
    const existing = await tx.contactRevealRequest.findFirst({ where: { schoolId: member.schoolId, membershipId: member.id, studentId: student.id, field: input.field, status: "PENDING", expiresAt: { gt: now } }, select: { id: true } });
    if (existing) throw new ApiError(409, "A reveal request for this field is already pending.");
    const expiresAt = new Date(now.getTime() + 2 * 60_000);
    const request = await tx.contactRevealRequest.create({ data: { schoolId: member.schoolId, membershipId: member.id, grantId: grant.id, studentId: student.id, field: input.field, reason: input.reason, recipientSessionFingerprint: context.sessionFingerprint, recipientKeyFingerprint: input.publicKeyFingerprint, recipientPublicKeyJwk: input.publicKeyJwk, expiresAt } });
    await auditContactEvent(tx, context, member, { action: "DELIVERY_REQUESTED", decisionCode: "PENDING_PRINCIPAL_DELIVERY", studentId: student.id, classId: enrollment?.classId, sectionId: enrollment?.sectionId, requestId: request.id, grantId: grant.id, field: input.field, reason: input.reason });
    return { requestId: request.id, schoolId: member.schoolId, expiresAt };
  }, { isolationLevel: "Serializable" });
}

export async function pendingEncryptedContactDeliveries(deviceId: string | null) {
  const actor = await requireMembership();
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal may prepare encrypted contact delivery.");
  await requireRecentAuthentication(actor);
  const device = await requireAuthorizedVaultDevice(actor, deviceId);
  return prisma.$transaction(async tx => {
    await requireCurrentVaultDevice(tx, actor, device.id);
    const now = new Date();
    await tx.contactRevealRequest.updateMany({ where: { schoolId: actor.schoolId, status: "PENDING", expiresAt: { lte: now } }, data: { status: "EXPIRED" } });
    const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
    if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The Contact Vault is not active.");
    const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } });
    if (!key || key.status !== "ACTIVE") throw new ApiError(409, "The active Contact Vault key is unavailable.");
    const envelope = await tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: key.id } }, select: { id: true } });
    if (!envelope) throw new ApiError(403, "This Principal browser is not authorized for the active key.");
    const rows = await tx.contactRevealRequest.findMany({ where: { schoolId: actor.schoolId, status: "PENDING", expiresAt: { gt: now }, member: { isActive: true, contactAccessRequestsEnabled: true }, grant: { ...activeGrantWhere(now) } }, orderBy: { createdAt: "asc" }, take: 10, include: { member: { select: { role: true, user: { select: { firstName: true, lastName: true } } } }, grant: { select: { expiresAt: true } }, student: { select: { fullName: true, admissionNo: true, encryptedData: { where: { category: "CONTACT", keyVersion: vault.activeKeyVersion }, select: { id: true, ciphertext: true, nonce: true, keyVersion: true }, take: 1 } } } } });
    return rows.flatMap(row => {
      const encrypted = row.student.encryptedData[0];
      if (!encrypted) return [];
      const expiresAt = new Date(Math.min(now.getTime() + 30_000, row.expiresAt.getTime(), row.grant.expiresAt?.getTime() ?? Number.MAX_SAFE_INTEGER));
      const binding: ContactDeliveryBinding = { requestId: row.id, recipientMembershipId: row.membershipId, recipientSessionFingerprint: row.recipientSessionFingerprint, schoolId: row.schoolId, studentId: row.studentId, field: row.field, keyVersion: encrypted.keyVersion, expiresAt: expiresAt.toISOString() };
      return [{ requestId: row.id, requesterName: [row.member.user.firstName, row.member.user.lastName].filter(Boolean).join(" ") || "School staff", requesterRole: row.member.role, studentName: row.student.fullName || row.student.admissionNo, reason: row.reason, publicKeyJwk: vaultDevicePublicJwkSchema.parse(row.recipientPublicKeyJwk), binding, encrypted }];
    });
  }, { isolationLevel: "Serializable" });
}

export async function submitEncryptedContactDelivery(deviceId: string | null, value: unknown) {
  const input = contactDeliverySubmitSchema.parse(value);
  const actor = await requireMembership();
  if (!canApproveContactAccess(actor) || !canOwnSchoolVault(actor)) throw new ApiError(403, "Designated Principal authorization required.");
  await requireRecentAuthentication(actor);
  const device = await requireAuthorizedVaultDevice(actor, deviceId);
  return prisma.$transaction(async tx => {
    const authorized = await requireCurrentVaultDevice(tx, actor, device.id);
    if (authorized.keyVersion !== input.keyVersion) throw new ApiError(409, "Contact Vault key changed.");
    const now = new Date();
    const request = await tx.contactRevealRequest.findFirst({ where: { id: input.requestId, schoolId: actor.schoolId, status: "PENDING", expiresAt: { gt: now }, member: { isActive: true, contactAccessRequestsEnabled: true }, grant: { ...activeGrantWhere(now) } }, include: { student: { select: { encryptedData: { where: { category: "CONTACT" }, select: { keyVersion: true }, take: 1 } } } } });
    if (!request || request.student.encryptedData[0]?.keyVersion !== input.keyVersion) throw new ApiError(409, "Reveal request or Vault key changed.");
    const expiresAt = new Date(input.expiresAt);
    if (expiresAt <= now || expiresAt.getTime() - now.getTime() > 30_000 || expiresAt > request.expiresAt) throw new ApiError(400, "Encrypted delivery expiry must be within 30 seconds.");
    const binding: ContactDeliveryBinding = { requestId: request.id, recipientMembershipId: request.membershipId, recipientSessionFingerprint: request.recipientSessionFingerprint, schoolId: request.schoolId, studentId: request.studentId, field: request.field, keyVersion: input.keyVersion, expiresAt: input.expiresAt };
    if (await contactDeliveryBindingDigest(binding) !== input.bindingDigest) throw new ApiError(400, "Encrypted delivery binding did not match the request.");
    await tx.contactEncryptedDelivery.create({ data: { schoolId: actor.schoolId, requestId: request.id, keyVersion: input.keyVersion, wrappedKey: input.wrappedKey, ciphertext: input.ciphertext, nonce: input.nonce, bindingDigest: input.bindingDigest, expiresAt, deliveredBy: actor.id } });
    const changed = await tx.contactRevealRequest.updateMany({ where: { id: request.id, schoolId: actor.schoolId, status: "PENDING", deliveredAt: null }, data: { status: "DELIVERED", deliveredAt: now } });
    if (changed.count !== 1) throw new ApiError(409, "Reveal request changed.");
    const context = await authenticatedContactContext();
    const principal = await freshContactMember(tx, context);
    await auditContactEvent(tx, context, principal, { action: "DELIVERED", decisionCode: "RECIPIENT_ENCRYPTED", targetMembershipId: request.membershipId, studentId: request.studentId, requestId: request.id, grantId: request.grantId, field: request.field, reason: request.reason });
    return { delivered: true };
  }, { isolationLevel: "Serializable" });
}

export async function consumeEncryptedContactDelivery(requestId: string) {
  const targetId = id.parse(requestId);
  const context = await authenticatedContactContext();
  const result = await prisma.$transaction(async tx => {
    const member = await freshContactMember(tx, context);
    const request = await tx.contactRevealRequest.findFirst({ where: { id: targetId, schoolId: member.schoolId, membershipId: member.id, recipientSessionFingerprint: context.sessionFingerprint, status: "DELIVERED", consumedAt: null }, include: { delivery: true } });
    if (!request?.delivery || request.delivery.expiresAt <= new Date()) throw new ApiError(404, "Encrypted contact delivery is not available.");
    await authorizedEncryptedStudent(tx, context, member, request.studentId);
    const changed = await tx.contactRevealRequest.updateMany({ where: { id: request.id, schoolId: member.schoolId, membershipId: member.id, status: "DELIVERED", consumedAt: null }, data: { status: "CONSUMED", consumedAt: new Date() } });
    if (changed.count !== 1) throw new ApiError(409, "Encrypted contact delivery was already consumed.");
    await auditContactEvent(tx, context, member, { action: "CONSUMED", decisionCode: "ONE_TIME_DELIVERY", studentId: request.studentId, requestId: request.id, grantId: request.grantId, field: request.field, reason: request.reason });
    const binding: ContactDeliveryBinding = { requestId: request.id, recipientMembershipId: request.membershipId, recipientSessionFingerprint: request.recipientSessionFingerprint, schoolId: request.schoolId, studentId: request.studentId, field: request.field, keyVersion: request.delivery.keyVersion, expiresAt: request.delivery.expiresAt.toISOString() };
    // Preserve request/audit metadata, but remove the single-use encrypted payload.
    await tx.contactEncryptedDelivery.deleteMany({ where: { schoolId: member.schoolId, requestId: request.id } });
    return { binding, wrappedKey: request.delivery.wrappedKey, ciphertext: request.delivery.ciphertext, nonce: request.delivery.nonce, bindingDigest: request.delivery.bindingDigest };
  }, { isolationLevel: "Serializable" });
  await maybeQueueContactAlert(context.schoolId, context.membershipId, "REVEALED");
  return result;
}
