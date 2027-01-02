import { Prisma } from "@/generated/prisma/client";
import { financeGovernance } from "@/features/finance-governance/service";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { ApiError } from "@/lib/errors";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import {
  notifyStaffAttendanceAbsent,
  notifyStaffAttendancePresentCorrection,
} from "@/features/notifications/events";
import {
  queueStaffAttendanceCorrectionWhatsappAlert,
  queueStaffAttendanceWhatsappAlert,
} from "@/features/whatsapp/service";
import { findPayrollEntryPayslip } from "./repository";

export async function getPayrollEntryPayslip(
  schoolId: string,
  entryId: string,
  teacherId?: string,
) {
  return findPayrollEntryPayslip(schoolId, entryId, teacherId);
}

const dateValue = z.string().date().transform((value) => new Date(`${value}T00:00:00.000Z`));
const optionalText = (max = 500) => z.string().trim().max(max).optional().transform((value) => value || null);
const moneyMap = z.record(z.string().trim().min(1).max(60), z.coerce.number().min(0).max(10_000_000)).default({});

function total(values: Record<string, number>) {
  return Object.values(values).reduce((sum, value) => sum.plus(value), new Prisma.Decimal(0)).toDecimalPlaces(2);
}

function code(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
}

async function teacherInSchool(schoolId: string, teacherId: string) {
  const teacher = await prisma.teacher.findFirst({ where: { id: teacherId, schoolId, active: true }, select: { id: true } });
  if (!teacher) throw new Error("Select an active staff member from this school.");
  return teacher;
}

const staffAttendanceStatus = z.enum([
  "PRESENT",
  "ABSENT",
  "HALF_DAY",
  "ON_LEAVE",
]);

const staffAttendanceRow = z.object({
  teacherId: z.string().min(1),
  status: staffAttendanceStatus,
});

async function sendStaffAbsenceNotifications(
  schoolId: string,
  userId: string,
  attendanceDate: Date,
  transitions: Array<{ teacherId: string; fullName: string; phone: string | null }>,
) {
  const results = await Promise.allSettled(
    transitions.flatMap((teacher) => [
      notifyStaffAttendanceAbsent({
        schoolId,
        teacherId: teacher.teacherId,
        attendanceDate,
        performedByUserId: userId,
      }),
      queueStaffAttendanceWhatsappAlert({
        schoolId,
        teacherId: teacher.teacherId,
        teacherName: teacher.fullName,
        phone: teacher.phone,
        attendanceDate,
      }),
    ]),
  );
  return {
    appCreated: results.filter((result, index) => index % 2 === 0 && result.status === "fulfilled" && Boolean(result.value)).length,
    whatsappQueued: results.filter((result, index) => index % 2 === 1 && result.status === "fulfilled" && Boolean(result.value)).length,
    skipped: results.filter((result) => result.status === "fulfilled" && !result.value).length,
    warnings: results.flatMap((result) => result.status === "rejected"
      ? [result.reason instanceof Error ? result.reason.message : "A notification could not be delivered."]
      : []),
  };
}

async function sendStaffPresentCorrectionNotifications(
  schoolId: string,
  attendanceDate: Date,
  transitions: Array<{ teacherId: string; fullName: string; phone: string | null }>,
) {
  const results = await Promise.allSettled(
    transitions.flatMap((teacher) => [
      notifyStaffAttendancePresentCorrection({
        schoolId,
        teacherId: teacher.teacherId,
        attendanceDate,
      }),
      queueStaffAttendanceCorrectionWhatsappAlert({
        schoolId,
        teacherId: teacher.teacherId,
        teacherName: teacher.fullName,
        phone: teacher.phone,
        attendanceDate,
      }),
    ]),
  );
  return {
    appCreated: results.filter((result, index) => index % 2 === 0 && result.status === "fulfilled" && Boolean(result.value)).length,
    whatsappQueued: results.filter((result, index) => index % 2 === 1 && result.status === "fulfilled" && Boolean(result.value)).length,
    skipped: results.filter((result) => result.status === "fulfilled" && !result.value).length,
    warnings: results.flatMap((result) => result.status === "rejected"
      ? [result.reason instanceof Error ? result.reason.message : "A correction notification could not be delivered."]
      : []),
  };
}

