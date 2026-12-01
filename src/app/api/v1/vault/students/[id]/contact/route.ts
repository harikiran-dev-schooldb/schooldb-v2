import { randomUUID } from "node:crypto";
import { z } from "zod";

import { VAULT_ALGORITHM, VAULT_FORMAT_VERSION } from "@/features/privacy/vault-contract";
import { requireAuthorizedVaultDevice } from "@/features/privacy/vault.service";
import { apiHandler } from "@/lib/api";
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

async function context(request: Request, studentId: string) {
  const actor = await requirePermission(PERMISSIONS.STUDENT_PRIVATE_READ);
  await requireAuthorizedVaultDevice(actor, request.headers.get("x-vault-device-id"));
  const [student, vault] = await Promise.all([
    prisma.student.findFirst({ where: { id: studentId, schoolId: actor.schoolId, status: "ACTIVE" }, select: { id: true } }),
    prisma.schoolVault.findUnique({ where: { schoolId: actor.schoolId }, select: { status: true, activeKeyVersion: true } }),
  ]);
  if (!student) throw new ApiError(404, "Student not found in this school.");
  if (!vault || vault.status !== "ACTIVE") throw new ApiError(409, "The school vault is not active.");
  return { actor, vault };
}

function noStore(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request, { params }: Context) {
  return apiHandler(async () => {
    const studentId = (await params).id;
    const { actor, vault } = await context(request, studentId);
    const record = await prisma.encryptedStudentData.findUnique({ where: { schoolId_studentId_category: { schoolId: actor.schoolId, studentId, category: "CONTACT" } }, select: { id: true, ciphertext: true, nonce: true, algorithm: true, formatVersion: true, keyVersion: true, updatedAt: true } });
    return noStore(ApiResponse.success(record ?? { id: randomUUID(), ciphertext: null, nonce: null, algorithm: VAULT_ALGORITHM, formatVersion: VAULT_FORMAT_VERSION, keyVersion: vault.activeKeyVersion, updatedAt: null }));
  });
}

export async function PUT(request: Request, { params }: Context) {
  return apiHandler(async () => {
    const studentId = (await params).id;
    const { actor, vault } = await context(request, studentId);
    const input = encryptedInput.parse(await request.json());
    if (input.keyVersion !== vault.activeKeyVersion) throw new ApiError(409, "Encrypt with the current Contact Vault key version.");
    const { expectedUpdatedAt, ...encrypted } = input;
    const where = { schoolId: actor.schoolId, studentId, category: "CONTACT" as const };
    try {
      const saved = await prisma.$transaction(async (tx) => {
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
      });
      return noStore(ApiResponse.success(saved, "Encrypted contact information saved."));
    } catch (error) {
      if (safeDatabaseError(error)?.status === 409) throw new ApiError(409, "Encrypted record changed. Lock and unlock to reload before editing again.");
      throw error;
    }
  });
}
