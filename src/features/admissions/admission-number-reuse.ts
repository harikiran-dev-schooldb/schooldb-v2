import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/errors";
import { freezeLegacyReceiptContext } from "@/features/fee-payments/receipt-context";

export async function checkCancelledAdmissionNumber(tx: Prisma.TransactionClient, schoolId: string, admissionNo: string) {
  const matches = await tx.student.findMany({ where: { schoolId, admissionNo: { equals: admissionNo, mode: "insensitive" } }, take: 2, select: { id: true, admissionNo: true, fullName: true, status: true, clerkId: true, archivedAdmissionNo: true } });
  if (matches.length !== 1) throw new ApiError(409, "Exactly one existing admission must match this number.");
  const student = matches[0];
  if (student.status !== "INACTIVE" || student.archivedAdmissionNo || student.clerkId) throw new ApiError(409, "The previous student must be explicitly cancelled and their login access closed.");
  const latest = await tx.studentActivity.findFirst({ where: { schoolId, studentId: student.id, type: "STATUS_CHANGED" }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true, sourceType: true, metadata: true, createdAt: true } });
  const meta = latest?.metadata;
  if (latest?.sourceType !== "ADMISSION_CANCELLATION" || !meta || typeof meta !== "object" || Array.isArray(meta) || meta.admissionNoAtCancellation !== student.admissionNo) throw new ApiError(409, "No matching current explicit admission cancellation was found.");
  const enrollments = await tx.studentEnrollment.findMany({ where: { schoolId, studentId: student.id }, select: { id: true, active: true }, take: 101 });
  if (enrollments.length > 100 || enrollments.some(row => row.active)) throw new ApiError(409, "Resolve all active or oversized enrollment history before reuse.");
  const enrollmentIds = enrollments.map(row => row.id);
  const [parents, activeFees, orders, upi, jobs] = await Promise.all([
    tx.parentStudentLink.count({ where: { schoolId, studentId: student.id, active: true } }),
    tx.studentFee.count({ where: { schoolId, studentEnrollmentId: { in: enrollmentIds }, active: true } }),
    tx.cashfreePaymentOrder.count({ where: { schoolId, studentEnrollmentId: { in: enrollmentIds }, feePaymentId: null, status: { in: ["CREATED","ACTIVE","REVIEW_REQUIRED"] } } }),
    tx.directUpiPaymentSubmission.count({ where: { schoolId, studentEnrollmentId: { in: enrollmentIds }, status: "PENDING" } }),
    tx.accountProvisionJob.count({ where: { schoolId, kind: "STUDENT", subjectId: student.id, status: { in: ["PENDING","RUNNING"] } } }),
  ]);
  if (parents || activeFees || orders || upi || jobs) throw new ApiError(409, "Resolve open parent access, fee assignments, payments and login provisioning before reusing the number.");
  return { student, enrollmentIds, cancellationId: latest.id, cancelledAt: latest.createdAt };
}

export async function archiveAdmissionForReuse(tx: Prisma.TransactionClient, input: { schoolId: string; admissionNo: string; expectedCancellationId: string; reason: string; actorUserId: string }) {
  const old = await checkCancelledAdmissionNumber(tx, input.schoolId, input.admissionNo);
  if (old.cancellationId !== input.expectedCancellationId) throw new ApiError(409, "The prior cancellation changed. Review the number again.");
  await freezeLegacyReceiptContext(tx, input.schoolId, old.enrollmentIds);
  const archivedNo = "ARCHIVED-" + old.student.id;
  const changed = await tx.student.updateMany({ where: { id: old.student.id, schoolId: input.schoolId, admissionNo: old.student.admissionNo, status: "INACTIVE", archivedAdmissionNo: null, clerkId: null }, data: { admissionNo: archivedNo, archivedAdmissionNo: old.student.admissionNo, admissionNumberReleasedAt: new Date(), username: null } });
  if (changed.count !== 1) throw new ApiError(409, "Previous admission changed. Review and retry.");
  await tx.studentActivity.create({ data: { schoolId: input.schoolId, studentId: old.student.id, type: "PROFILE_UPDATED", title: "Admission number released", sourceType: "ADMISSION_NUMBER_REUSE", sourceId: old.cancellationId, performedByUserId: input.actorUserId, metadata: { originalAdmissionNo: old.student.admissionNo, archivedNo, cancellationId: old.cancellationId, reason: input.reason } } });
  return { previousStudentId: old.student.id, originalAdmissionNo: old.student.admissionNo, cancellationId: old.cancellationId };
}
