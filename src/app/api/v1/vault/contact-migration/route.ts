import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { CONTACT_MIGRATION_FIELDS, contactMigrationPayload, contactMigrationPreviewEnabled, studentRefreshReviewMatches } from "@/features/privacy/contact-migration-core";
import { VAULT_ALGORITHM, VAULT_FORMAT_VERSION } from "@/features/privacy/vault-contract";
import { canOwnSchoolVault, requireRecentAuthentication } from "@/features/privacy/privacy-policy";
import { requireAuthorizedVaultDevice } from "@/features/privacy/vault.service";
import { PERMISSIONS } from "@/lib/access-control";
import { requirePermission } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

const contactSelect = {
  id: true, updatedAt: true,
  phone: true, alternatePhone: true, email: true, address: true,
  city: true, district: true, state: true, pincode: true, country: true,
  fatherPhone: true, fatherEmail: true, motherPhone: true, motherEmail: true,
  guardianPhone: true, doctorPhone: true,
} as const satisfies Prisma.StudentSelect;
const copySchema = z.object({
  studentId: z.string().min(1).max(100),
  sourceUpdatedAt: z.string().datetime(),
  id: z.string().uuid(),
  ciphertext: z.string().regex(/^[A-Za-z0-9_-]+$/).min(24).max(20000),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{16}$/),
  algorithm: z.literal(VAULT_ALGORITHM),
  formatVersion: z.literal(VAULT_FORMAT_VERSION),
  keyVersion: z.number().int().positive(),
}).strict();
const refreshSchema = copySchema.extend({ action: z.literal("refresh"), recordUpdatedAt: z.string().datetime() }).strict();
const reviewSchema = z.object({
  action: z.literal("review"),
  studentId: z.string().min(1).max(100),
  sourceUpdatedAt: z.string().datetime(),
  recordId: z.string().uuid(),
  recordUpdatedAt: z.string().datetime(),
  keyVersion: z.number().int().positive(),
  outcome: z.enum(["MATCH", "MISMATCH", "UNREADABLE"]),
}).strict();

function noStore(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

// Do not log exceptions from this endpoint: database errors can include
// plaintext select results or request data. No raw values go into audit metadata.
async function handle(callback: () => Promise<Response>) {
  try { return noStore(await callback()); }
  catch (error) {
    return noStore(error instanceof ApiError
      ? ApiResponse.error(error.message, error.status)
      : ApiResponse.error("Contact migration could not be completed. No plaintext was removed.", 500));
  }
}

async function authorize(request: Request) {
  if (!contactMigrationPreviewEnabled(process.env)) throw new ApiError(404, "Contact migration preview is unavailable.");
  const actor = await requirePermission(PERMISSIONS.STUDENT_PRIVATE_READ);
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Only the designated Principal can copy contacts.");
  await requireRecentAuthentication(actor);
  const device = await requireAuthorizedVaultDevice(actor, request.headers.get("x-vault-device-id"));
  return { actor, device };
}

async function activeKey(tx: Prisma.TransactionClient, schoolId: string, deviceId: string, userId: string) {
  const [vault, device, membership, event] = await Promise.all([
    tx.schoolVault.findUnique({ where: { schoolId }, select: { status: true, activeKeyVersion: true } }),
    tx.vaultDevice.findFirst({ where: { id: deviceId, schoolId, userId, status: "APPROVED", revokedAt: null }, select: { id: true } }),
    tx.membership.findFirst({ where: { schoolId, userId, isActive: true }, select: { role: true, designation: true, isActive: true, isPrivacyAuthority: true } }),
    tx.authenticationEvent.findFirst({ where: { schoolId, userId, expiresAt: { gt: new Date() } }, select: { id: true } }),
  ]);
  if (!device || !membership || !canOwnSchoolVault(membership) || !event) throw new ApiError(403, "Recent Principal and device authorization required.");
  if (vault?.status !== "ACTIVE") throw new ApiError(409, "Activate the Contact Vault first.");
  const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, version: true, status: true } });
  if (!key || key.status !== "ACTIVE") throw new ApiError(409, "Active Contact Vault key required.");
  if (await tx.vaultKeyVersion.findFirst({where:{schoolId,category:"CONTACT",status:"PENDING"},select:{id:true}})) throw new ApiError(409, "Finish or cancel pending key rotation before migration.");
  const [envelope, recoveryCount] = await Promise.all([
    tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId, deviceId, keyVersionId: key.id } }, select: { id: true } }),
    tx.vaultRecoveryEnvelope.count({ where: { schoolId, keyVersionId: key.id, verifiedAt: { not: null }, proofCommitment: { not: null } } }),
  ]);
  if (!envelope || recoveryCount < 2) throw new ApiError(409, "An authorized device and two independently committed recovery checks are required.");
  return key;
}

function scope(schoolId: string): Prisma.StudentWhereInput {
  // The staging branch contains a production clone. Only explicitly created
  // synthetic student fixtures may be selected for this preview.
  const fixtureIds = (process.env.SCHOOLDB_CONTACT_MIGRATION_FIXTURE_IDS ?? "").split(",").map(id => id.trim()).filter(Boolean);
  return { schoolId, id: { in: fixtureIds }, OR: CONTACT_MIGRATION_FIELDS.map(field => ({ [field]: { not: null } })) };
}