export async function saveStaffAttendance(schoolId: string, userId: string, value: unknown) {
  const input = z.object({
    date: dateValue,
    records: z.array(staffAttendanceRow).min(1).max(500),
  }).parse(value);
  const uniqueTeacherIds = new Set(input.records.map((record) => record.teacherId));
  if (uniqueTeacherIds.size !== input.records.length) {
    throw new Error("Each staff member can appear only once in an attendance save.");
  }

  const teachers = await prisma.teacher.findMany({
    where: { schoolId, active: true, id: { in: [...uniqueTeacherIds] } },
    select: { id: true, fullName: true, phone: true },
  });
  const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]));
  const missing = [...uniqueTeacherIds].filter((teacherId) => !teacherById.has(teacherId));
  if (missing.length) throw new Error("One or more selected staff members are no longer active.");

  const existing = await prisma.staffAttendance.findMany({
    where: { schoolId, date: input.date, teacherId: { in: [...uniqueTeacherIds] } },
    select: { teacherId: true, status: true },
  });
  const existingByTeacher = new Map(existing.map((record) => [record.teacherId, record.status]));

  await prisma.$transaction(input.records.map((record) => prisma.staffAttendance.upsert({
    where: { schoolId_teacherId_date: { schoolId, teacherId: record.teacherId, date: input.date } },
    update: { status: record.status, source: "MANUAL", recordedBy: userId },
    create: { schoolId, teacherId: record.teacherId, date: input.date, status: record.status, source: "MANUAL", recordedBy: userId },
  })));

  const newlyAbsent = input.records
    .filter((record) => record.status === "ABSENT" && existingByTeacher.get(record.teacherId) !== "ABSENT")
    .flatMap((record) => {
      const teacher = teacherById.get(record.teacherId);
      return teacher ? [{ teacherId: teacher.id, fullName: teacher.fullName, phone: teacher.phone }] : [];
    });
  const notifications = newlyAbsent.length
    ? await sendStaffAbsenceNotifications(schoolId, userId, input.date, newlyAbsent)
    : { appCreated: 0, whatsappQueued: 0, skipped: 0, warnings: [] as string[] };

  const correctedToPresent = input.records
    .filter((record) => record.status === "PRESENT" && existingByTeacher.get(record.teacherId) === "ABSENT")
    .flatMap((record) => {
      const teacher = teacherById.get(record.teacherId);
      return teacher ? [{ teacherId: teacher.id, fullName: teacher.fullName, phone: teacher.phone }] : [];
    });
  const correctionNotifications = correctedToPresent.length
    ? await sendStaffPresentCorrectionNotifications(schoolId, input.date, correctedToPresent)
    : { appCreated: 0, whatsappQueued: 0, skipped: 0, warnings: [] as string[] };

  return {
    saved: input.records.length,
    absent: newlyAbsent.length,
    correctedToPresent: correctedToPresent.length,
    notifications,
    correctionNotifications,
  };
}

async function studentInSchool(schoolId: string, studentId: string) {
  const student = await prisma.student.findFirst({ where: { id: studentId, schoolId, status: "ACTIVE" }, select: { id: true } });
  if (!student) throw new Error("Select an active student from this school.");
  return student;
}

