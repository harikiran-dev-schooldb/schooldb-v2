"use server";

import { z } from "zod";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasModuleAccess } from "@/lib/staff-permissions";
import type { FeeReminderFilters } from "./services/fee-reminder.service";
import {
  normalizeIndianWhatsAppPhone,
  type OverdueRecoveryItem,
  type OverdueRecoveryPayload,
} from "./whatsapp-recovery";

const MAX_RECOVERY_FAMILIES = 100;

const filtersSchema = z.object({
  search: z.string().trim().max(120).optional(),
  syllabusId: z.string().trim().max(100).optional(),
  branchId: z.string().trim().max(100).optional(),
  classId: z.string().trim().max(100).optional(),
  sectionId: z.string().trim().max(100).optional(),
  academicYearId: z.string().trim().max(100).optional(),
  installmentName: z.string().trim().max(120).optional(),
});

function indiaDateKey(value = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

export async function loadOverdueWhatsAppRecoveryAction(
  schoolSlug: string,
  filters: FeeReminderFilters,
): Promise<OverdueRecoveryPayload> {
  const membership = await requireRole(
    ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"],
    schoolSlug,
  );
  if (!hasModuleAccess(membership, "FEES", "MANAGE")) {
    throw new Error("You do not have permission to manage fee recovery.");
  }

  const parsed = filtersSchema.safeParse(filters);
  if (!parsed.success) {
    throw new Error("The selected fee filters are invalid.");
  }
  const f = parsed.data;

  const todayKey = indiaDateKey();
  const today = new Date(`${todayKey}T00:00:00.000Z`);

  const [school, rows] = await Promise.all([
    prisma.school.findUnique({
      where: { id: membership.schoolId },
      select: {
        name: true,
        directUpiEnabled: true,
        directUpiId: true,
      },
    }),
    prisma.studentFeeInstallment.findMany({
      where: {
        ...(f.installmentName ? { name: f.installmentName } : {}),
        dueDate: { lt: today },
        status: { in: ["PENDING", "PARTIAL"] },
        studentFeeItem: {
          studentFee: {
            schoolId: membership.schoolId,
            active: true,
            ...(f.academicYearId
              ? { feePlan: { academicYearId: f.academicYearId } }
              : {}),
            studentEnrollment: {
              ...(f.branchId || f.syllabusId
                ? {
                    class: {
                      ...(f.branchId ? { branchId: f.branchId } : {}),
                      ...(f.syllabusId
                        ? { branch: { syllabusId: f.syllabusId } }
                        : {}),
                    },
                  }
                : {}),
              ...(f.classId ? { classId: f.classId } : {}),
              ...(f.sectionId ? { sectionId: f.sectionId } : {}),
              student: {
                status: { in: ["ACTIVE", "ALUMNI"] },
                ...(f.search
                  ? {
                      OR: [
                        {
                          fullName: {
                            contains: f.search,
                            mode: "insensitive" as const,
                          },
                        },
                        {
                          admissionNo: {
                            contains: f.search,
                            mode: "insensitive" as const,
                          },
                        },
                      ],
                    }
                  : {}),
              },
            },
          },
        },
      },
      orderBy: [{ dueDate: "asc" }],
      take: 1500,
      select: {
        name: true,
        dueDate: true,
        payableAmount: true,
        paidAmount: true,
        studentFeeItem: {
          select: {
            studentFee: {
              select: {
                studentEnrollment: {
                  select: {
                    class: { select: { name: true } },
                    section: { select: { name: true } },
                    student: {
                      select: {
                        id: true,
                        fullName: true,
                        admissionNo: true,
                        fatherPhone: true,
                        motherPhone: true,
                        guardianPhone: true,
                        phone: true,
                        alternatePhone: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const grouped = new Map<
    string,
    {
      item: OverdueRecoveryItem;
      oldestMs: number;
    }
  >();

  for (const row of rows) {
    const due = Math.max(0, Number(row.payableAmount) - Number(row.paidAmount));
    if (due <= 0) continue;

    const enrollment = row.studentFeeItem.studentFee.studentEnrollment;
    const student = enrollment.student;
    const dueMs = row.dueDate.getTime();
    const dueKey = row.dueDate.toISOString().slice(0, 10);
    const daysOverdue = Math.max(
      0,
      Math.floor((today.getTime() - dueMs) / (24 * 60 * 60 * 1000)),
    );

    const existing = grouped.get(student.id);
    if (!existing) {
      const rawPhone =
        student.fatherPhone ||
        student.motherPhone ||
        student.guardianPhone ||
        student.phone ||
        student.alternatePhone ||
        null;
      grouped.set(student.id, {
        oldestMs: dueMs,
        item: {
          studentId: student.id,
          studentName: student.fullName?.trim() || student.admissionNo,
          admissionNo: student.admissionNo,
          classSection: `${enrollment.class.name} - ${enrollment.section.name}`,
          phone: rawPhone,
          whatsappPhone: normalizeIndianWhatsAppPhone(rawPhone),
          outstandingAmount: due,
          installmentCount: 1,
          installmentNames: row.name ? [row.name] : [],
          oldestDueDate: dueKey,
          daysOverdue,
        },
      });
    } else {
      existing.item.outstandingAmount += due;
      existing.item.installmentCount += 1;
      if (row.name && existing.item.installmentNames.length < 5) {
        existing.item.installmentNames.push(row.name);
      }
      if (dueMs < existing.oldestMs) {
        existing.oldestMs = dueMs;
        existing.item.oldestDueDate = dueKey;
        existing.item.daysOverdue = daysOverdue;
      }
    }
  }

  const allItems = [...grouped.values()]
    .map((entry) => entry.item)
    .sort((a, b) => b.outstandingAmount - a.outstandingAmount);

  const totalOutstanding = allItems.reduce(
    (sum, item) => sum + item.outstandingAmount,
    0,
  );

  return {
    schoolName: school?.name ?? "School",
    directUpiId:
      school?.directUpiEnabled && school?.directUpiId?.trim()
        ? school.directUpiId.trim()
        : null,
    totalOutstanding,
    totalFamilies: allItems.length,
    truncated: allItems.length > MAX_RECOVERY_FAMILIES,
    items: allItems.slice(0, MAX_RECOVERY_FAMILIES),
  };
}