export async function GET(request: Request) {
  return handle(async () => {
    const { actor, device } = await authorize(request);
    const params = new URL(request.url).searchParams;
    const batch = params.get("batch") === "1";
    const review = params.get("batch") === "review";
    const after = params.get("after");
    if (after && after.length > 100) throw new ApiError(400, "Invalid review cursor.");
    const data = await prisma.$transaction(async tx => {
      const key = await activeKey(tx, actor.schoolId, device.id, actor.userId);
      const source = scope(actor.schoolId);
      const refreshId=params.get("refreshId");
      if(refreshId){
        if(refreshId.length>100)throw new ApiError(400,"Invalid fixture ID.");
        const student=await tx.student.findFirst({where:{AND:[source,{id:refreshId}]},select:{...contactSelect,encryptedData:{where:{category:"CONTACT"},select:{id:true,keyVersion:true,updatedAt:true,migrationReview:true}}}});
        const record=student?.encryptedData[0];
        if(!student||!record||record.keyVersion!==key.version||!studentRefreshReviewMatches({sourceUpdatedAt:student.updatedAt,recordUpdatedAt:record.updatedAt,keyVersion:record.keyVersion,review:record.migrationReview}))throw new ApiError(409,"Review this synthetic fixture first; only a current failed review can authorize refresh.");
        return {schoolId:actor.schoolId,keyVersion:key.version,studentId:student.id,recordId:record.id,sourceUpdatedAt:student.updatedAt.toISOString(),recordUpdatedAt:record.updatedAt.toISOString(),payload:contactMigrationPayload(student)};
      }
      const missing: Prisma.StudentWhereInput = { ...source, encryptedData: { none: { category: "CONTACT" } } };
      const [plaintextRecords, withoutEncryptedCopy, records] = await Promise.all([
        tx.student.count({ where: source }),
        tx.student.count({ where: missing }),
        batch ? tx.student.findMany({ where: missing, select: contactSelect, orderBy: { id: "asc" }, take: 10 }) : Promise.resolve([]),
      ]);
      const reviewRecords = review ? await tx.student.findMany({
        where: { AND: [source, { encryptedData: { some: { category: "CONTACT" } } }, ...(after ? [{ id: { gt: after } }] : [])] },
        select: { ...contactSelect, encryptedData: { where: { category: "CONTACT" }, select: { id: true, ciphertext: true, nonce: true, keyVersion: true, updatedAt: true } } },
        orderBy: { id: "asc" }, take: 11,
      }) : [];
      const reviewPage = reviewRecords.slice(0, 10);
      return {
        schoolId: actor.schoolId, keyVersion: key.version, plaintextRecords, withoutEncryptedCopy,
        reviewRecords: reviewPage.map(record => ({
          studentId: record.id, sourceUpdatedAt: record.updatedAt.toISOString(),
          payload: contactMigrationPayload(record), encrypted: record.encryptedData[0],
        })),
        nextReviewCursor: reviewRecords.length > 10 ? reviewPage[reviewPage.length - 1].id : null,
        existingCopyNeedsReview: plaintextRecords - withoutEncryptedCopy,
        records: records.map(record => ({ studentId: record.id, recordId: randomUUID(), sourceUpdatedAt: record.updatedAt.toISOString(), payload: contactMigrationPayload(record) })),
      };
    }, { isolationLevel: "Serializable" });
    return ApiResponse.success(data);
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const { actor, device } = await authorize(request);
    const body: unknown = await request.json();
    const review = reviewSchema.safeParse(body);
    if (review.success) {
      const input = review.data;
      const receipt = await prisma.$transaction(async tx => {
        const key = await activeKey(tx, actor.schoolId, device.id, actor.userId);
        const student = await tx.student.findFirst({ where: { AND: [scope(actor.schoolId), { id: input.studentId }] }, select: { updatedAt: true } });
        const record = await tx.encryptedStudentData.findUnique({ where: { schoolId_studentId_category: { schoolId: actor.schoolId, studentId: input.studentId, category: "CONTACT" } }, select: { id: true, updatedAt: true, keyVersion: true } });
        if (!student || student.updatedAt.toISOString() !== input.sourceUpdatedAt || !record || record.id !== input.recordId || record.updatedAt.toISOString() !== input.recordUpdatedAt || record.keyVersion !== input.keyVersion) {
          throw new ApiError(409, "Source or encrypted copy changed. Review again.");
        }
        if (input.outcome === "MATCH" && record.keyVersion !== key.version) throw new ApiError(409, "Only the active key version can be marked as a matching copy.");
        const reviewData = { sourceUpdatedAt: student.updatedAt, recordUpdatedAt: record.updatedAt, keyVersion: record.keyVersion, outcome: input.outcome, reviewedAt: new Date() };
        await tx.studentContactMigrationReview.upsert({
          where: { schoolId_recordId: { schoolId: actor.schoolId, recordId: record.id } },
          create: { schoolId: actor.schoolId, recordId: record.id, ...reviewData },
          update: reviewData,
        });
        return writeAuditLog(tx, { actor, module: "STUDENTS", action: "UPDATE", entityType: "CONTACT_MIGRATION_REVIEW", entityId: input.studentId, summary: "Recorded browser-reported contact copy review. Plaintext retained.", metadata: { outcome: input.outcome, sourceUpdatedAt: input.sourceUpdatedAt, recordId: record.id, recordUpdatedAt: input.recordUpdatedAt, keyVersion: record.keyVersion, deviceId: device.id } });
      }, { isolationLevel: "Serializable" });
      return ApiResponse.success({ receiptId: receipt.id });
    }
    const refresh=refreshSchema.safeParse(body);
    if(refresh.success){
      const {action,studentId,sourceUpdatedAt,recordUpdatedAt,...encrypted}=refresh.data;
      const saved=await prisma.$transaction(async tx=>{
        const key=await activeKey(tx,actor.schoolId,device.id,actor.userId);
        const student=await tx.student.findFirst({where:{AND:[scope(actor.schoolId),{id:studentId}]},select:{updatedAt:true}});
        const record=await tx.encryptedStudentData.findUnique({where:{schoolId_studentId_category:{schoolId:actor.schoolId,studentId,category:"CONTACT"}},select:{id:true,updatedAt:true,keyVersion:true,migrationReview:true}});
        if(!student||!record||record.id!==encrypted.id||student.updatedAt.toISOString()!==sourceUpdatedAt||record.updatedAt.toISOString()!==recordUpdatedAt||record.keyVersion!==key.version||encrypted.keyVersion!==key.version||!studentRefreshReviewMatches({sourceUpdatedAt:student.updatedAt,recordUpdatedAt:record.updatedAt,keyVersion:record.keyVersion,review:record.migrationReview}))throw new ApiError(409,"Current failed review and matching source/copy revisions required.");
        const result=await tx.encryptedStudentData.updateMany({where:{id:record.id,schoolId:actor.schoolId,studentId,category:"CONTACT",updatedAt:record.updatedAt,keyVersion:key.version},data:{ciphertext:encrypted.ciphertext,nonce:encrypted.nonce,algorithm:encrypted.algorithm,formatVersion:encrypted.formatVersion}});
        if(result.count!==1)throw new ApiError(409,"Encrypted copy changed. Review again.");
        await tx.studentContactMigrationReview.deleteMany({where:{schoolId:actor.schoolId,recordId:record.id}});
        const stored=await tx.encryptedStudentData.findUniqueOrThrow({where:{schoolId_studentId_category:{schoolId:actor.schoolId,studentId,category:"CONTACT"}},select:{id:true,ciphertext:true,nonce:true,keyVersion:true,updatedAt:true}});
        await writeAuditLog(tx,{actor,module:"STUDENTS",action:"UPDATE",entityType:"CONTACT_MIGRATION_COPY",entityId:studentId,summary:"Refreshed explicitly reviewed synthetic student copy; original contacts retained.",metadata:{action,keyVersion:key.version,previousRecordUpdatedAt:recordUpdatedAt}});
        return stored;
      },{isolationLevel:"Serializable"});
      return ApiResponse.success(saved);
    }
    const parsed = copySchema.safeParse(body);
    if (!parsed.success) throw new ApiError(400, "Invalid encrypted migration record.");
    const { studentId, sourceUpdatedAt, ...encrypted } = parsed.data;
    const result = await prisma.$transaction(async tx => {
      const key = await activeKey(tx, actor.schoolId, device.id, actor.userId);
      if (encrypted.keyVersion !== key.version) throw new ApiError(409, "Vault key changed. Reload before copying.");
      const student = await tx.student.findFirst({ where: { AND: [scope(actor.schoolId), { id: studentId }] }, select: { updatedAt: true } });
      if (!student || student.updatedAt.toISOString() !== sourceUpdatedAt) throw new ApiError(409, "Source record changed. Reload before copying.");
      const where = { schoolId: actor.schoolId, studentId, category: "CONTACT" as const };
      if (await tx.encryptedStudentData.findUnique({ where: { schoolId_studentId_category: where }, select: { id: true } })) throw new ApiError(409, "Encrypted copy already exists. Review it separately; it was not overwritten.");
      await tx.encryptedStudentData.create({ data: { ...where, ...encrypted } });
      const saved = await tx.encryptedStudentData.findUniqueOrThrow({ where: { schoolId_studentId_category: where }, select: { id: true, ciphertext: true, nonce: true, keyVersion: true, updatedAt: true } });
      await writeAuditLog(tx, { actor, module: "STUDENTS", action: "IMPORT", entityType: "CONTACT_MIGRATION_COPY", entityId: studentId, summary: "Created encrypted migration copy; plaintext retained.", metadata: { keyVersion: key.version } });
      return saved;
    }, { isolationLevel: "Serializable" });
    return ApiResponse.success(result);
  });
}