export async function recordStaffAttendance(schoolId: string, userId: string, value: unknown) {
  const input = z.object({
    teacherId: z.string().min(1), date: dateValue,
    status: z.enum(["PRESENT", "ABSENT", "HALF_DAY", "ON_LEAVE"]),
    checkIn: optionalText(8), checkOut: optionalText(8), remarks: optionalText(),
    source: z.enum(["MANUAL", "BIOMETRIC", "IMPORT"]).default("MANUAL"), deviceRef: optionalText(120),
  }).parse(value);
  await teacherInSchool(schoolId, input.teacherId);
  const previous = await prisma.staffAttendance.findUnique({
    where: { schoolId_teacherId_date: { schoolId, teacherId: input.teacherId, date: input.date } },
    select: { status: true },
  });
  const saved = await prisma.staffAttendance.upsert({
    where: { schoolId_teacherId_date: { schoolId, teacherId: input.teacherId, date: input.date } },
    update: { ...input, recordedBy: userId },
    create: { schoolId, ...input, recordedBy: userId },
  });
  if (input.status === "ABSENT" && previous?.status !== "ABSENT") {
    const teacher = await prisma.teacher.findUnique({ where: { id: input.teacherId }, select: { fullName: true, phone: true } });
    if (teacher) await sendStaffAbsenceNotifications(schoolId, userId, input.date, [{ teacherId: input.teacherId, ...teacher }]);
  }
  if (input.status === "PRESENT" && previous?.status === "ABSENT") {
    const teacher = await prisma.teacher.findUnique({ where: { id: input.teacherId }, select: { fullName: true, phone: true } });
    if (teacher) await sendStaffPresentCorrectionNotifications(schoolId, input.date, [{ teacherId: input.teacherId, ...teacher }]);
  }
  return saved;
}

