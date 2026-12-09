import { prisma } from "@/lib/prisma";
import { safelyProvisionStudentLogin, safelyProvisionTeacherLogin, type LoginProvisionResult } from "./account-provisioning";
import { setStaffLoginEmail } from "./staff-email.service";
import { PROVISION_LEASE_MS, provisionOutcome } from "./account-provision-policy";
import type { AccountProvisionJob } from "@/generated/prisma/client";

async function provision(job: AccountProvisionJob): Promise<LoginProvisionResult> {
  const { schoolId, subjectId } = job;
  if (job.kind === "STUDENT") {
    const student = await prisma.student.findFirst({ where: { schoolId, id: subjectId }, select: { clerkId: true, status: true } });
    if (!student || student.status !== "ACTIVE") return { status: "SKIPPED", accounts: [], message: "Student is missing or inactive." };
    if (student.clerkId) return { status: "PROVISIONED", accounts: ["STUDENT"], message: "Existing Clerk identity preserved." };
    return safelyProvisionStudentLogin(subjectId, schoolId);
  }
  if (job.kind !== "TEACHER") return { status: "SKIPPED", accounts: [], message: "Unsupported account type." };
  const teacher = await prisma.teacher.findFirst({ where: { schoolId, id: subjectId }, select: { clerkId: true, active: true, email: true } });
  if (!teacher?.active) return { status: "SKIPPED", accounts: [], message: "Teacher is missing or inactive." };
  const result: LoginProvisionResult = teacher.clerkId
    ? { status: "PROVISIONED", accounts: ["TEACHER"], message: "Existing Clerk identity preserved." }
    : await safelyProvisionTeacherLogin(subjectId, schoolId);
  if (result.status !== "PROVISIONED" || !teacher.email || !job.requestedByUserId) return result;
  // Register only an unmanaged email; never overwrite an existing managed login address.
  const [actor, updated] = await Promise.all([
    prisma.membership.findFirst({ where: { schoolId, userId: job.requestedByUserId, isActive: true, role: { in: ["SUPER_ADMIN", "SCHOOL_ADMIN"] } }, include: { user: true } }),
    prisma.teacher.findFirst({ where: { schoolId, id: subjectId }, select: { clerkId: true, email: true } }),
  ]);
  if (!updated?.clerkId || !updated.email) return result;
  const membership = await prisma.membership.findFirst({ where: { schoolId, role: "TEACHER", user: { clerkUserId: updated.clerkId } }, select: { id: true, loginEmailManaged: true } });
  if (membership && !membership.loginEmailManaged) {
    if (!actor) return { status: "SKIPPED", accounts: [], message: "Clerk account ready; an active administrator must register the email." };
    await setStaffLoginEmail(actor, membership.id, updated.email);
  }
  return result;
}

export async function processAccountProvisioning(schoolId?: string) {
  const deadline = Date.now() + 35_000;
  let processed = 0;
  while (processed < 25 && Date.now() < deadline) {
    const now = new Date();
    const due = {
      ...(schoolId ? { schoolId } : {}),
      OR: [{ status: "PENDING", nextAttemptAt: { lte: now } }, { status: "RUNNING", leaseUntil: { lte: now } }],
    };
    const job = await prisma.accountProvisionJob.findFirst({ where: due, orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }] });
    if (!job) break;
    const leaseUntil = new Date(now.getTime() + PROVISION_LEASE_MS);
    const claimed = await prisma.accountProvisionJob.updateMany({ where: { id: job.id, ...due }, data: { status: "RUNNING", leaseUntil, attempts: { increment: 1 } } });
    if (!claimed.count) continue;
    let result: LoginProvisionResult;
    try {
      result = await provision(job);
    } catch (error) {
      console.error("ACCOUNT PROVISIONING FAILED", { jobId: job.id, error });
      result = { status: "FAILED", accounts: [], message: "Login setup could not complete. Retry or review account details." };
    }
    const outcome = provisionOutcome(result.status, job.attempts + 1, new Date());
    await prisma.$transaction(async (tx) => {
      const finished = await tx.accountProvisionJob.updateMany({
        where: { id: job.id, status: "RUNNING", leaseUntil },
        data: { ...outcome, leaseUntil: null, message: result.message },
      });
      if (finished.count) await tx.auditLog.create({
        data: { schoolId: job.schoolId, actorName: "Account Provisioning Engine", actorRole: "SYSTEM", module: "SYSTEM", action: "UPDATE", entityType: "ACCOUNT_PROVISIONING", entityId: job.subjectId, summary: result.message, metadata: { kind: job.kind, status: outcome.status, attempt: job.attempts + 1 } },
      });
    });
    processed++;
  }
  return { processed };
}

