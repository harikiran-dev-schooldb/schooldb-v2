import type { Prisma } from "@/generated/prisma/client";

export type ReceiptIdentity = {
  admissionNo: string; studentName: string | null; className: string; sectionName: string; academicYearName: string;
};
export function receiptIdentity(value: unknown, fallback: ReceiptIdentity): ReceiptIdentity & { source: string } {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const row = value as Record<string, unknown>;
    if (typeof row.admissionNo === "string" && (row.studentName === null || typeof row.studentName === "string") && typeof row.className === "string" && typeof row.sectionName === "string" && typeof row.academicYearName === "string" && (row.source === "AT_ISSUE" || row.source === "BEFORE_CORRECTION")) {
      return { admissionNo: row.admissionNo, studentName: row.studentName, className: row.className, sectionName: row.sectionName, academicYearName: row.academicYearName, source: row.source };
    }
  }
  return { ...fallback, source: "CURRENT_PROFILE" };
}

/** Freeze legacy display context before changing a student's placement or number.
 * The database trigger fills the context and prevents later changes.
 * Receipt amounts, allocations, payment dates and provider identities are untouched.
 */
export async function freezeLegacyReceiptContext(tx: Prisma.TransactionClient, schoolId: string, enrollmentIds: string[]) {
  if (!enrollmentIds.length) return;
  for (const enrollmentId of enrollmentIds) {
    await tx.$executeRaw`UPDATE "FeePayment" SET "receiptContext"=schooldb_receipt_context("studentEnrollmentId","schoolId",'BEFORE_CORRECTION') WHERE "schoolId"=${schoolId} AND "studentEnrollmentId"=${enrollmentId} AND "receiptContext" IS NULL`;
  }
  const missing = await tx.$queryRaw<{ count: bigint }[]>`SELECT count(*) AS count FROM "FeePayment" WHERE "schoolId"=${schoolId} AND "studentEnrollmentId" IN (SELECT id FROM "StudentEnrollment" WHERE "schoolId"=${schoolId}) AND "receiptContext" IS NULL AND "studentEnrollmentId"=ANY(${enrollmentIds}::text[])`;
  if (Number(missing[0]?.count ?? 0) > 0) throw new Error("Receipt context could not be preserved.");
}