export async function importStaffAttendance(schoolId: string, userId: string, value: unknown) {
  const rows = z.array(z.object({
    employeeId: z.string().trim().min(1), date: z.string().date(),
    status: z.enum(["PRESENT", "ABSENT", "HALF_DAY", "ON_LEAVE"]),
    checkIn: optionalText(8), checkOut: optionalText(8), deviceRef: optionalText(120),
  })).min(1).max(3000).parse(value);
  const rowKeys = rows.map((row) => `${row.employeeId}:${row.date}`);
  if (new Set(rowKeys).size !== rowKeys.length) {
    throw new Error("The import contains duplicate employee/date rows.");
  }
  const teachers = await prisma.teacher.findMany({
    where: { schoolId, employeeId: { in: rows.map((row) => row.employeeId) }, active: true },
    select: { id: true, employeeId: true, fullName: true, phone: true },
  });
  const byEmployee = new Map(teachers.map((teacher) => [teacher.employeeId, teacher.id]));
  const missing = [...new Set(rows.filter((row) => !byEmployee.has(row.employeeId)).map((row) => row.employeeId))];
  if (missing.length) throw new Error(`Unknown employee IDs: ${missing.slice(0, 10).join(", ")}`);
  const teacherIds = teachers.map((teacher) => teacher.id);
  const dates = [...new Set(rows.map((row) => row.date))];
  const existing = await prisma.staffAttendance.findMany({
    where: {
      schoolId,
      teacherId: { in: teacherIds },
      date: { in: dates.map((date) => new Date(`${date}T00:00:00.000Z`)) },
    },
    select: { teacherId: true, date: true, status: true },
  });
  const existingByKey = new Map(existing.map((record) => [
    `${record.teacherId}:${record.date.toISOString().slice(0, 10)}`,
    record.status,
  ]));
  await prisma.$transaction(rows.map((row) => prisma.staffAttendance.upsert({
    where: { schoolId_teacherId_date: { schoolId, teacherId: byEmployee.get(row.employeeId)!, date: new Date(`${row.date}T00:00:00.000Z`) } },
    update: { status: row.status, checkIn: row.checkIn, checkOut: row.checkOut, deviceRef: row.deviceRef, source: "IMPORT", recordedBy: userId },
    create: { schoolId, teacherId: byEmployee.get(row.employeeId)!, date: new Date(`${row.date}T00:00:00.000Z`), status: row.status, checkIn: row.checkIn, checkOut: row.checkOut, deviceRef: row.deviceRef, source: "IMPORT", recordedBy: userId },
  })));
  const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]));
  const newlyAbsentByDate = new Map<string, Array<{ teacherId: string; fullName: string; phone: string | null }>>();
  const correctedToPresentByDate = new Map<string, Array<{ teacherId: string; fullName: string; phone: string | null }>>();
  for (const row of rows) {
    const teacherId = byEmployee.get(row.employeeId)!;
    const key = `${teacherId}:${row.date}`;
    const teacher = teacherById.get(teacherId);
    if (!teacher) continue;
    if (row.status === "ABSENT" && existingByKey.get(key) !== "ABSENT") {
      const list = newlyAbsentByDate.get(row.date) ?? [];
      list.push({ teacherId, fullName: teacher.fullName, phone: teacher.phone });
      newlyAbsentByDate.set(row.date, list);
    }
    if (row.status === "PRESENT" && existingByKey.get(key) === "ABSENT") {
      const list = correctedToPresentByDate.get(row.date) ?? [];
      list.push({ teacherId, fullName: teacher.fullName, phone: teacher.phone });
      correctedToPresentByDate.set(row.date, list);
    }
  }
  const notificationResults = await Promise.all(
    [...newlyAbsentByDate].map(([date, transitions]) =>
      sendStaffAbsenceNotifications(schoolId, userId, new Date(`${date}T00:00:00.000Z`), transitions),
    ),
  );
  const correctionNotificationResults = await Promise.all(
    [...correctedToPresentByDate].map(([date, transitions]) =>
      sendStaffPresentCorrectionNotifications(schoolId, new Date(`${date}T00:00:00.000Z`), transitions),
    ),
  );
  return {
    imported: rows.length,
    notifications: {
      appCreated: notificationResults.reduce((sum, item) => sum + item.appCreated, 0),
      whatsappQueued: notificationResults.reduce((sum, item) => sum + item.whatsappQueued, 0),
      skipped: notificationResults.reduce((sum, item) => sum + item.skipped, 0),
      warnings: notificationResults.flatMap((item) => item.warnings),
    },
    correctionNotifications: {
      appCreated: correctionNotificationResults.reduce((sum, item) => sum + item.appCreated, 0),
      whatsappQueued: correctionNotificationResults.reduce((sum, item) => sum + item.whatsappQueued, 0),
      skipped: correctionNotificationResults.reduce((sum, item) => sum + item.skipped, 0),
      warnings: correctionNotificationResults.flatMap((item) => item.warnings),
    },
  };
}

export async function createStaffLeave(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ teacherId: z.string().min(1), leaveType: z.string().trim().min(2).max(40), startDate: dateValue, endDate: dateValue, days: z.coerce.number().positive().max(365), reason: z.string().trim().min(3).max(1000) }).parse(value);
  await teacherInSchool(schoolId, input.teacherId);
  if (input.endDate < input.startDate) throw new Error("End date must be on or after the start date.");
  return prisma.staffLeaveRequest.create({ data: { schoolId, ...input, requestedBy: userId } });
}

export async function decideStaffLeave(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ id: z.string().min(1), status: z.enum(["APPROVED", "REJECTED", "CANCELLED"]), decisionNote: optionalText() }).parse(value);
  const item = await prisma.staffLeaveRequest.findFirst({ where: { id: input.id, schoolId }, select: { id: true } });
  if (!item) throw new Error("Leave request not found.");
  return prisma.staffLeaveRequest.update({ where: { id: item.id }, data: { status: input.status, decisionNote: input.decisionNote, decidedBy: userId, decidedAt: new Date() } });
}