export async function accountProvisioningOverview(schoolId: string) {
  const [groups, attention, recent, missingStudents, missingTeachers] = await Promise.all([
    prisma.accountProvisionJob.groupBy({ by: ["status"], where: { schoolId }, _count: { _all: true } }),
    prisma.accountProvisionJob.findMany({ where: { schoolId, status: { in: ["FAILED", "BLOCKED"] } }, orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, kind: true, subjectId: true, status: true, attempts: true, message: true, updatedAt: true } }),
    prisma.accountProvisionJob.findMany({ where: { schoolId, status: { notIn: ["FAILED", "BLOCKED"] } }, orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, kind: true, subjectId: true, status: true, attempts: true, message: true, updatedAt: true } }),
    prisma.student.count({ where: { schoolId, status: "ACTIVE", clerkId: null } }),
    prisma.teacher.count({ where: { schoolId, active: true, clerkId: null } }),
  ]);
  const jobs = [...attention, ...recent].slice(0, 100);
  const studentIds = jobs.filter(j => j.kind === "STUDENT").map(j => j.subjectId);
  const teacherIds = jobs.filter(j => j.kind === "TEACHER").map(j => j.subjectId);
  const [students, teachers] = await Promise.all([
    prisma.student.findMany({ where: { schoolId, id: { in: studentIds } }, select: { id: true, admissionNo: true, fullName: true } }),
    prisma.teacher.findMany({ where: { schoolId, id: { in: teacherIds } }, select: { id: true, employeeId: true, fullName: true } }),
  ]);
  const labels = new Map([...students.map(s => [s.id, [s.admissionNo, s.fullName].filter(Boolean).join(" · ")] as const), ...teachers.map(t => [t.id, [t.employeeId, t.fullName].join(" · ")] as const)]);
  return { counts: Object.fromEntries(groups.map(g => [g.status, g._count._all])), missingStudents, missingTeachers, jobs: jobs.map(j => ({ ...j, label: labels.get(j.subjectId) ?? "Record unavailable" })) };
}

export async function queueMissingAccounts(schoolId: string, requestedByUserId: string) {
  // Explicit admin repair only: do not backfill old production records automatically.
  const existing = await prisma.accountProvisionJob.findMany({ where: { schoolId }, select: { kind: true, subjectId: true } });
  const [students, teachers] = await Promise.all([
    prisma.student.findMany({ where: { schoolId, status: "ACTIVE", clerkId: null, id: { notIn: existing.filter(j => j.kind === "STUDENT").map(j => j.subjectId) } }, select: { id: true }, take: 500, orderBy: { id: "asc" } }),
    prisma.teacher.findMany({ where: { schoolId, active: true, clerkId: null, id: { notIn: existing.filter(j => j.kind === "TEACHER").map(j => j.subjectId) } }, select: { id: true }, take: 500, orderBy: { id: "asc" } }),
  ]);
  const data = [...students.map(s => ({ schoolId, requestedByUserId, kind: "STUDENT", subjectId: s.id })), ...teachers.map(t => ({ schoolId, requestedByUserId, kind: "TEACHER", subjectId: t.id }))];
  return data.length ? prisma.accountProvisionJob.createMany({ data, skipDuplicates: true }) : { count: 0 };
}

export async function retryAccountProvisioning(schoolId: string, id: string, requestedByUserId: string) {
  return prisma.accountProvisionJob.updateMany({ where: { id, schoolId, status: { in: ["FAILED", "BLOCKED"] } }, data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date(), leaseUntil: null, requestedByUserId } });
}
