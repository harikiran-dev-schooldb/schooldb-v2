import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { canOwnSchoolVault, requireRecentAuthentication } from "./privacy-policy";
import { requireAuthorizedVaultDevice } from "./vault.service";

type Db = Prisma.TransactionClient;
type Counts = {totalRecords:number;readyRecords:number;incompatibleRecords:number};
const recordSchema = z.object({id:z.string().uuid(),sourceUpdatedAt:z.string().datetime(),sourceKeyVersion:z.number().int().positive(),ciphertext:z.string().regex(/^[A-Za-z0-9_-]+$/).min(24).max(20000),nonce:z.string().regex(/^[A-Za-z0-9_-]{16}$/)}).strict();
const batch = <T extends z.ZodType<{id:string}>>(schema:T) => z.array(schema).min(1).max(25).refine(rows=>new Set(rows.map(row=>row.id)).size===rows.length);
const stageSchema = z.object({targetKeyVersion:z.number().int().positive(),records:batch(recordSchema)}).strict();
const confirmSchema = z.object({action:z.literal("confirm"),targetKeyVersion:z.number().int().positive(),records:batch(recordSchema.extend({stagedUpdatedAt:z.string().datetime()}))}).strict();

export async function moduleRotationCounts(db:Pick<Db,"$queryRaw">, schoolId:string, activeVersion:number, pendingId:string|null):Promise<Counts> {
  const [counts] = await db.$queryRaw<Counts[]>(Prisma.sql`
    SELECT COUNT(*)::int AS "totalRecords",
      COUNT(*) FILTER (WHERE k.version = ${activeVersion} AND k.status = 'ACTIVE' AND e."formatVersion" = 1 AND r."verifiedAt" IS NOT NULL)::int AS "readyRecords",
      COUNT(*) FILTER (WHERE k.version <> ${activeVersion} OR k.status <> 'ACTIVE' OR e."formatVersion" <> 1)::int AS "incompatibleRecords"
    FROM "EncryptedModuleContact" e
    JOIN "VaultKeyVersion" k ON k.id=e."keyVersionId" AND k."schoolId"=e."schoolId"
    LEFT JOIN "ModuleContactRotation" r ON r."schoolId"=e."schoolId" AND r."recordId"=e.id AND r."keyVersionId"=${pendingId} AND r."sourceUpdatedAt"=e."updatedAt" AND r."sourceKeyVersionId"=e."keyVersionId"
    WHERE e."schoolId"=${schoolId}
  `);
  return counts;
}

export async function activateModuleRotation(tx:Db, schoolId:string, activeId:string, pendingId:string) {
  return tx.$executeRaw(Prisma.sql`
    UPDATE "EncryptedModuleContact" e
    SET "ciphertext"=r."ciphertext", "nonce"=r."nonce", "keyVersionId"=${pendingId},
        "updatedAt"=GREATEST(CURRENT_TIMESTAMP,e."updatedAt"+INTERVAL '1 millisecond')
    FROM "ModuleContactRotation" r
    WHERE r."schoolId"=${schoolId} AND r."keyVersionId"=${pendingId}
      AND e."schoolId"=r."schoolId" AND e.id=r."recordId"
      AND e."keyVersionId"=${activeId} AND r."sourceKeyVersionId"=e."keyVersionId"
      AND e."updatedAt"=r."sourceUpdatedAt" AND r."verifiedAt" IS NOT NULL AND e."formatVersion"=1
  `);
}

async function authorize(actor:AuditActor, deviceId:string|null) {
  if (!canOwnSchoolVault(actor)) throw new ApiError(403,"Designated Principal required.");
  await requireRecentAuthentication(actor);
  return requireAuthorizedVaultDevice(actor,deviceId);
}
async function context(tx:Db, actor:AuditActor, deviceId:string, target?:number) {
  const schoolId=actor.schoolId;
  const [vault,member,device,event,pending]=await Promise.all([
    tx.schoolVault.findUnique({where:{schoolId}}),
    tx.membership.findFirst({where:{schoolId,userId:actor.userId,isActive:true},select:{role:true,designation:true}}),
    tx.vaultDevice.findFirst({where:{id:deviceId,schoolId,userId:actor.userId,status:"APPROVED",revokedAt:null}}),
    tx.authenticationEvent.findFirst({where:{schoolId,userId:actor.userId,expiresAt:{gt:new Date()}},select:{id:true}}),
    tx.vaultKeyVersion.findFirst({where:{schoolId,category:"CONTACT",status:"PENDING",...(target===undefined?{}:{version:target})},orderBy:{version:"desc"}}),
  ]);
  if(!member||!canOwnSchoolVault(member)||!device||!event)throw new ApiError(403,"Recent Principal device authorization required.");
  if(vault?.status!=="ACTIVE"||!pending)throw new ApiError(409,"No active module rotation.");
  const active=await tx.vaultKeyVersion.findUnique({where:{schoolId_category_version:{schoolId,category:"CONTACT",version:vault.activeKeyVersion}}});
  if(active?.status!=="ACTIVE")throw new ApiError(409,"Active key changed.");
  const envelopes=await tx.vaultDeviceKeyEnvelope.findMany({where:{schoolId,deviceId,keyVersionId:{in:[active.id,pending.id]}}});
  const pendingEnvelope=envelopes.find(e=>e.keyVersionId===pending.id);
  if(!pendingEnvelope||!envelopes.some(e=>e.keyVersionId===active.id))throw new ApiError(403,"Both key envelopes required.");
  return {schoolId,active,pending,pendingEnvelope};
}