export async function saveSalaryStructure(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ teacherId: z.string().min(1), effectiveFrom: dateValue, basicSalary: z.coerce.number().positive().max(10_000_000), allowances: moneyMap, deductions: moneyMap }).parse(value);
  await teacherInSchool(schoolId, input.teacherId);
  return runSerializableTransaction(async (tx) => {
    await tx.salaryStructure.updateMany({ where: { schoolId, teacherId: input.teacherId, active: true }, data: { active: false } });
    return tx.salaryStructure.upsert({
      where: { teacherId_effectiveFrom: { teacherId: input.teacherId, effectiveFrom: input.effectiveFrom } },
      update: { basicSalary: input.basicSalary, allowances: input.allowances, deductions: input.deductions, active: true, createdBy: userId },
      create: { schoolId, ...input, active: true, createdBy: userId },
    });
  });
}

export async function runPayroll(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ year: z.coerce.number().int().min(2020).max(2100), month: z.coerce.number().int().min(1).max(12), notes: optionalText(1000) }).parse(value);
  return runSerializableTransaction(async (tx) => {
  const existing = await tx.payrollRun.findUnique({ where: { schoolId_year_month: { schoolId, year: input.year, month: input.month } } });
  if (existing?.status === "PAID") throw new ApiError(409, "Paid payroll runs cannot be prepared again.");
  const structures = await tx.salaryStructure.findMany({ where: { schoolId, active: true, effectiveFrom: { lt: new Date(Date.UTC(input.year, input.month, 1)) }, teacher: { schoolId, active: true } }, orderBy: [{ effectiveFrom: "desc" }, { updatedAt: "desc" }], include: { teacher: { select: { id: true, active: true } } } });
  if (!structures.length) throw new Error("Add at least one active salary structure before running payroll.");
    const run = await tx.payrollRun.upsert({
      where: { schoolId_year_month: { schoolId, year: input.year, month: input.month } },
      update: { notes: input.notes, processedBy: userId },
      create: { schoolId, ...input, processedBy: userId },
    });
    const preparedTeachers = new Set<string>();
    for (const structure of structures) {
      if (preparedTeachers.has(structure.teacherId)) continue;
      preparedTeachers.add(structure.teacherId);
      const existingEntry = await tx.payrollEntry.findUnique({
        where: { payrollRunId_teacherId: { payrollRunId: run.id, teacherId: structure.teacherId } },
        select: { paymentStatus: true },
      });
      // A second preparation must never rewrite a payment that has already
      // been recorded. Attendance is intentionally not consulted here.
      if (existingEntry?.paymentStatus === "PAID") continue;
      const allowances = structure.allowances as Record<string, number>;
      const deductions = structure.deductions as Record<string, number>;
      const basic = structure.basicSalary;
      const allowanceTotal = total(allowances);
      const deductionTotal = total(deductions);
      await tx.payrollEntry.upsert({
        where: { payrollRunId_teacherId: { payrollRunId: run.id, teacherId: structure.teacherId } },
        update: { basicSalary: basic, allowanceTotal, deductionTotal, grossSalary: basic.plus(allowanceTotal), netSalary: Prisma.Decimal.max(0, basic.plus(allowanceTotal).minus(deductionTotal)), breakdown: { allowances, deductions } },
        create: { schoolId, payrollRunId: run.id, teacherId: structure.teacherId, basicSalary: basic, allowanceTotal, deductionTotal, grossSalary: basic.plus(allowanceTotal), netSalary: Prisma.Decimal.max(0, basic.plus(allowanceTotal).minus(deductionTotal)), breakdown: { allowances, deductions } },
      });
    }
    return tx.payrollRun.update({ where: { id: run.id }, data: { status: "PROCESSED", processedAt: new Date() }, include: { entries: true } });
  });
}

export async function markPayrollPaid(schoolId: string, userId: string, value: unknown) {
  return financeGovernance.submitPayrollPayment({ schoolId, userId }, value);
}

