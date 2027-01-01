import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { SCHOOL_CONTACT_INVENTORY } from "./contact-inventory-core";
import { MODULE_CONTACT_SOURCE_COLUMNS, type ModuleContactType } from "./module-contact-core";
import { migrationCoverage, migrationGate, type MigrationModule, type MigrationCounts } from "./migration-readiness-core";
import { accountMigrationReadiness } from "./privacy-policy";

export async function schoolMigrationReadiness(schoolId:string) {
  return prisma.$transaction(tx=>readMigrationReadiness(tx,schoolId),{isolationLevel:"RepeatableRead"});
}

export async function readMigrationReadiness(tx:Prisma.TransactionClient,schoolId:string) {
    const vault=await tx.schoolVault.findUnique({where:{schoolId}});
    const active=vault?.status==="ACTIVE"?await tx.vaultKeyVersion.findUnique({where:{schoolId_category_version:{schoolId,category:"CONTACT",version:vault.activeKeyVersion}}}):null;
    const activeId=active?.status==="ACTIVE"?active.id:null;
    const activeVersion=activeId?active!.version:null;
    const rows:MigrationModule[]=[];
    for(const entry of SCHOOL_CONTACT_INVENTORY){
      const table=Prisma.raw('"'+entry.table+'"');
      const present=Prisma.join(entry.fields.map(field=>Prisma.sql`s.${Prisma.raw('"'+field+'"')} IS NOT NULL`)," OR ");
      const student=entry.table==="Student";
      // Materialize tenant-scoped metadata before joining. This avoids repeated
      // cross-school outer-join scans as the shared database accumulates copies.
      const copies=student?Prisma.sql`WITH copies AS MATERIALIZED (
        SELECT id,"studentId","keyVersion","formatVersion",algorithm,"updatedAt" FROM "EncryptedStudentData" WHERE "schoolId"=${schoolId} AND category='CONTACT'
      ), reviews AS MATERIALIZED (
        SELECT id,"recordId","sourceUpdatedAt","recordUpdatedAt","keyVersion",outcome FROM "StudentContactMigrationReview" WHERE "schoolId"=${schoolId}
      )`:Prisma.sql`WITH copies AS MATERIALIZED (
        SELECT id,${Prisma.raw('"'+MODULE_CONTACT_SOURCE_COLUMNS[entry.table as ModuleContactType]+'"')},"keyVersionId","formatVersion","sourceUpdatedAt","verifiedAt" FROM "EncryptedModuleContact" WHERE "schoolId"=${schoolId}
      )`;
      const joins=student?Prisma.sql`LEFT JOIN copies e ON e."studentId"=s.id LEFT JOIN reviews r ON r."recordId"=e.id`
        :Prisma.sql`LEFT JOIN copies e ON e.${Prisma.raw('"'+MODULE_CONTACT_SOURCE_COLUMNS[entry.table as ModuleContactType]+'"')}=s.id`;
      const state=student?Prisma.sql`CASE WHEN e.id IS NULL THEN 'missing'
        WHEN ${activeVersion}::int IS NULL OR e."keyVersion" IS DISTINCT FROM ${activeVersion}::int OR e."formatVersion"<>1 OR e.algorithm<>'AES-256-GCM' THEN 'stale'
        WHEN r.id IS NULL THEN 'unverified'
        WHEN r."sourceUpdatedAt"<>s."updatedAt" OR r."recordUpdatedAt"<>e."updatedAt" OR r."keyVersion"<>e."keyVersion" THEN 'stale'
        WHEN r.outcome='MATCH' THEN 'matched' ELSE 'failed' END`
        :Prisma.sql`CASE WHEN e.id IS NULL THEN 'missing'
        WHEN ${activeId}::text IS NULL OR e."keyVersionId" IS DISTINCT FROM ${activeId}::text OR e."formatVersion"<>1 OR e."sourceUpdatedAt"<>s."updatedAt" THEN 'stale'
        WHEN e."verifiedAt" IS NULL THEN 'unverified' ELSE 'matched' END`;
      const [counts]=await tx.$queryRaw<MigrationCounts[]>(Prisma.sql`
        ${copies}
        SELECT count(*)::int AS total,
          count(*) FILTER (WHERE state='missing')::int AS missing,
          count(*) FILTER (WHERE state='stale')::int AS stale,
          count(*) FILTER (WHERE state='unverified')::int AS unverified,
          count(*) FILTER (WHERE state='failed')::int AS failed,
          count(*) FILTER (WHERE state='matched')::int AS matched
        FROM (SELECT ${state} AS state FROM ${table} s ${joins} WHERE s."schoolId"=${schoolId} AND (${present})) coverage
      `);
      rows.push({table:entry.table,label:entry.label,...counts});
    }
    const [verifiedRecoveries,approvedDevices,rotationPending,account]=await Promise.all([
      activeId?tx.vaultRecoveryEnvelope.count({where:{schoolId,keyVersionId:activeId,verifiedAt:{not:null},proofCommitment:{not:null}}}):0,
      activeId?tx.$queryRaw<Array<{count:number}>>`SELECT count(*)::int AS count FROM "VaultDevice" d JOIN "VaultDeviceKeyEnvelope" e ON e."schoolId"=d."schoolId" AND e."deviceId"=d.id JOIN "Membership" m ON m."schoolId"=d."schoolId" AND m."userId"=d."userId" WHERE d."schoolId"=${schoolId} AND e."keyVersionId"=${activeId} AND d.status='APPROVED' AND d."revokedAt" IS NULL AND m."isActive" AND m.role='SCHOOL_ADMIN' AND upper(trim(m.designation))='PRINCIPAL'`:[],
      tx.vaultKeyVersion.count({where:{schoolId,category:"CONTACT",status:"PENDING"}}),
      accountMigrationReadiness(schoolId,tx),
    ]);
    const coverage=migrationCoverage(rows);
    const gates={vaultActive:!!activeId,verifiedRecoveries,approvedDevices:approvedDevices[0]?.count??0,rotationPending:rotationPending>0,emailFallbackReady:account.readyToDisableMobileOtp};
    return {rows,coverage,gates,...migrationGate({coverage,...gates})};
}
