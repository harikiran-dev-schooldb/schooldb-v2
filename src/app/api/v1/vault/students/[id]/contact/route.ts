import { randomUUID } from "node:crypto";
import { z } from "zod";

import { VAULT_ALGORITHM, VAULT_FORMAT_VERSION } from "@/features/privacy/vault-contract";
import { canOwnSchoolVault } from "@/features/privacy/privacy-policy";
import { requireAuthorizedVaultDevice } from "@/features/privacy/vault.service";
import type { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { writeAuditLog } from "@/lib/audit";
import { safeDatabaseError } from "@/lib/database-error";
import { nextVaultRevision } from "@/features/privacy/vault-revision";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

type Context = { params: Promise<{ id: string }> };
const encryptedInput = z.object({ id: z.string().uuid(), ciphertext: z.string().regex(/^[A-Za-z0-9_-]+$/).min(24).max(20000), nonce: z.string().regex(/^[A-Za-z0-9_-]{16}$/), algorithm: z.literal(VAULT_ALGORITHM), formatVersion: z.literal(VAULT_FORMAT_VERSION), keyVersion: z.number().int().positive(), expectedUpdatedAt: z.string().datetime().nullable() });

async function context(request: Request) {
  const actor = await requirePermission(PERMISSIONS.STUDENT_PRIVATE_READ);
  const device = await requireAuthorizedVaultDevice(actor, request.headers.get("x-vault-device-id"));
  return { actor, device };
}

// Recheck the exact membership, student, approved device and current key
// inside the same transaction as the encrypted record read or write.
async function activeContactKey(tx: Prisma.TransactionClient, actor: Awaited<ReturnType<typeof requirePermission>>, deviceId: string, studentId: string) {
  const [vault, device, membership, student] = await Promise.all([
    tx.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } }),
    tx.vaultDevice.findFirst({ where: { id: deviceId, schoolId: actor.schoolId, userId: actor.userId, status: "APPROVED", revokedAt: null }, select: { id: true } }),
    tx.membership.findFirst({ where: { id: actor.id, schoolId: actor.schoolId, userId: actor.userId, isActive: true }, select: { role: true, designation: true, isActive: true, isPrivacyAuthority: true } }),
    tx.student.findFirst({ where: { id: studentId, schoolId: actor.schoolId, status: "ACTIVE" }, select: { id: true } }),
  ]);
  if (!device || !membership || !canOwnSchoolVault(membership)) throw new ApiError(403, "Vault authorization changed.");
  if (!student) throw new ApiError(404, "Student not found in this school.");
  if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The school vault is not active.");
  const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId: actor.schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, status: true } });
  if (!key || key.status !== "ACTIVE" || !await tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId: actor.schoolId, deviceId: device.id, keyVersionId: key.id } }, select: { id: true } })) throw new ApiError(403, "Active key authorization required.");
  return vault.activeKeyVersion;
}

async function handleContact(fn: () => Promise<Response>) {
  try { return await fn(); }
  catch (error) {
    // Do not log raw request payloads, ciphertext or database errors.
    if (error instanceof ApiError) return noStore(ApiResponse.error(error.message, error.status));
    if (error instanceof z.ZodError || error instanceof SyntaxError) return noStore(ApiResponse.error("Invalid encrypted contact request.", 400));
    if (safeDatabaseError(error)?.status === 409) return noStore(ApiResponse.error("Vault state changed. Lock and unlock to retry.", 409));
    return noStore(ApiResponse.error("Encrypted contact operation could not be completed.", 503));
  }
}

function noStore(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request, { params }: Context) {
  return handleContact(async () => {
    const studentId = (await params).id;
    const { actor, device } = await context(request);
    const result = await prisma.$transaction(async tx => {
      const keyVersion = await activeContactKey(tx, actor, device.id, studentId);
      const record = await tx.encryptedStudentData.findUnique({ where: { schoolId_studentId_category: { schoolId: actor.schoolId, studentId, category: "CONTACT" } }, select: { id: true, ciphertext: true, nonce: true, algorithm: true, formatVersion: true, keyVersion: true, updatedAt: true } });
      if (record && (record.keyVersion !== keyVersion || record.algorithm !== VAULT_ALGORITHM || record.formatVersion !== VAULT_FORMAT_VERSION)) throw new ApiError(409, "Encrypted contact format or key changed. Lock and unlock before retrying.");
      return record ?? { id: randomUUID(), ciphertext: null, nonce: null, algorithm: VAULT_ALGORITHM, formatVersion: VAULT_FORMAT_VERSION, keyVersion, updatedAt: null };
    }, { isolationLevel: "Serializable" });
    return noStore(ApiResponse.success(result));
  });
}

export async function PUT(request: Request, { params }: Context) {
  return handleContact(async () => {
    const studentId = (await params).id;
    const { actor, device } = await context(request);
    const input = encryptedInput.parse(await request.json());
    const { expectedUpdatedAt, ...encrypted } = input;
    const where = { schoolId: actor.schoolId, studentId, category: "CONTACT" as const };
    try {
      const saved = await prisma.$transaction(async (tx) => {
        // Re-read the active key inside the serializable write transaction.
        // A concurrent rotation reads the contact set and updates SchoolVault;
        // PostgreSQL rejects conflicting serializations rather than allowing an old-key insert.
        const keyVersion = await activeContactKey(tx, actor, device.id, studentId);
        if (keyVersion !== input.keyVersion) throw new ApiError(409, "Vault key changed. Lock and unlock before saving.");
        const existing = await tx.encryptedStudentData.findUnique({ where: { schoolId_studentId_category: where }, select: { id: true, updatedAt: true } });
        if (existing) {
          if (existing.id !== input.id || existing.updatedAt.toISOString() !== expectedUpdatedAt) {
            throw new ApiError(409, "Encrypted record changed. Lock and unlock to reload before editing again.");
          }
          const updatedAt = nextVaultRevision(existing.updatedAt);
          const changed = await tx.encryptedStudentData.updateMany({
            where: { ...where, id: existing.id, updatedAt: existing.updatedAt },
            data: { ciphertext: input.ciphertext, nonce: input.nonce, algorithm: input.algorithm, formatVersion: input.formatVersion, keyVersion: input.keyVersion, updatedAt },
          });
          if (changed.count !== 1) throw new ApiError(409, "Encrypted record changed. Lock and unlock to reload before editing again.");
        } else {
          if (expectedUpdatedAt !== null) throw new ApiError(409, "Encrypted record changed. Reload before editing.");
          await tx.encryptedStudentData.create({ data: { ...encrypted, ...where } });
        }
        const saved = await tx.encryptedStudentData.findUniqueOrThrow({ where: { schoolId_studentId_category: where }, select: { id: true, updatedAt: true } });
        await writeAuditLog(tx, { actor, module: "STUDENTS", action: existing ? "UPDATE" : "CREATE", entityType: "ENCRYPTED_STUDENT_CONTACT", entityId: studentId, summary: "Saved encrypted student contact information.", metadata: { keyVersion: input.keyVersion } });
        return saved;
      }, { isolationLevel: "Serializable" });
      return noStore(ApiResponse.success(saved, "Encrypted contact information saved."));
    } catch (error) {
      if (safeDatabaseError(error)?.status === 409) throw new ApiError(409, "Encrypted record changed. Lock and unlock to reload before editing again.");
      throw error;
    }
  });
}
