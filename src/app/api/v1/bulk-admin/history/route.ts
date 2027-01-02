import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { writeAuditLog } from "@/lib/audit";
import { canAccessAdminImport } from "@/features/bulk/admin-import-access";
import { ApiError } from "@/lib/errors";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";

type ImportMetadata = { kind?: string; createdIds?: string[]; created?: number; rollbackAvailable?: boolean; snapshotAt?: string };

export async function GET() {
  return apiHandler(async () => {
    const member = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    const imports = await prisma.auditLog.findMany({
      where: { schoolId: member.schoolId, action: "IMPORT", module: "SYSTEM", metadata: { path: ["bulkAdmin"], equals: true } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, entityType: true, summary: true, metadata: true, actorName: true, createdAt: true },
    });
    const rollbacks = imports.length > 0
      ? await prisma.auditLog.findMany({
          where: {
            schoolId: member.schoolId,
            action: "DELETE",
            module: "SYSTEM",
            entityId: { in: imports.map((item) => item.id) },
            metadata: { path: ["bulkRollback"], equals: true },
          },
          select: { entityId: true },
        })
      : [];
    const rolledBack = new Set(rollbacks.map((r) => r.entityId));
    return ApiResponse.success(imports.filter(item=>canAccessAdminImport(member,item.entityType,false)).map((item) => ({ id:item.id, entityType:item.entityType, summary:item.summary, actorName:item.actorName, createdAt:item.createdAt, rollbackAvailable: !rolledBack.has(item.id) && item.entityType !== "expenses" && Boolean((item.metadata as ImportMetadata | null)?.rollbackAvailable) })));
  });
}

export async function DELETE(request: Request) {
  return apiHandler(async () => {
    const member = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]); const { auditId } = z.object({ auditId: z.string().min(1) }).parse(await request.json());
    const deleted=await prisma.$transaction(async tx=>{
      const [entry,prior]=await Promise.all([
        tx.auditLog.findFirst({where:{id:auditId,schoolId:member.schoolId,action:"IMPORT",module:"SYSTEM",metadata:{path:["bulkAdmin"],equals:true}}}),
        tx.auditLog.findFirst({where:{schoolId:member.schoolId,action:"DELETE",module:"SYSTEM",entityId:auditId,metadata:{path:["bulkRollback"],equals:true}}}),
      ]);
      if(!entry)throw new ApiError(404,"Import history item not found.");
      if(prior)throw new ApiError(409,"This import was already rolled back.");
      const metadata=entry.metadata as ImportMetadata|null;
      const kind=metadata?.kind??entry.entityType;
      if(kind!==entry.entityType||!canAccessAdminImport(member,kind,true))throw new ApiError(403,"Rollback is not enabled for this school.");
      if (kind === "expenses") throw new ApiError(409, "Financial history is retained. Request individual expense reversals instead.");
      const ids=metadata?.createdIds;
      if(!Array.isArray(ids)||!ids.length||ids.length>1000||ids.some(id=>typeof id!=="string"||!id)||new Set(ids).size!==ids.length||!metadata?.rollbackAvailable)throw new ApiError(409,"This import cannot be safely rolled back.");
      // Refuse the entire rollback if a record has since changed or disappeared.
      const snapshot=metadata.snapshotAt?new Date(metadata.snapshotAt):entry.createdAt;
      if(!Number.isFinite(snapshot.getTime()))throw new ApiError(409,"Import audit timestamp is invalid.");
      const where={id:{in:ids},schoolId:member.schoolId,updatedAt:{lte:snapshot}};
      if(kind==="inventory"&&await tx.inventoryMovement.count({where:{itemId:{in:ids}}})>0)throw new ApiError(409,"Imported assets have stock movements. Review them individually; nothing was removed.");
      let count=0;
      if(kind==="inventory")count=(await tx.inventoryItem.deleteMany({where})).count;
      if(kind==="calendar")count=(await tx.schoolCalendarEvent.deleteMany({where})).count;
      if(kind==="parent-links")count=(await tx.parentStudentLink.deleteMany({where})).count;
      if(kind==="salary-structures")count=(await tx.salaryStructure.deleteMany({where})).count;
      if(count!==ids.length)throw new ApiError(409,"Imported records have changed or are missing. Review them individually; nothing was removed.");
      await writeAuditLog(tx,{actor:member,module:"SYSTEM",action:"DELETE",entityType:kind,entityId:auditId,summary:`Rolled back ${count} records from bulk import.`,metadata:{importId:auditId,deleted:count,bulkRollback:true}});
      return count;
    },{isolationLevel:"Serializable",timeout:30_000});
    return ApiResponse.success({ deleted }, `${deleted} imported records removed.`);
  });
}