export async function checkInVisitor(
  schoolId: string,
  userId: string,
  value: unknown,
  mutationId?: string | null,
) {
  const input = z.object({ visitorName: z.string().trim().min(2).max(160), phone: z.string().trim().min(7).max(24), purpose: z.string().trim().min(2).max(300), personToMeet: optionalText(160), idProofType: optionalText(60), idProofLastFour: optionalText(4), vehicleNumber: optionalText(30), notes: optionalText() }).parse(value);
  if (mutationId) {
    return prisma.visitorLog.upsert({
      where: { id: mutationId },
      update: {},
      create: { id: mutationId, schoolId, ...input, gatePassCode: code("VIS"), recordedBy: userId },
    });
  }
  return prisma.visitorLog.create({ data: { schoolId, ...input, gatePassCode: code("VIS"), recordedBy: userId } });
}

export async function checkOutVisitor(schoolId: string, value: unknown) {
  const { id } = z.object({ id: z.string().min(1) }).parse(value);
  const item = await prisma.visitorLog.findFirst({ where: { id, schoolId, status: "CHECKED_IN" }, select: { id: true } });
  if (!item) throw new Error("Active visitor pass not found.");
  return prisma.visitorLog.update({ where: { id }, data: { status: "CHECKED_OUT", checkOutAt: new Date() } });
}

export async function saveHealthRecord(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ studentId: z.string().min(1), bloodGroup: optionalText(12), allergies: optionalText(1000), medicalConditions: optionalText(1000), medications: optionalText(1000), accessibilityNeeds: optionalText(1000), emergencyContact: optionalText(160), emergencyPhone: optionalText(24), physicianName: optionalText(160), physicianPhone: optionalText(24), insuranceDetails: optionalText(), consentNotes: optionalText(1000) }).parse(value);
  await studentInSchool(schoolId, input.studentId);
  return prisma.studentHealthRecord.upsert({ where: { studentId: input.studentId }, update: { ...input, schoolId, updatedBy: userId }, create: { schoolId, ...input, updatedBy: userId } });
}

export async function logHealthVisit(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ studentId: z.string().min(1), complaint: z.string().trim().min(2).max(500), actionTaken: z.string().trim().min(2).max(1000), disposition: z.enum(["RETURNED_TO_CLASS", "SENT_HOME", "REFERRED_TO_DOCTOR", "EMERGENCY"]), guardianNotified: z.coerce.boolean().default(false), followUpAt: z.string().optional().transform((value) => value ? new Date(value) : null) }).parse(value);
  if (input.followUpAt && Number.isNaN(input.followUpAt.getTime())) throw new Error("Enter a valid follow-up date and time.");
  await studentInSchool(schoolId, input.studentId);
  return prisma.studentHealthVisit.create({ data: { schoolId, ...input, recordedBy: userId } });
}

export async function createInventoryItem(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ assetCode: z.string().trim().min(1).max(40).transform((v) => v.toUpperCase()), name: z.string().trim().min(2).max(160), category: z.string().trim().min(2).max(80), location: optionalText(120), quantity: z.coerce.number().int().min(0).max(1_000_000), reorderLevel: z.coerce.number().int().min(0).max(1_000_000), unitCost: z.union([z.coerce.number().min(0), z.literal("")]).optional().transform((v) => v === "" || v === undefined ? null : v), condition: z.enum(["NEW", "GOOD", "FAIR", "POOR", "DAMAGED"]), custodian: optionalText(160), purchaseDate: z.union([dateValue, z.literal("")]).optional().transform((v) => v || null), warrantyUntil: z.union([dateValue, z.literal("")]).optional().transform((v) => v || null) }).parse(value);
  return prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.create({ data: { schoolId, ...input, createdBy: userId } });
    if (input.quantity) await tx.inventoryMovement.create({ data: { schoolId, itemId: item.id, type: "OPENING", quantity: input.quantity, recordedBy: userId } });
    return item;
  });
}

