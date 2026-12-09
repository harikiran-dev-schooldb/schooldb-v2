"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMembership } from "@/lib/auth";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { isRouteAllowed } from "@/lib/route-access";
import { ApiError } from "@/lib/errors";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { changeAdmissionStatus } from "@/features/admissions/admission.service";
import { ADMISSION_APPROVAL, canDecideApproval, isGovernanceAdmin } from "./policy";

async function governanceActor(schoolSlug: string) {
  const actor = await requireMembership(schoolSlug);
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN", "RECEPTIONIST"].includes(actor.role) ||
    !isRouteAllowed(actor.school, "admissions") || !hasModuleAccess(actor, "ADMISSIONS", "MANAGE")) throw new ApiError(403, "Admissions management access required.");
  return actor;
}
function actorName(actor: Awaited<ReturnType<typeof governanceActor>>) {
  return [actor.user.firstName, actor.user.lastName].filter(Boolean).join(" ") || actor.designation || "School staff";
}
function finish(schoolSlug: string, message: string, error = false): never {
  revalidatePath(`/${schoolSlug}/admissions`);
  redirect(`/${schoolSlug}/admissions/governance?${error ? "error" : "notice"}=${encodeURIComponent(message)}`);
}
function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof z.ZodError) return "Check the form and try again.";
  console.error("Governance action failed");
  return "Unable to complete the action. Refresh the inbox before retrying.";
}

export async function saveGovernancePolicy(schoolSlug: string, form: FormData) {
  try {
    const actor = await governanceActor(schoolSlug);
    if (!isGovernanceAdmin(actor.role)) throw new ApiError(403, "Administrator required.");
    const input = z.object({ enabled: z.boolean(), checkerUserId: z.string().max(128), dueHours: z.coerce.number().int().min(1).max(168) }).parse({
      enabled: form.get("enabled") === "on", checkerUserId: form.get("checkerUserId"), dueHours: form.get("dueHours"),
    });
    const checkerUserId = input.checkerUserId || null;
    await runSerializableTransaction(async tx => {
      const fresh=await tx.membership.findFirst({where:{schoolId:actor.schoolId,userId:actor.userId,isActive:true,role:{in:["SUPER_ADMIN","SCHOOL_ADMIN"]}},include:{school:true}});
      if(!fresh||!isRouteAllowed(fresh.school,"admissions")||!hasModuleAccess(fresh,"ADMISSIONS","MANAGE"))throw new ApiError(403,"Administrator required.");
      const current = await tx.governancePolicy.findUnique({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: ADMISSION_APPROVAL } } });
      if (await tx.governanceRequest.count({ where: { schoolId: actor.schoolId, kind: ADMISSION_APPROVAL, status: "PENDING" } })) throw new ApiError(409, "Resolve or cancel pending requests before changing the approval policy.");
      if (checkerUserId && !(await tx.membership.findFirst({ where: { schoolId: actor.schoolId, userId: checkerUserId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] } } }))) throw new ApiError(400, "Select an active school administrator.");
      if (input.enabled && !(await tx.membership.count({ where: { schoolId: actor.schoolId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] } } }))) throw new ApiError(400, "An active administrator is required.");
      const next = { enabled: input.enabled, checkerUserId, dueHours: input.dueHours };
      const policy = await tx.governancePolicy.upsert({ where: { schoolId_kind: { schoolId: actor.schoolId, kind: ADMISSION_APPROVAL } }, create: { schoolId: actor.schoolId, kind: ADMISSION_APPROVAL, ...next }, update: next });
      await writeAuditLog(tx, { actor, module: "ADMISSIONS", action: "UPDATE", entityType: "GOVERNANCE_POLICY", entityId: policy.id, summary: "Updated school admission approval policy.", metadata: { before: current ? { enabled: current.enabled, checkerUserId: current.checkerUserId, dueHours: current.dueHours } : null, after: next } });
    });
  } catch (error) { finish(schoolSlug, errorMessage(error), true); }
  finish(schoolSlug, "Approval policy saved.");
}

export async function decideGovernanceRequest(schoolSlug: string, form: FormData) {
  try {
    const actor = await governanceActor(schoolSlug);
    const input = z.object({ id: z.string().min(1).max(128), decision: z.enum(["APPROVED", "REJECTED", "CANCELLED"]), note: z.string().trim().min(1).max(500) }).parse({ id: form.get("id"), decision: form.get("decision"), note: form.get("note") });
    const request = await prisma.governanceRequest.findFirst({ where: { schoolId: actor.schoolId, id: input.id, kind: ADMISSION_APPROVAL, status: "PENDING" } });
    if (!request) throw new ApiError(404, "Pending request not found.");
    if (input.decision === "APPROVED") {
      if (!canDecideApproval({ actorUserId: actor.userId, actorRole: actor.role, ...request })) throw new ApiError(403, "Independent checker required.");
      await changeAdmissionStatus({ id: request.entityId, schoolId: actor.schoolId, status: "APPROVED", note: request.requestNote, changedBy: actorName(actor), actor, approvalRequestId: request.id, decisionNote: input.note });
    } else {
      await runSerializableTransaction(async tx => {
        const current = await tx.governanceRequest.findFirst({ where: { schoolId: actor.schoolId, id: request.id, status: "PENDING", kind: ADMISSION_APPROVAL } });
        if (!current) throw new ApiError(409, "Request is no longer pending.");
        const membership = await tx.membership.findFirst({ where: { schoolId: actor.schoolId, userId: actor.userId, isActive: true } });
        if (!membership || !hasModuleAccess(membership,"ADMISSIONS","MANAGE")) throw new ApiError(403, "Active admissions management membership required.");
        const allowed = input.decision === "CANCELLED"
          ? current.makerUserId === actor.userId || isGovernanceAdmin(membership.role)
          : canDecideApproval({ actorUserId: actor.userId, actorRole: membership.role, ...current });
        if (!allowed) throw new ApiError(403, "You cannot make this decision.");
        const result = await tx.governanceRequest.updateMany({ where: { schoolId: actor.schoolId, id: current.id, status: "PENDING" }, data: { status: input.decision, pendingKey: null, decisionUserId: actor.userId, decisionName: actorName(actor), decisionNote: input.note, decidedAt: new Date() } });
        if (result.count !== 1) throw new ApiError(409, "Request was already decided.");
        await writeAuditLog(tx, { actor, module: "ADMISSIONS", action: "UPDATE", entityType: "GOVERNANCE_REQUEST", entityId: current.id, summary: "Admission approval request " + input.decision.toLowerCase() + ".", metadata: { decision: input.decision, applicationId: current.entityId, makerUserId: current.makerUserId } });
      });
    }
  } catch (error) { finish(schoolSlug, errorMessage(error), true); }
  finish(schoolSlug, "Decision recorded.");
}
