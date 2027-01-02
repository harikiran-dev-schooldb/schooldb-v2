import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { writeAuditLog } from "@/lib/audit";
import { canOwnSchoolVault, requireRecentAuthentication } from "@/features/privacy/privacy-policy";
import { requireAuthorizedVaultDevice } from "@/features/privacy/vault.service";
import { revealContactResult } from "@/features/privacy/server-contact-transform";
import { moduleContactCopySchema, moduleContactRefreshSchema, moduleContactReviewSchema, moduleContactScopeSchema, moduleContactFields, moduleContactFixtureAllowed, moduleContactPayload, moduleContactPreviewEnabled, MODULE_CONTACT_SOURCE_COLUMNS, type ModuleContactType } from "@/features/privacy/module-contact-core";

async function handle(fn: () => Promise<Response>) {
  let response: Response;
  try { response = await fn(); }
  catch (error) { response = error instanceof ApiError ? ApiResponse.error(error.message, error.status) : ApiResponse.error("Module contact preview could not be completed. Plaintext retained.", 500); }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

async function authorize(request: Request) {
  if (!moduleContactPreviewEnabled(process.env)) throw new ApiError(404, "Module contact preview unavailable.");
  const actor = await requireMembership();
  if (!canOwnSchoolVault(actor)) throw new ApiError(403, "Designated Principal required.");
  await requireRecentAuthentication(actor);
  const device = await requireAuthorizedVaultDevice(actor, request.headers.get("x-vault-device-id"));
  return { actor, device };
}

async function activeKey(tx: Prisma.TransactionClient, schoolId: string, userId: string, deviceId: string) {
  const [vault, device, membership, event] = await Promise.all([
    tx.schoolVault.findUnique({ where: { schoolId }, select: { status: true, activeKeyVersion: true } }),
    tx.vaultDevice.findFirst({ where: { id: deviceId, schoolId, userId, status: "APPROVED", revokedAt: null }, select: { id: true } }),
    tx.membership.findFirst({ where: { schoolId, userId, isActive: true }, select: { role: true, designation: true, isActive: true, isPrivacyAuthority: true } }),
    tx.authenticationEvent.findFirst({ where: { schoolId, userId, expiresAt: { gt: new Date() } }, select: { id: true } }),
  ]);
  if (!device || !membership || !canOwnSchoolVault(membership) || !event) throw new ApiError(403, "Recent Principal and device authorization required.");
  if (vault?.status !== "ACTIVE") throw new ApiError(409, "Activate the Contact Vault first.");
  const key = await tx.vaultKeyVersion.findUnique({ where: { schoolId_category_version: { schoolId, category: "CONTACT", version: vault.activeKeyVersion } }, select: { id: true, version: true, status: true } });
  if (!key || key.status !== "ACTIVE") throw new ApiError(409, "Active key required.");
  if (await tx.vaultKeyVersion.findFirst({ where: { schoolId, category: "CONTACT", status: "PENDING" }, select: { id: true } })) throw new ApiError(409, "Finish or cancel the pending key rotation first.");
  const [envelope, recoveries] = await Promise.all([
    tx.vaultDeviceKeyEnvelope.findUnique({ where: { schoolId_deviceId_keyVersionId: { schoolId, deviceId, keyVersionId: key.id } }, select: { id: true } }),
    tx.vaultRecoveryEnvelope.count({ where: { schoolId, keyVersionId: key.id, verifiedAt: { not: null }, proofCommitment: { not: null } } }),
  ]);
  if (!envelope || recoveries < 2) throw new ApiError(409, "Verified recovery arrangements and device envelope required.");
  return key;
}

async function sourceRecord(tx: Prisma.TransactionClient, schoolId: string, type: ModuleContactType, sourceId: string) {
  if (!moduleContactFixtureAllowed(process.env, type, sourceId)) throw new ApiError(404, "Synthetic fixture not available.");
  const table = Prisma.raw('"' + type + '"');
  const fields = Prisma.join(moduleContactFields(type).map(field => Prisma.raw('"' + field + '"')));
  const [source] = await tx.$queryRaw<Array<Record<string, unknown> & { updatedAt: Date }>>(Prisma.sql`SELECT "updatedAt", ${fields} FROM ${table} WHERE "schoolId" = ${schoolId} AND id = ${sourceId}`);
  if (!source) throw new ApiError(404, "Synthetic fixture not found in this school.");
  return revealContactResult(type, source) as typeof source;
}

export async function GET(request: Request) {
  return handle(async () => {
    const { actor, device } = await authorize(request);
    const params = new URL(request.url).searchParams;
    if (params.get("batch") === "1") {
      const requested = moduleContactScopeSchema.shape.type.safeParse(params.get("type"));
      const after = params.get("after") ?? "";
      if (!requested.success || after.length > 100) throw new ApiError(400, "Invalid module batch cursor.");
      const type = requested.data;
      return ApiResponse.success(await prisma.$transaction(async tx => {
        const key = await activeKey(tx, actor.schoolId, actor.userId, device.id);
        const allowed = [...new Set((process.env.SCHOOLDB_MODULE_CONTACT_FIXTURES ?? "").split(",").map(value => value.trim()).filter(value => value.startsWith(type + ":")).map(value => value.slice(type.length + 1)).filter(id => id.length > 0 && id.length <= 100 && moduleContactFixtureAllowed(process.env, type, id)))];
        if (!allowed.length) return {schoolId:actor.schoolId,keyVersion:key.version,type,sourceIds:[],nextCursor:null};
        const table = Prisma.raw('"' + type + '"');
        const column = Prisma.raw('"' + MODULE_CONTACT_SOURCE_COLUMNS[type] + '"');
        const rows = await tx.$queryRaw<Array<{id:string}>>(Prisma.sql`
          SELECT s.id FROM ${table} s
          LEFT JOIN "EncryptedModuleContact" e ON e."schoolId"=s."schoolId" AND e.${column}=s.id
          WHERE s."schoolId"=${actor.schoolId} AND s.id IN (${Prisma.join(allowed)}) AND s.id > ${after}
          AND (e.id IS NULL OR (e."keyVersionId"=${key.id} AND e."sourceUpdatedAt"=s."updatedAt" AND e."formatVersion"=1 AND e."verifiedAt" IS NULL))
          ORDER BY s.id LIMIT 11
        `);
        const page = rows.slice(0,10);
        return {schoolId:actor.schoolId,keyVersion:key.version,type,sourceIds:page.map(row=>row.id),nextCursor:rows.length>10?page[page.length-1].id:null};
      },{isolationLevel:"Serializable"}));
    }
    const parsed = moduleContactScopeSchema.safeParse({ type: params.get("type"), sourceId: params.get("sourceId") });
    if (!parsed.success) throw new ApiError(400, "Invalid module fixture.");
    const { type, sourceId } = parsed.data;
    return ApiResponse.success(await prisma.$transaction(async tx => {
      const key = await activeKey(tx, actor.schoolId, actor.userId, device.id);
      const source = await sourceRecord(tx, actor.schoolId, type, sourceId);
      const copy = await tx.encryptedModuleContact.findFirst({ where: { schoolId: actor.schoolId, [MODULE_CONTACT_SOURCE_COLUMNS[type]]: sourceId } });
      if (copy && copy.keyVersionId !== key.id) throw new ApiError(409, "Copy is on a different key version.");
      return { schoolId: actor.schoolId, type, sourceId, recordId: copy?.id ?? randomUUID(), sourceUpdatedAt: source.updatedAt.toISOString(), keyVersion: key.version, payload: moduleContactPayload(type, source), copy };
    }, { isolationLevel: "Serializable" }));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const { actor, device } = await authorize(request);
    const value: unknown = await request.json();
    const review = moduleContactReviewSchema.safeParse(value);
    if (review.success) {
      const input = review.data;
      return ApiResponse.success(await prisma.$transaction(async tx => {
        const key = await activeKey(tx, actor.schoolId, actor.userId, device.id);
        const source = await sourceRecord(tx, actor.schoolId, input.type, input.sourceId);
        const copy = await tx.encryptedModuleContact.findFirst({ where: { id: input.id, schoolId: actor.schoolId, [MODULE_CONTACT_SOURCE_COLUMNS[input.type]]: input.sourceId, keyVersionId: key.id, updatedAt: new Date(input.recordUpdatedAt), sourceUpdatedAt: source.updatedAt, ciphertext: input.ciphertext, nonce: input.nonce } });
        if (!copy || key.version !== input.keyVersion || source.updatedAt.toISOString() !== input.sourceUpdatedAt) throw new ApiError(409, "Source or stored copy changed. Review again.");
        await tx.encryptedModuleContact.update({ where: { id: copy.id }, data: { verifiedAt: new Date() } });
        await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "MODULE_CONTACT_REVIEW", entityId: copy.id, summary: "Recorded browser-reported module contact readback. Plaintext retained.", metadata: { type: input.type, sourceUpdatedAt: input.sourceUpdatedAt, keyVersion: key.version } });
        return { verified: true };
      }, { isolationLevel: "Serializable" }));
    }
    const refresh = moduleContactRefreshSchema.safeParse(value);
    if (refresh.success) {
      const input = refresh.data;
      return ApiResponse.success(await prisma.$transaction(async tx => {
        const key = await activeKey(tx, actor.schoolId, actor.userId, device.id);
        const source = await sourceRecord(tx, actor.schoolId, input.type, input.sourceId);
        if (key.version !== input.keyVersion || source.updatedAt.toISOString() !== input.sourceUpdatedAt) throw new ApiError(409, "Source or key changed.");
        const existing = await tx.encryptedModuleContact.findFirst({ where: { id: input.id, schoolId: actor.schoolId, [MODULE_CONTACT_SOURCE_COLUMNS[input.type]]: input.sourceId, keyVersionId: key.id, formatVersion: 1, updatedAt: new Date(input.expectedRecordUpdatedAt) } });
        if (!existing || existing.sourceUpdatedAt.getTime() === source.updatedAt.getTime()) throw new ApiError(409, "Refresh requires a stale copy on the active key. Reload and review.");
        const changed = await tx.encryptedModuleContact.updateMany({
          where: { id: existing.id, schoolId: actor.schoolId, keyVersionId: key.id, updatedAt: existing.updatedAt, sourceUpdatedAt: existing.sourceUpdatedAt },
          data: { ciphertext: input.ciphertext, nonce: input.nonce, sourceUpdatedAt: source.updatedAt, verifiedAt: null },
        });
        if (changed.count !== 1) throw new ApiError(409, "Encrypted copy changed. Reload.");
        const saved = await tx.encryptedModuleContact.findUniqueOrThrow({ where: { id: existing.id } });
        await writeAuditLog(tx, { actor, module: "SYSTEM", action: "UPDATE", entityType: "MODULE_CONTACT_COPY", entityId: existing.id, summary: "Refreshed a stale synthetic module copy; plaintext retained and review required.", metadata: { type: input.type, keyVersion: key.version } });
        return saved;
      }, { isolationLevel: "Serializable" }));
    }
    const parsed = moduleContactCopySchema.safeParse(value);
    if (!parsed.success) throw new ApiError(400, "Invalid encrypted module contact.");
    const input = parsed.data;
    return ApiResponse.success(await prisma.$transaction(async tx => {
      const key = await activeKey(tx, actor.schoolId, actor.userId, device.id);
      const source = await sourceRecord(tx, actor.schoolId, input.type, input.sourceId);
      if (key.version !== input.keyVersion || source.updatedAt.toISOString() !== input.sourceUpdatedAt) throw new ApiError(409, "Source or key changed.");
      const existing = await tx.encryptedModuleContact.findFirst({ where: { schoolId: actor.schoolId, [MODULE_CONTACT_SOURCE_COLUMNS[input.type]]: input.sourceId } });
      if (existing) throw new ApiError(409, "Copy already exists; review it separately.");
      const copy = await tx.encryptedModuleContact.create({ data: { id: input.id, schoolId: actor.schoolId, keyVersionId: key.id, teacherId: input.type === "Teacher" ? input.sourceId : null, admissionApplicationId: input.type === "AdmissionApplication" ? input.sourceId : null, admissionEnquiryId: input.type === "AdmissionEnquiry" ? input.sourceId : null, transportVehicleId: input.type === "TransportVehicle" ? input.sourceId : null, studentHealthRecordId: input.type === "StudentHealthRecord" ? input.sourceId : null, pickupAuthorizationId: input.type === "PickupAuthorization" ? input.sourceId : null, visitorLogId: input.type === "VisitorLog" ? input.sourceId : null, supportTicketId: input.type === "SupportTicket" ? input.sourceId : null, whatsappRecipientId: input.type === "WhatsappRecipient" ? input.sourceId : null, ciphertext: input.ciphertext, nonce: input.nonce, formatVersion: input.formatVersion, sourceUpdatedAt: source.updatedAt } });
      await writeAuditLog(tx, { actor, module: "SYSTEM", action: "IMPORT", entityType: "MODULE_CONTACT_COPY", entityId: copy.id, summary: "Stored synthetic encrypted module contact copy; plaintext retained.", metadata: { type: input.type, keyVersion: key.version } });
      return copy;
    }, { isolationLevel: "Serializable" }));
  });
}
