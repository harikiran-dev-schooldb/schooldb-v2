import { createHash } from "node:crypto";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { VAULT_ALGORITHM, VAULT_FORMAT_VERSION } from "@/features/privacy/vault-contract";
import { canOwnSchoolVault, requireRecentAuthentication } from "@/features/privacy/privacy-policy";
import { requireCurrentVaultDevice } from "@/features/privacy/vault-authorization";
import { requireAuthorizedVaultDevice } from "@/features/privacy/vault.service";
import { nextVaultRevision } from "@/features/privacy/vault-revision";
import { queuePrivacyEvent } from "@/features/notifications/privacy-events";
import { requireMembership } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { contactChangeAad, type ContactChangeBinding } from "./change-crypto";
import { authorizedEncryptedStudent } from "./delivery.service";
import { CONTACT_FIELDS, canApproveContactAccess } from "./policy";
import { authenticatedContactContext, freshContactMember } from "./service";

const id = z.string().min(1).max(128);
const base64url = z.string().regex(/^[A-Za-z0-9_-]+$/);
const envelopeSchema = z.object({ deviceId: id, wrappedKey: base64url.length(512), ciphertext: base64url.min(24).max(4000), nonce: base64url.length(16), bindingDigest: z.string().regex(/^[0-9a-f]{64}$/) }).strict();
const requestItemSchema = z.object({ id: z.uuid(), studentId: id, field: z.enum(CONTACT_FIELDS), operation: z.enum(["ADD","CORRECT","REPLACE","REMOVE"]), reason: z.string().trim().min(10).max(1000), expectedRecordUpdatedAt: z.iso.datetime(), envelopes: z.array(envelopeSchema).min(1).max(20) }).strict();
const requestBatchSchema = z.array(requestItemSchema).min(1).max(25).refine(items => new Set(items.map(item => item.id)).size === items.length, "Duplicate request IDs are not allowed.");
const encryptedRecordSchema = z.object({ id: z.uuid(), ciphertext: base64url.min(24).max(20000), nonce: base64url.length(16), algorithm: z.literal(VAULT_ALGORITHM), formatVersion: z.literal(VAULT_FORMAT_VERSION), keyVersion: z.number().int().positive(), expectedUpdatedAt: z.iso.datetime() }).strict();
const decisionSchema = z.object({ requestId: z.uuid(), decisionReason: z.string().trim().min(10).max(1000) }).strict();
const approveSchema = decisionSchema.extend({ encrypted: encryptedRecordSchema }).strict();

function bindingDigest(binding: ContactChangeBinding) {
  return createHash("sha256").update(contactChangeAad(binding)).digest("hex");
}

async function principalDevices(tx: Prisma.TransactionClient, schoolId: string) {
  return tx.vaultDevice.findMany({ where: { schoolId, status: "APPROVED", revokedAt: null, user: { memberships: { some: { schoolId, isActive: true, role: "SCHOOL_ADMIN", designation: { equals: "Principal", mode: "insensitive" } } } } }, orderBy: { id: "asc" }, select: { id: true, publicKeyJwk: true, publicKeyFingerprint: true } });
}

export async function contactChangeBootstrap(studentId: string) {
  const context = await authenticatedContactContext();
  return prisma.$transaction(async tx => {
    const member = await freshContactMember(tx, context);
    const { encrypted } = await authorizedEncryptedStudent(tx, context, member, id.parse(studentId));
    const devices = await principalDevices(tx, member.schoolId);
    if (!devices.length) throw new ApiError(409, "No approved Principal Vault device is available for protected changes.");
    return { schoolId: member.schoolId, studentId, recordId: encrypted.id, keyVersion: encrypted.keyVersion, expectedRecordUpdatedAt: encrypted.updatedAt.toISOString(), devices };
  }, { isolationLevel: "RepeatableRead" });
}