export async function adjustInventory(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ itemId: z.string().min(1), type: z.enum(["IN", "OUT", "ADJUSTMENT"]), quantity: z.coerce.number().int().positive().max(1_000_000), reference: optionalText(120), notes: optionalText() }).parse(value);
  return prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.findFirst({ where: { id: input.itemId, schoolId, active: true }, select: { id: true, quantity: true } });
    if (!item) throw new Error("Inventory item not found.");
    const delta = input.type === "OUT" ? -input.quantity : input.quantity;
    if (item.quantity + delta < 0) throw new Error("Stock cannot become negative.");
    await tx.inventoryItem.update({ where: { id: item.id }, data: { quantity: { increment: delta } } });
    return tx.inventoryMovement.create({ data: { schoolId, itemId: item.id, type: input.type, quantity: input.quantity, reference: input.reference, notes: input.notes, recordedBy: userId } });
  });
}

export async function authorizePickup(
  schoolId: string,
  userId: string,
  value: unknown,
  mutationId?: string | null,
) {
  const input = z.object({ studentId: z.string().min(1), authorizedName: z.string().trim().min(2).max(160), relationship: z.string().trim().min(2).max(80), phone: z.string().trim().min(7).max(24), validFrom: dateValue, validUntil: z.union([dateValue, z.literal("")]).optional().transform((v) => v || null), recurring: z.coerce.boolean().default(false), notes: optionalText() }).parse(value);
  await studentInSchool(schoolId, input.studentId);
  if (input.validUntil && input.validUntil < input.validFrom) throw new Error("Valid-until date cannot be before valid-from date.");
  if (mutationId) {
    return prisma.pickupAuthorization.upsert({
      where: { id: mutationId },
      update: {},
      create: { id: mutationId, schoolId, ...input, pickupCode: code("PICK"), approvedBy: userId },
    });
  }
  return prisma.pickupAuthorization.create({ data: { schoolId, ...input, pickupCode: code("PICK"), approvedBy: userId } });
}

export async function updatePickup(schoolId: string, value: unknown) {
  const input = z.object({ id: z.string().min(1), action: z.enum(["USE", "REVOKE"]) }).parse(value);
  const item = await prisma.pickupAuthorization.findFirst({ where: { id: input.id, schoolId }, select: { id: true, status: true } });
  if (!item) throw new Error("Pickup authorization not found.");
  return prisma.pickupAuthorization.update({ where: { id: item.id }, data: input.action === "USE" ? { lastUsedAt: new Date() } : { status: "REVOKED" } });
}

export async function createMaintenanceTicket(schoolId: string, userId: string, value: unknown) {
  const input = z.object({ title: z.string().trim().min(3).max(180), description: z.string().trim().min(3).max(1500), category: z.string().trim().min(2).max(80), location: optionalText(120), priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]), assignedTo: optionalText(160), estimatedCost: z.union([z.coerce.number().min(0), z.literal("")]).optional().transform((v) => v === "" || v === undefined ? null : v), dueDate: z.union([dateValue, z.literal("")]).optional().transform((v) => v || null) }).parse(value);
  return prisma.maintenanceTicket.create({ data: { schoolId, ...input, ticketNo: code("MNT"), reportedBy: userId } });
}

export async function updateMaintenanceTicket(schoolId: string, value: unknown) {
  const input = z.object({ id: z.string().min(1), status: z.enum(["OPEN", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED"]), assignedTo: optionalText(160), actualCost: z.union([z.coerce.number().min(0), z.literal("")]).optional().transform((v) => v === "" || v === undefined ? null : v), resolution: optionalText(1000) }).parse(value);
  const item = await prisma.maintenanceTicket.findFirst({ where: { id: input.id, schoolId }, select: { id: true } });
  if (!item) throw new Error("Maintenance ticket not found.");
  return prisma.maintenanceTicket.update({ where: { id: item.id }, data: { status: input.status, assignedTo: input.assignedTo, actualCost: input.actualCost, resolution: input.resolution, resolvedAt: ["RESOLVED", "CLOSED"].includes(input.status) ? new Date() : null } });
}