export async function moduleRotationBatch(actor:AuditActor,deviceId:string|null) {
  const device=await authorize(actor,deviceId);
  return prisma.$transaction(async tx=>{
    const c=await context(tx,actor,device.id);
    const records=await tx.$queryRaw<Array<{id:string;teacherId:string|null;admissionApplicationId:string|null;admissionEnquiryId:string|null;transportVehicleId:string|null;studentHealthRecordId:string|null;pickupAuthorizationId:string|null;visitorLogId:string|null;supportTicketId:string|null;whatsappRecipientId:string|null;ciphertext:string;nonce:string;updatedAt:Date}>>(Prisma.sql`
      SELECT e.id,e."teacherId",e."admissionApplicationId",e."admissionEnquiryId",e."transportVehicleId",e."studentHealthRecordId",e."pickupAuthorizationId",e."visitorLogId",e."supportTicketId",e."whatsappRecipientId",e.ciphertext,e.nonce,e."updatedAt"
      FROM "EncryptedModuleContact" e WHERE e."schoolId"=${c.schoolId} AND e."keyVersionId"=${c.active.id} AND e."formatVersion"=1
      AND NOT EXISTS (SELECT 1 FROM "ModuleContactRotation" r WHERE r."schoolId"=e."schoolId" AND r."recordId"=e.id AND r."keyVersionId"=${c.pending.id} AND r."sourceKeyVersionId"=e."keyVersionId" AND r."sourceUpdatedAt"=e."updatedAt" AND r."verifiedAt" IS NOT NULL)
      ORDER BY e.id LIMIT 25
    `);
    return {schoolId:c.schoolId,activeKeyVersion:c.active.version,targetKeyVersion:c.pending.version,pendingWrappedKey:c.pendingEnvelope.wrappedKey,records:records.map(row=>({...row,updatedAt:row.updatedAt.toISOString()}))};
  },{isolationLevel:"Serializable"});
}

export async function stageModuleRotation(actor:AuditActor,deviceId:string|null,value:unknown) {
  const device=await authorize(actor,deviceId);
  const confirm=confirmSchema.safeParse(value);
  const input=confirm.success?confirm.data:stageSchema.parse(value);
  return prisma.$transaction(async tx=>{
    const c=await context(tx,actor,device.id,input.targetKeyVersion);
    const persisted=[];
    for(const record of input.records){
      const source=await tx.encryptedModuleContact.findFirst({where:{id:record.id,schoolId:c.schoolId,keyVersionId:c.active.id,formatVersion:1,updatedAt:new Date(record.sourceUpdatedAt)},select:{id:true}});
      if(!source||record.sourceKeyVersion!==c.active.version)throw new ApiError(409,"Module source changed.");
      const identity={schoolId:c.schoolId,keyVersionId:c.pending.id,recordId:record.id};
      if(confirm.success){
        const receipt=confirm.data.records.find(item=>item.id===record.id)!;
        const updated=await tx.moduleContactRotation.updateMany({where:{...identity,sourceKeyVersionId:c.active.id,sourceUpdatedAt:new Date(receipt.sourceUpdatedAt),updatedAt:new Date(receipt.stagedUpdatedAt),ciphertext:receipt.ciphertext,nonce:receipt.nonce},data:{verifiedAt:new Date()}});
        if(updated.count!==1)throw new ApiError(409,"Stored module rotation changed.");
      }else{
        const data={sourceKeyVersionId:c.active.id,sourceUpdatedAt:new Date(record.sourceUpdatedAt),ciphertext:record.ciphertext,nonce:record.nonce,verifiedAt:null};
        const saved=await tx.moduleContactRotation.upsert({where:{schoolId_keyVersionId_recordId:identity},create:{...identity,...data},update:data});
        persisted.push({id:saved.recordId,sourceKeyVersion:c.active.version,sourceUpdatedAt:saved.sourceUpdatedAt.toISOString(),ciphertext:saved.ciphertext,nonce:saved.nonce,stagedUpdatedAt:saved.updatedAt.toISOString()});
      }
    }
    await writeAuditLog(tx,{actor,module:"SYSTEM",action:"UPDATE",entityType:"VAULT_KEY_ROTATION",entityId:c.pending.id,summary:confirm.success?"Recorded browser module rotation readback.":"Staged module ciphertext rotation.",metadata:{recordCount:input.records.length,targetKeyVersion:c.pending.version}});
    return confirm.success?{confirmed:input.records.length}:{records:persisted};
  },{isolationLevel:"Serializable"});
}