export async function createContactChangeRequests(value: unknown) {
  const items = requestBatchSchema.parse(value);
  const context = await authenticatedContactContext();
  const limit = await consumeRateLimit("contact-change-request", context.membershipId, 25, 60 * 60_000);
  if (!limit.allowed) throw new ApiError(429, "Too many protected contact change requests.");
  const created = await prisma.$transaction(async tx => {
    const member = await freshContactMember(tx, context);
    const devices = await principalDevices(tx, member.schoolId);
    const deviceIds = devices.map(device => device.id);
    if (!deviceIds.length) throw new ApiError(409, "No approved Principal Vault device is available.");
    const results = [];
    for (const input of items) {
      const { encrypted } = await authorizedEncryptedStudent(tx, context, member, input.studentId);
      if (encrypted.updatedAt.toISOString() !== input.expectedRecordUpdatedAt) throw new ApiError(409, "Encrypted contact record changed. Reload before requesting a change.");
      const submittedIds = input.envelopes.map(envelope => envelope.deviceId).sort();
      if (new Set(submittedIds).size !== submittedIds.length || submittedIds.length !== deviceIds.length || submittedIds.some((value, index) => value !== deviceIds[index])) throw new ApiError(400, "Create an encrypted proposal for every approved Principal device.");
      for (const envelope of input.envelopes) {
        const binding: ContactChangeBinding = { requestId: input.id, schoolId: member.schoolId, studentId: input.studentId, field: input.field, operation: input.operation, expectedRecordUpdatedAt: input.expectedRecordUpdatedAt, deviceId: envelope.deviceId };
        if (bindingDigest(binding) !== envelope.bindingDigest) throw new ApiError(400, "Encrypted proposal binding mismatch.");
      }
      const existing = await tx.contactChangeRequest.findFirst({ where: { schoolId: member.schoolId, studentId: input.studentId, field: input.field, status: "PENDING" }, select: { id: true } });
      if (existing) throw new ApiError(409, "A change request for this field is already pending.");
      const request = await tx.contactChangeRequest.create({ data: { id: input.id, schoolId: member.schoolId, studentId: input.studentId, field: input.field, operation: input.operation, reason: input.reason, expectedRecordUpdatedAt: new Date(input.expectedRecordUpdatedAt), makerMembershipId: member.id, envelopes: { create: input.envelopes.map(envelope => ({ schoolId: member.schoolId, ...envelope })) } }, select: { id: true } });
      results.push(request);
    }
    return { schoolId: member.schoolId, requests: results };
  }, { isolationLevel: "Serializable" });
  const principal = await prisma.membership.findFirst({ where: { schoolId: created.schoolId, isActive: true, role: "SCHOOL_ADMIN", designation: { equals: "Principal", mode: "insensitive" } }, select: { id: true } });
  if (principal) for (const request of created.requests) await queuePrivacyEvent({ schoolId: created.schoolId, membershipId: principal.id, kind: "CONTACT_CHANGE_REQUESTED", sourceId: request.id, eventKey: request.id });
  return { requests: created.requests };
}

async function principalContext(deviceId: string | null) {
  const actor = await requireMembership();
  if (!canOwnSchoolVault(actor) || !canApproveContactAccess(actor)) throw new ApiError(403, "Designated Principal authorization required.");
  await requireRecentAuthentication(actor);
  const device = await requireAuthorizedVaultDevice(actor, deviceId);
  return { actor, device };
}

export async function pendingContactChanges(deviceId: string | null) {
  const { actor, device } = await principalContext(deviceId);
  return prisma.$transaction(async tx => {
    await requireCurrentVaultDevice(tx, actor, device.id);
  return tx.contactChangeRequest.findMany({ where: { schoolId: actor.schoolId, status: "PENDING", makerMembershipId: { not: actor.id }, envelopes: { some: { deviceId: device.id } } }, orderBy: { createdAt: "asc" }, take: 50, select: { id: true, studentId: true, field: true, operation: true, reason: true, expectedRecordUpdatedAt: true, createdAt: true, envelopes: { where: { deviceId: device.id }, select: { deviceId: true, wrappedKey: true, ciphertext: true, nonce: true, bindingDigest: true }, take: 1 }, student: { select: { encryptedData: { where: { category: "CONTACT" }, select: { id: true, ciphertext: true, nonce: true, keyVersion: true, updatedAt: true }, take: 1 } } } } });
  }, { isolationLevel: "Serializable" });
}

