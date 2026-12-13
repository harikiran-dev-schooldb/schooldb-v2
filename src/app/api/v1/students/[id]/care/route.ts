import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { requireTenant, requirePermission, requireTeacherFeatureAccess, requireTeacherStudent } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/access-control";
import { isRouteAllowed } from "@/lib/route-access";
import { hasModuleAccess } from "@/lib/staff-permissions";
import { ApiError } from "@/lib/errors";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { writeAuditLog } from "@/lib/audit";
import { canReviewStudentConcern, canSubmitStudentConcern, CONCERN_CATEGORIES, CONCERN_STATUSES } from "@/features/students/confidential-care-policy";

type Props = { params: Promise<{ id: string }> };
const createSchema = z.object({ category: z.enum(CONCERN_CATEGORIES), observation: z.string().trim().min(3).max(1000) }).strict();
const updateSchema = z.object({ concernId: z.string().min(1).max(100), status: z.enum(CONCERN_STATUSES), followUpDate: z.string().date().nullable(), actionNote: z.string().trim().min(3).max(1000) }).strict().refine(data => data.status !== "FOLLOW_UP" || data.followUpDate !== null, { message: "Follow-up date required" });

async function actorFor(id: string, review: boolean) {
  const actor = await requireTenant();
  if (!isRouteAllowed(actor.school, "students") || !hasModuleAccess(actor, "STUDENTS", "VIEW") || !canSubmitStudentConcern(actor) || (review && !canReviewStudentConcern(actor))) throw new ApiError(403, "Confidential student care access denied.");
  if (actor.role === "TEACHER") {
    await requireTeacherFeatureAccess("STUDENTS");
    await requireTeacherStudent(id);
  } else {
    await requirePermission(PERMISSIONS.STUDENT_PRIVATE_READ);
  }
  return actor;
}

export async function GET(_request: Request, { params }: Props) {
  return apiHandler(async () => {
    const { id } = await params;
    const actor = await actorFor(id, true);
    const rows = await runSerializableTransaction(async tx => {
      const student = await tx.student.findFirst({ where: { id, schoolId: actor.schoolId }, select: { id: true } });
      if (!student) throw new ApiError(404, "Student not found.");
      const concerns = await tx.confidentialStudentConcern.findMany({ where: { schoolId: actor.schoolId, studentId: id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 101, select: { id: true, category: true, observation: true, status: true, followUpDate: true, actionNote: true, createdAt: true, updatedAt: true } });
      await writeAuditLog(tx, { actor, module: "STUDENTS", action: "VIEW", entityType: "CONFIDENTIAL_STUDENT_CARE", entityId: id, summary: "Viewed confidential student care records." });
      return { concerns: concerns.slice(0, 100), hasMore: concerns.length > 100 };
    });
    return ApiResponse.success(rows);
  });
}

export async function POST(request: Request, { params }: Props) {
  return apiHandler(async () => {
    const { id } = await params;
    const actor = await actorFor(id, false);
    const input = createSchema.parse(await request.json());
    await runSerializableTransaction(async tx => {
      const student = await tx.student.findFirst({ where: { id, schoolId: actor.schoolId, status: "ACTIVE" }, select: { id: true } });
      if (!student) throw new ApiError(404, "Active student not found.");
      const row = await tx.confidentialStudentConcern.create({ data: { schoolId: actor.schoolId, studentId: id, category: input.category, observation: input.observation, reportedByUserId: actor.userId }, select: { id: true } });
      await writeAuditLog(tx, { actor, module: "STUDENTS", action: "CREATE", entityType: "CONFIDENTIAL_STUDENT_CARE", entityId: row.id, summary: "Submitted a confidential student concern." });
    });
    return ApiResponse.success(null, "Concern submitted privately.", 201);
  });
}

export async function PATCH(request: Request, { params }: Props) {
  return apiHandler(async () => {
    const { id } = await params;
    const actor = await actorFor(id, true);
    const input = updateSchema.parse(await request.json());
    await runSerializableTransaction(async tx => {
      const result = await tx.confidentialStudentConcern.updateMany({ where: { id: input.concernId, schoolId: actor.schoolId, studentId: id }, data: { status: input.status, followUpDate: input.followUpDate ? new Date(input.followUpDate + "T00:00:00Z") : null, actionNote: input.actionNote, reviewedByUserId: actor.userId } });
      if (result.count !== 1) throw new ApiError(404, "Concern not found.");
      await writeAuditLog(tx, { actor, module: "STUDENTS", action: "UPDATE", entityType: "CONFIDENTIAL_STUDENT_CARE", entityId: input.concernId, summary: "Updated confidential student care follow-up." });
    });
    return ApiResponse.success(null, "Follow-up updated.");
  });
}