export async function approveContactChange(deviceId: string | null, value: unknown) {
  const input = approveSchema.parse(value);
  const { actor, device } = await principalContext(deviceId);
  const result = await prisma.$transaction(async tx => {
    await requireCurrentVaultDevice(tx, actor, device.id);
    const request = await tx.contactChangeRequest.findFirst({ where: { id: input.requestId, schoolId: actor.schoolId, status: "PENDING", makerMembershipId: { not: actor.id }, envelopes: { some: { deviceId: device.id } } } });
    if (!request) throw new ApiError(404, "Pending contact change request not found.");
    const vault = await tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } });
    if (!vault || vault.status !== "ACTIVE" || vault.activeKeyVersion !== input.encrypted.keyVersion) throw new ApiError(409, "Contact Vault key changed.");
    const record = await tx.encryptedStudentData.findUnique({ where: { schoolId_studentId_category: { schoolId: actor.schoolId, studentId: request.studentId, category: "CONTACT" } }, select: { id: true, updatedAt: true } });
    if (!record || record.id !== input.encrypted.id || record.updatedAt.toISOString() !== input.encrypted.expectedUpdatedAt || record.updatedAt.getTime() !== request.expectedRecordUpdatedAt.getTime()) throw new ApiError(409, "Encrypted contact record changed. Review the current value before deciding.");
    const changed = await tx.encryptedStudentData.updateMany({ where: { id: record.id, schoolId: actor.schoolId, studentId: request.studentId, category: "CONTACT", updatedAt: record.updatedAt }, data: { ciphertext: input.encrypted.ciphertext, nonce: input.encrypted.nonce, algorithm: input.encrypted.algorithm, formatVersion: input.encrypted.formatVersion, keyVersion: input.encrypted.keyVersion, updatedAt: nextVaultRevision(record.updatedAt) } });
    if (changed.count !== 1) throw new ApiError(409, "Encrypted contact record changed.");
    const decided = await tx.contactChangeRequest.updateMany({ where: { id: request.id, schoolId: actor.schoolId, status: "PENDING", makerMembershipId: { not: actor.id } }, data: { status: "APPROVED", checkerMembershipId: actor.id, decisionReason: input.decisionReason, decidedAt: new Date() } });
    if (decided.count !== 1) throw new ApiError(409, "Contact change request changed.");
    await writeAuditLog(tx, { actor, module: "STUDENTS", action: "UPDATE", entityType: "CONTACT_CHANGE_REQUEST", entityId: request.id, summary: "Approved and applied an encrypted contact field change.", metadata: { field: request.field, operation: request.operation, studentId: request.studentId } });
    return { requestId: request.id, makerMembershipId: request.makerMembershipId };
  }, { isolationLevel: "Serializable" });
  await queuePrivacyEvent({ schoolId: actor.schoolId, membershipId: result.makerMembershipId, kind: "CONTACT_CHANGE_APPROVED", sourceId: result.requestId, eventKey: `change:${result.requestId}` });
  return { approved: true };
}

export async function rejectContactChange(deviceId: string | null, value: unknown) {
  const input = decisionSchema.parse(value);
  const { actor, device } = await principalContext(deviceId);
  const result = await prisma.$transaction(async tx => {
    await requireCurrentVaultDevice(tx, actor, device.id);
    const request = await tx.contactChangeRequest.findFirst({ where: { id: input.requestId, schoolId: actor.schoolId, status: "PENDING", makerMembershipId: { not: actor.id }, envelopes: { some: { deviceId: device.id } } }, select: { id: true, makerMembershipId: true, field: true, operation: true } });
    if (!request) throw new ApiError(404, "Pending contact change request not found.");
    const changed = await tx.contactChangeRequest.updateMany({ where: { id: request.id, schoolId: actor.schoolId, status: "PENDING", makerMembershipId: { not: actor.id } }, data: { status: "REJECTED", checkerMembershipId: actor.id, decisionReason: input.decisionReason, decidedAt: new Date() } });
    if (changed.count !== 1) throw new ApiError(409, "Contact change request changed.");
    await writeAuditLog(tx, { actor, module: "STUDENTS", action: "UPDATE", entityType: "CONTACT_CHANGE_REQUEST", entityId: request.id, summary: "Rejected an encrypted contact field change request.", metadata: { field: request.field, operation: request.operation } });
    return request;
  }, { isolationLevel: "Serializable" });
  await queuePrivacyEvent({ schoolId: actor.schoolId, membershipId: result.makerMembershipId, kind: "CONTACT_CHANGE_REJECTED", sourceId: result.id, eventKey: `change:${result.id}` });
  return { rejected: true };
}
