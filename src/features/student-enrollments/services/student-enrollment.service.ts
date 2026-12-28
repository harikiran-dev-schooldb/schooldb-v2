import type { ListQuery } from "@/types/query";
import { Prisma } from "@/generated/prisma/client";

import { studentEnrollmentRepository } from "../repositories/student-enrollment.repository";
import { studentRepository } from "@/features/students/repositories/student.repository";
import { academicYearRepository } from "@/features/academic-years/repositories/academic-year.repository";
import { classRepository } from "@/features/classes/repositories/class.repository";
import { sectionRepository } from "@/features/sections/repositories/section.repository";

import type { StudentEnrollmentFormOutput } from "../schemas/student-enrollment.schema";

import { studentActivityService } from "@/features/students/services/student-activity.service";
import { prisma } from "@/lib/prisma";
import { freezeLegacyReceiptContext } from "@/features/fee-payments/receipt-context";
import { inspectPaidClassCorrection, applyPaidClassCorrection } from "../paid-class-correction";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { withTransactionRetry } from "@/lib/transaction-retry";
import { promotionYearError } from "../enrollment-rules";

export type PromotionDecision = "PROMOTE" | "DETAIN";

export type PromotionInput = {
  studentIds: string[];
  sourceAcademicYearId: string;
  sourceClassId: string;
  sourceSectionId: string;
  targetAcademicYearId: string;
  targetClassId: string;
  targetSectionId: string;
  decision: PromotionDecision;
};

type SchoolPromotionInput = {
  sourceAcademicYearId: string;
  targetAcademicYearId: string;
  graduateFinalClass?: boolean;
};

type EnrollmentUniquenessClient = Pick<
  Prisma.TransactionClient,
  "studentEnrollment"
>;

function isPrismaUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

async function enrollmentConflictMessage(
  client: EnrollmentUniquenessClient,
  schoolId: string,
  input: StudentEnrollmentFormOutput,
  excludeEnrollmentId?: string,
) {
  const exclusion = excludeEnrollmentId ? { NOT: { id: excludeEnrollmentId } } : {};
  const [studentEnrollment, rollEnrollment] = await Promise.all([
    client.studentEnrollment.findFirst({
      where: {
        schoolId,
        studentId: input.studentId,
        academicYearId: input.academicYearId,
        ...exclusion,
      },
      select: { id: true },
    }),
    input.rollNo === undefined
      ? null
      : client.studentEnrollment.findFirst({
          where: {
            schoolId,
            academicYearId: input.academicYearId,
            classId: input.classId,
            sectionId: input.sectionId,
            rollNo: input.rollNo,
            ...exclusion,
          },
          select: { id: true },
        }),
  ]);

  if (studentEnrollment) {
    return "Student is already enrolled in this academic year.";
  }
  if (rollEnrollment) {
    return `Roll number ${input.rollNo} is already assigned in this class and section for the selected academic year. Choose another roll number.`;
  }
  return null;
}

async function rethrowEnrollmentConstraint(
  error: unknown,
  schoolId: string,
  input: StudentEnrollmentFormOutput,
  excludeEnrollmentId?: string,
): Promise<never> {
  if (!isPrismaUniqueConstraintError(error)) throw error;
  const message = await enrollmentConflictMessage(
    prisma,
    schoolId,
    input,
    excludeEnrollmentId,
  );
  throw new Error(message ?? "An enrollment with these details already exists.");
}

type ClassChangePaymentClient = Pick<
  Prisma.TransactionClient,
  "cashfreePaymentOrder" | "directUpiPaymentSubmission" | "feePayment"
>;

async function classChangePaymentBlockers(
  client: ClassChangePaymentClient,
  schoolId: string,
  enrollmentId: string,
) {
  const [successfulPayments, pendingCashfreeOrders, pendingDirectUpiSubmissions] =
    await Promise.all([
      client.feePayment.count({
        where: {
          schoolId,
          studentEnrollmentId: enrollmentId,
          status: "SUCCESS",
        },
      }),
      client.cashfreePaymentOrder.count({
        where: {
          schoolId,
          studentEnrollmentId: enrollmentId,
          feePaymentId: null,
          status: { in: ["CREATED", "ACTIVE", "REVIEW_REQUIRED"] },
        },
      }),
      client.directUpiPaymentSubmission.count({
        where: {
          schoolId,
          studentEnrollmentId: enrollmentId,
          status: "PENDING",
        },
      }),
    ]);

  const messages: string[] = [];

  if (pendingCashfreeOrders > 0) {
    messages.push(
      `Resolve ${pendingCashfreeOrders} pending Cashfree order${pendingCashfreeOrders === 1 ? "" : "s"} before changing the class.`,
    );
  }

  if (pendingDirectUpiSubmissions > 0) {
    messages.push(
      `Approve or reject ${pendingDirectUpiSubmissions} pending direct-UPI submission${pendingDirectUpiSubmissions === 1 ? "" : "s"} before changing the class.`,
    );
  }

  return {
    successfulPayments,
    pendingCashfreeOrders,
    pendingDirectUpiSubmissions,
    messages,
  };
}

async function reconcileFeesForClassChange(
  tx: Prisma.TransactionClient,
  {
    schoolId,
    enrollmentId,
    academicYearId,
    targetClassId,
    studentId,
    isRte,
    performedByUserId,
    paidApproval,
  }: {
    schoolId: string;
    enrollmentId: string;
    academicYearId: string;
    targetClassId: string;
    studentId: string;
    isRte: boolean;
    performedByUserId?: string;
    paidApproval?: { fingerprint: string; reason: string };
  },
) {
  const blockers = await classChangePaymentBlockers(tx, schoolId, enrollmentId);

  if (blockers.messages.length > 0) {
    throw new Error(blockers.messages.join(" "));
  }

  const applicablePlans = await tx.feePlan.findMany({
    where: {
      schoolId,
      academicYearId,
      active: true,
      OR: [
        { appliesToAllClasses: true },
        { classes: { some: { classId: targetClassId } } },
      ],
    },
    include: {
      items: {
        include: {
          installments: {
            orderBy: { sequence: "asc" },
          },
        },
      },
    },
  });

  for (const plan of applicablePlans) {
    if (plan.items.length === 0) {
      throw new Error(
        `Fee plan "${plan.name}" has no fee items. Configure it before changing the class.`,
      );
    }

    if (plan.items.some((item) => item.installments.length === 0)) {
      throw new Error(
        `Generate installments for every item in fee plan "${plan.name}" before changing the class.`,
      );
    }
  }

  const applicablePlanIds = applicablePlans.map((plan) => plan.id);
  const scope = { schoolId, enrollmentId, academicYearId, targetClassId, isRte };
  const correction = await inspectPaidClassCorrection(tx, scope);
  if (correction.errors.length) throw new Error(correction.errors.join(" "));
  if (correction.receiptCount > 0 && (!paidApproval || paidApproval.fingerprint !== correction.fingerprint || !performedByUserId)) throw new Error("Review and approve the current paid-class reconciliation before saving.");
  if (correction.receiptCount > 0) await freezeLegacyReceiptContext(tx, schoolId, [enrollmentId]);

  await tx.studentFee.updateMany({
    where: {
      schoolId,
      studentEnrollmentId: enrollmentId,
      active: true,
      ...(applicablePlanIds.length > 0
        ? { feePlanId: { notIn: applicablePlanIds } }
        : {}),
    },
    data: { active: false },
  });

  if (applicablePlans.length === 0 && !correction.receiptCount) return;

  const existingAssignments = await tx.studentFee.findMany({
    where: {
      schoolId,
      studentEnrollmentId: enrollmentId,
      feePlanId: { in: applicablePlanIds },
    },
    select: {
      id: true,
      feePlanId: true,
      active: true,
    },
  });
  const assignmentsByPlanId = new Map(
    existingAssignments.map((assignment) => [assignment.feePlanId, assignment]),
  );

  for (const plan of applicablePlans) {
    const existing = assignmentsByPlanId.get(plan.id);

    if (existing) {
      if (!existing.active) {
        await tx.studentFee.update({
          where: { id: existing.id },
          data: { active: true },
        });
      }
      continue;
    }

    const studentFee = await tx.studentFee.create({
      data: {
        schoolId,
        studentEnrollmentId: enrollmentId,
        feePlanId: plan.id,
        items: {
          create: plan.items.map((planItem) => ({
            feePlanItemId: planItem.id,
            feeCategoryId: planItem.feeCategoryId,
            amount: planItem.amount,
            rteWaiver: isRte ? planItem.amount : 0,
            concession: 0,
            finalAmount: isRte ? 0 : planItem.amount,
            installments: {
              create: planItem.installments.map((installment) => ({
                feeInstallmentId: installment.id,
                name: installment.name,
                amount: installment.amount,
                rteWaiver: isRte ? installment.amount : 0,
                concession: 0,
                payableAmount: isRte ? 0 : installment.amount,
                paidAmount: 0,
                dueDate: installment.dueDate,
                status: isRte ? "WAIVED" : "PENDING",
                sequence: installment.sequence,
                periodStart: installment.periodStart,
                periodEnd: installment.periodEnd,
              })),
            },
          })),
        },
      },
      select: { id: true },
    });

    await tx.studentActivity.create({
      data: {
        schoolId,
        studentId,
        enrollmentId,
        type: "FEE_ASSIGNED",
        title: "Fee plan assigned",
        description: `${plan.name} was assigned after the student's class changed.`,
        sourceType: "STUDENT_FEE",
        sourceId: studentFee.id,
        performedByUserId,
        metadata: { studentFeeId: studentFee.id, feePlanId: plan.id },
      },
    });
  }
  if (correction.receiptCount > 0) {
    const transfers = await applyPaidClassCorrection(tx, scope, correction);
    await tx.studentActivity.create({ data: { schoolId, studentId, enrollmentId, performedByUserId, type: "ENROLLMENT_CHANGED", title: "Paid class correction approved", description: "Existing receipt amounts retained; eligible allocations reconciled to the corrected class.", sourceType: "PAID_CLASS_CORRECTION", sourceId: correction.fingerprint, metadata: { reason: paidApproval!.reason, targetClassId, receiptCount: correction.receiptCount, totalPaidPaise: correction.totalPaidPaise, transferredPaise: correction.transferPaise, transfers } } });
  }
}

export type PromotionImportRow = {
  admissionNo: string;
  targetAcademicYear: string;
  targetClass: string;
  targetSection: string;
  decision: PromotionDecision;
};

async function targetYearReadiness(
  schoolId: string,
  academicYearId: string,
  classIds?: string[],
) {
  const classFilter = classIds?.length ? { classId: { in: classIds } } : {};
  const [academicPeriods, classSubjects, teacherAllocations, timetableEntries, feePlans] =
    await Promise.all([
      prisma.academicPeriod.count({
        where: { schoolId, academicYearId, active: true },
      }),
      prisma.classSubject.count({
        where: { schoolId, academicYearId, active: true, ...classFilter },
      }),
      prisma.teacherAllocation.count({
        where: { schoolId, academicYearId, active: true, ...classFilter },
      }),
      prisma.timetable.count({
        where: {
          schoolId,
          academicYearId,
          active: true,
          ...(classIds?.length
            ? { teacherAllocation: { classId: { in: classIds } } }
            : {}),
        },
      }),
      prisma.feePlan.count({
        where: {
          schoolId,
          academicYearId,
          active: true,
          ...(classIds?.length
            ? {
                OR: [
                  { appliesToAllClasses: true },
                  { classes: { some: { classId: { in: classIds } } } },
                ],
              }
            : {}),
        },
      }),
    ]);

  return {
    academicPeriods,
    classSubjects,
    teacherAllocations,
    timetableEntries,
    feePlans,
  };
}

async function promoteGroupInTransaction(
  schoolId: string,
  input: PromotionInput,
  performedByUserId: string | undefined,
  tx: Prisma.TransactionClient,
) {
  const promoted = await studentEnrollmentRepository.promoteMany(
    schoolId,
    input,
    tx,
  );

  if (promoted.created.length + promoted.skipped.length !== input.studentIds.length) {
    throw new Error(
      "One or more source enrollments changed during promotion. No students were promoted; review and try again.",
    );
  }

  for (const enrollment of promoted.created) {
    await studentActivityService.create(
      {
        schoolId,
        studentId: enrollment.studentId,
        enrollmentId: enrollment.id,
        type: "STUDENT_PROMOTED",
        title: input.decision === "DETAIN" ? "Student detained" : "Student promoted",
        description: `${enrollment.student.fullName ?? enrollment.student.admissionNo} promoted to ${enrollment.class.name} — ${enrollment.section.name} for ${enrollment.academicYear.name}.`,
        metadata: {
          promotion: true,
          decision: input.decision,
          promotedFromId: enrollment.promotedFromId,
          targetAcademicYearId: enrollment.academicYearId,
          targetClassId: enrollment.classId,
          targetSectionId: enrollment.sectionId,
          rollNo: enrollment.rollNo,
        },
        performedByUserId,
      },
      tx,
    );
  }

  return promoted;
}

async function preparePromotionImport(
  schoolId: string,
  rows: PromotionImportRow[],
) {
  const admissionNumbers = [...new Set(rows.map((row) => row.admissionNo.trim()))];
  const targetYearNames = [...new Set(rows.map((row) => row.targetAcademicYear.trim()))];
  const targetClassNames = [...new Set(rows.map((row) => row.targetClass.trim()))];

  const [students, years, classes] = await Promise.all([
    prisma.student.findMany({
      where: {
        schoolId,
        status: "ACTIVE",
        admissionNo: { in: admissionNumbers }, admissionNumberReused: false, archivedAdmissionNo: null,
      },
      select: {
        id: true,
        admissionNo: true,
        enrollments: {
          where: { active: true },
          orderBy: { academicYear: { startDate: "desc" } },
          take: 2,
          select: {
            academicYearId: true,
            classId: true,
            sectionId: true,
          },
        },
      },
    }),
    prisma.academicYear.findMany({
      where: { schoolId, name: { in: targetYearNames } },
      select: { id: true, name: true },
    }),
    prisma.class.findMany({
      where: { schoolId, name: { in: targetClassNames }, active: true },
      select: {
        id: true,
        name: true,
        sections: {
          where: { active: true },
          select: { id: true, name: true },
        },
      },
    }),
  ]);

  const studentByAdmission = new Map(
    students.map((student) => [student.admissionNo.trim().toLowerCase(), student]),
  );
  const yearByName = new Map(years.map((year) => [year.name.trim().toLowerCase(), year]));
  const classByName = new Map(classes.map((item) => [item.name.trim().toLowerCase(), item]));
  const seen = new Set<string>();
  const errors: Array<{ row: number; admissionNo: string; message: string }> = [];
  const groups = new Map<string, PromotionInput>();

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const admissionNo = row.admissionNo.trim();
    const duplicateKey = admissionNo.toLowerCase();
    const fail = (message: string) => errors.push({ row: rowNumber, admissionNo, message });

    if (!admissionNo || !row.targetAcademicYear.trim() || !row.targetClass.trim() || !row.targetSection.trim()) {
      fail("Admission number, target academic year, class and section are required.");
      return;
    }
    if (row.decision !== "PROMOTE" && row.decision !== "DETAIN") {
      fail("Decision must be PROMOTE or DETAIN.");
      return;
    }
    if (seen.has(duplicateKey)) {
      fail("Admission number is repeated in this file.");
      return;
    }
    seen.add(duplicateKey);

    const student = studentByAdmission.get(duplicateKey);
    if (!student) {
      fail("Student was not found.");
      return;
    }
    if (student.enrollments.length === 0) {
      fail("Student has no active source enrollment.");
      return;
    }
    if (student.enrollments.length > 1) {
      fail("Student has more than one active enrollment; close the old enrollment first.");
      return;
    }
    const source = student.enrollments[0];
    const targetYear = yearByName.get(row.targetAcademicYear.trim().toLowerCase());
    if (!targetYear) {
      fail(`Academic year not found: ${row.targetAcademicYear}.`);
      return;
    }
    if (source.academicYearId === targetYear.id) {
      fail("Target academic year must differ from the active source year.");
      return;
    }
    const targetClass = classByName.get(row.targetClass.trim().toLowerCase());
    if (!targetClass) {
      fail(`Class not found: ${row.targetClass}.`);
      return;
    }
    const targetSection = targetClass.sections.find(
      (section) => section.name.trim().toLowerCase() === row.targetSection.trim().toLowerCase(),
    );
    if (!targetSection) {
      fail(`Section ${row.targetSection} was not found under ${row.targetClass}.`);
      return;
    }
    if (row.decision === "DETAIN" && source.classId !== targetClass.id) {
      fail("A detained student must remain in the same class.");
      return;
    }

    const key = [
      source.academicYearId,
      source.classId,
      source.sectionId,
      targetYear.id,
      targetClass.id,
      targetSection.id,
      row.decision,
    ].join(":");
    const group = groups.get(key) ?? {
      studentIds: [],
      sourceAcademicYearId: source.academicYearId,
      sourceClassId: source.classId,
      sourceSectionId: source.sectionId,
      targetAcademicYearId: targetYear.id,
      targetClassId: targetClass.id,
      targetSectionId: targetSection.id,
      decision: row.decision,
    };
    group.studentIds.push(student.id);
    groups.set(key, group);
  });

  return { groups: [...groups.values()], errors };
}

async function buildSchoolPromotionPlan(schoolId: string, input: SchoolPromotionInput) {
  if (input.sourceAcademicYearId === input.targetAcademicYearId) {
    throw new Error("Source and target academic year must be different.");
  }

  const [sourceYear, targetYear, classes, enrollments] = await Promise.all([
    academicYearRepository.findById(input.sourceAcademicYearId, schoolId),
    academicYearRepository.findById(input.targetAcademicYearId, schoolId),
    prisma.class.findMany({
      where: { schoolId, active: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        displayOrder: true,
        sections: {
          where: { active: true },
          orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        },
      },
    }),
    prisma.studentEnrollment.findMany({
      where: {
        schoolId,
        academicYearId: input.sourceAcademicYearId,
        active: true,
        student: { status: "ACTIVE" },
      },
      orderBy: [{ class: { displayOrder: "asc" } }, { section: { displayOrder: "asc" } }, { rollNo: "asc" }],
      select: {
        id: true,
        studentId: true,
        classId: true,
        sectionId: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    }),
  ]);

  if (!sourceYear) throw new Error("Source academic year not found.");
  if (!targetYear) throw new Error("Target academic year not found.");
  const yearError = promotionYearError(sourceYear, targetYear);
  if (yearError) throw new Error(yearError);

  const displayOrders = new Set(classes.map((item) => item.displayOrder));
  if (classes.length > 1 && displayOrders.size !== classes.length) {
    throw new Error(
      "Whole-school promotion needs a unique display order for every active class. Update class order first so SchoolDB does not guess the next class.",
    );
  }

  const classIndex = new Map(classes.map((item, index) => [item.id, index]));
  const grouped = new Map<
    string,
    {
      sourceClassId: string;
      sourceClassName: string;
      sourceSectionId: string;
      sourceSectionName: string;
      targetClassId: string;
      targetClassName: string;
      targetSectionId: string;
      targetSectionName: string;
      studentIds: string[];
    }
  >();
  let graduatingStudents = 0;
  const graduatingEnrollments: typeof enrollments = [];
  let unmappedStudents = 0;

  for (const enrollment of enrollments) {
    const index = classIndex.get(enrollment.classId);
    if (index === undefined) {
      unmappedStudents += 1;
      continue;
    }
    const targetClass = classes[index + 1];
    if (!targetClass) {
      graduatingStudents += 1;
      graduatingEnrollments.push(enrollment);
      continue;
    }
    const normalizedSection = enrollment.section.name.trim().toLowerCase();
    const targetSection =
      targetClass.sections.find(
        (section) => section.name.trim().toLowerCase() === normalizedSection,
      ) ?? (targetClass.sections.length === 1 ? targetClass.sections[0] : undefined);
    if (!targetSection) {
      unmappedStudents += 1;
      continue;
    }

    const key = `${enrollment.classId}:${enrollment.sectionId}`;
    const group = grouped.get(key) ?? {
      sourceClassId: enrollment.classId,
      sourceClassName: enrollment.class.name,
      sourceSectionId: enrollment.sectionId,
      sourceSectionName: enrollment.section.name,
      targetClassId: targetClass.id,
      targetClassName: targetClass.name,
      targetSectionId: targetSection.id,
      targetSectionName: targetSection.name,
      studentIds: [],
    };
    group.studentIds.push(enrollment.studentId);
    grouped.set(key, group);
  }

  return {
    sourceYear,
    targetYear,
    enrollments,
    groups: [...grouped.values()],
    graduatingStudents,
    graduatingEnrollments,
    unmappedStudents,
  };
}

async function validateEnrollmentRelations(
  schoolId: string,
  input: StudentEnrollmentFormOutput,
) {
  const [student, academicYear, cls, section] = await Promise.all([
    studentRepository.findById(input.studentId, schoolId),

    academicYearRepository.findById(
      input.academicYearId,
      schoolId,
    ),

    classRepository.findById(
      input.classId,
      schoolId,
    ),

    sectionRepository.findById(
      input.sectionId,
      schoolId,
    ),
  ]);

  if (!student) {
    throw new Error("Student not found.");
  }

  if (!academicYear) {
    throw new Error("Academic year not found.");
  }

  if (!cls) {
    throw new Error("Class not found.");
  }

  if (!section || section.classId !== input.classId) {
    throw new Error(
      "Selected section does not belong to the selected class.",
    );
  }
}

export const studentEnrollmentService = {
  /* ------------------------------------------------------------------ */
  /* LIST                                                               */
  /* ------------------------------------------------------------------ */

  async list(
    schoolId: string,
    query: ListQuery,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;

    const currentAcademicYear = await academicYearRepository.getCurrent(schoolId);

    if (!currentAcademicYear) {
      return {
        data: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
        planning: {
          currentAcademicYearName: null,
          nextAcademicYearName: null,
          currentStudents: 0,
        },
      };
    }

    const where = {
      schoolId,
      academicYearId: currentAcademicYear.id,
      student: { status: "ACTIVE" },

      ...((query.syllabusId || query.branchId) && {
        class: {
          ...(query.branchId ? { branchId: query.branchId } : {}),
          ...(query.syllabusId ? { branch: { syllabusId: query.syllabusId } } : {}),
        },
      }),
      ...(query.classId && { classId: query.classId }),
      ...(query.sectionId && { sectionId: query.sectionId }),

      ...(query.search && {
        OR: [
          {
            student: {
              fullName: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
          },

          {
            student: {
              admissionNo: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
          },

          {
            class: {
              name: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
          },

          {
            section: {
              name: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
          },
        ],
      }),
    } satisfies Prisma.StudentEnrollmentWhereInput;

    const [data, total, nextAcademicYear, classes] = await Promise.all([
      studentEnrollmentRepository.list(where, {
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),

      studentEnrollmentRepository.count(where),

      prisma.academicYear.findFirst({
        where: {
          schoolId,
          startDate: { gt: currentAcademicYear.startDate },
        },
        orderBy: { startDate: "asc" },
        select: { id: true, name: true },
      }),

      prisma.class.findMany({
        where: { schoolId, active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          displayOrder: true,
          sections: {
            where: { active: true },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: { id: true, name: true },
          },
        },
      }),
    ]);

    const nextEnrollments = nextAcademicYear && data.length
      ? await prisma.studentEnrollment.findMany({
          where: {
            schoolId,
            academicYearId: nextAcademicYear.id,
            studentId: { in: data.map((item) => item.studentId) },
          },
          select: {
            studentId: true,
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
        })
      : [];

    const nextEnrollmentByStudent = new Map(
      nextEnrollments.map((item) => [item.studentId, item]),
    );
    const classIndex = new Map(classes.map((item, index) => [item.id, index]));
    const classOrdersAreUnique =
      new Set(classes.map((item) => item.displayOrder)).size === classes.length;

    return {
      data: data.map((item) => {
        const existingNextEnrollment = nextEnrollmentByStudent.get(item.studentId);
        const currentClassIndex = classIndex.get(item.classId);
        const recommendedClass =
          !classOrdersAreUnique || currentClassIndex === undefined
            ? undefined
            : classes[currentClassIndex + 1];
        const matchingSection = recommendedClass?.sections.find(
          (section) =>
            section.name.trim().toLowerCase() ===
            item.section.name.trim().toLowerCase(),
        );
        const recommendedSection =
          matchingSection ??
          (recommendedClass?.sections.length === 1
            ? recommendedClass.sections[0]
            : undefined);

        let nextEnrollmentStatus:
          | "READY"
          | "ENROLLED"
          | "GRADUATING"
          | "NEEDS_SECTION"
          | "NEXT_YEAR_MISSING";

        if (existingNextEnrollment) {
          nextEnrollmentStatus = "ENROLLED";
        } else if (
          classOrdersAreUnique &&
          currentClassIndex !== undefined &&
          currentClassIndex === classes.length - 1
        ) {
          nextEnrollmentStatus = "GRADUATING";
        } else if (!nextAcademicYear) {
          nextEnrollmentStatus = "NEXT_YEAR_MISSING";
        } else if (!classOrdersAreUnique || !recommendedClass || !recommendedSection) {
          nextEnrollmentStatus = "NEEDS_SECTION";
        } else {
          nextEnrollmentStatus = "READY";
        }

        return {
          id: item.id,

          studentId: item.studentId,
          studentName: item.student.fullName,
          admissionNo: item.student.admissionNo,

          academicYearId: item.academicYearId,
          academicYearName: item.academicYear.name,

          classId: item.classId,
          className: item.class.name,

          sectionId: item.sectionId,
          sectionName: item.section.name,

          rollNo: item.rollNo,

          admissionDate: item.admissionDate,

          active: item.active,

          nextAcademicYearName: nextAcademicYear?.name ?? null,
          nextClassName:
            existingNextEnrollment?.class.name ?? recommendedClass?.name ?? null,
          nextSectionName:
            existingNextEnrollment?.section.name ?? recommendedSection?.name ?? null,
          nextEnrollmentStatus,
        };
      }),

      total,
      page,
      pageSize,

      totalPages: Math.ceil(total / pageSize),
      planning: {
        currentAcademicYearName: currentAcademicYear.name,
        nextAcademicYearName: nextAcademicYear?.name ?? null,
        currentStudents: total,
      },
    };
  },

  /* ------------------------------------------------------------------ */
  /* CREATE                                                             */
  /* ------------------------------------------------------------------ */

  async create(
    schoolId: string,
    input: StudentEnrollmentFormOutput,
    performedByUserId?: string,
  ) {
    const exists =
      await studentEnrollmentRepository.findFirst({
        schoolId,
        studentId: input.studentId,
        academicYearId: input.academicYearId,
      });

    if (exists) {
      throw new Error(
        "Student is already enrolled in this academic year.",
      );
    }

    await validateEnrollmentRelations(
      schoolId,
      input,
    );

    try {
      return await prisma.$transaction(async (tx) => {
        const conflict = await enrollmentConflictMessage(tx, schoolId, input);
        if (conflict) throw new Error(conflict);

        const created = await studentEnrollmentRepository.create(
        {
          school: {
            connect: {
              id: schoolId,
            },
          },

          student: {
            connect: {
              id: input.studentId,
            },
          },

          academicYear: {
            connect: {
              id: input.academicYearId,
            },
          },

          class: {
            connect: {
              id: input.classId,
            },
          },

          section: {
            connect: {
              id: input.sectionId,
            },
          },

          rollNo: input.rollNo,

          admissionDate: input.admissionDate
            ? new Date(input.admissionDate)
            : null,

          active: input.active,
        },
        tx,
      );

      /* -------------------------------------------------------------- */
      /* ACTIVITY                                                        */
      /* -------------------------------------------------------------- */

      await studentActivityService.create(
        {
          schoolId,
          studentId: created.studentId,
          enrollmentId: created.id,

          type: "ENROLLMENT_CREATED",

          title: "Student enrollment created",

          description: `${created.student.fullName ?? created.student.admissionNo} enrolled in ${created.class.name} — ${created.section.name} for ${created.academicYear.name}.`,
          performedByUserId,
        },
        tx,
      );

        return created;
      });
    } catch (error) {
      return rethrowEnrollmentConstraint(error, schoolId, input);
    }
  },

  /* ------------------------------------------------------------------ */
  /* GET                                                                */
  /* ------------------------------------------------------------------ */

  async get(
    id: string,
    schoolId: string,
  ) {
    const enrollment =
      await studentEnrollmentRepository.findById(
        id,
        schoolId,
      );

    if (!enrollment) {
      throw new Error(
        "Enrollment not found.",
      );
    }

    return enrollment;
  },

  async previewClassChange(
    id: string,
    schoolId: string,
    targetClassId: string,
  ) {
    const enrollment = await studentEnrollmentRepository.findById(id, schoolId);

    if (!enrollment) {
      throw new Error("Enrollment not found.");
    }

    const [targetClass, applicablePlans, activeAssignments, paymentBlockers] =
      await Promise.all([
        prisma.class.findFirst({
          where: { id: targetClassId, schoolId, active: true },
          select: { id: true, name: true },
        }),
        prisma.feePlan.findMany({
          where: {
            schoolId,
            academicYearId: enrollment.academicYearId,
            active: true,
            OR: [
              { appliesToAllClasses: true },
              { classes: { some: { classId: targetClassId } } },
            ],
          },
          select: {
            id: true,
            name: true,
            items: {
              select: {
                amount: true,
                installments: { select: { id: true } },
              },
            },
          },
          orderBy: { name: "asc" },
        }),
        prisma.studentFee.findMany({
          where: {
            schoolId,
            studentEnrollmentId: enrollment.id,
            active: true,
          },
          select: {
            id: true,
            feePlanId: true,
            feePlan: { select: { name: true } },
            items: { select: { finalAmount: true } },
          },
        }),
        classChangePaymentBlockers(prisma, schoolId, enrollment.id),
      ]);

    if (!targetClass) {
      throw new Error("Target class not found.");
    }

    const applicablePlanIds = new Set(applicablePlans.map((plan) => plan.id));
    const activeAssignmentsByPlanId = new Map(
      activeAssignments.map((assignment) => [assignment.feePlanId, assignment]),
    );
    const existingApplicableAssignments =
      applicablePlans.length > 0
        ? await prisma.studentFee.findMany({
            where: {
              schoolId,
              studentEnrollmentId: enrollment.id,
              feePlanId: { in: applicablePlans.map((plan) => plan.id) },
            },
            select: {
              feePlanId: true,
              items: { select: { finalAmount: true } },
            },
          })
        : [];
    const existingAssignmentsByPlanId = new Map(
      existingApplicableAssignments.map((assignment) => [
        assignment.feePlanId,
        assignment,
      ]),
    );
    const amountFromItems = (items: Array<{ finalAmount: Prisma.Decimal }>) =>
      items.reduce((total, item) => total + Number(item.finalAmount), 0);

    const deactivatePlans = activeAssignments
      .filter((assignment) => !applicablePlanIds.has(assignment.feePlanId))
      .map((assignment) => ({
        id: assignment.feePlanId,
        name: assignment.feePlan.name,
        amount: amountFromItems(assignment.items),
      }));
    const retainPlans = activeAssignments
      .filter((assignment) => applicablePlanIds.has(assignment.feePlanId))
      .map((assignment) => ({
        id: assignment.feePlanId,
        name: assignment.feePlan.name,
        amount: amountFromItems(assignment.items),
      }));
    const assignPlans = applicablePlans
      .filter((plan) => !activeAssignmentsByPlanId.has(plan.id))
      .map((plan) => {
        const existing = existingAssignmentsByPlanId.get(plan.id);

        return {
          id: plan.id,
          name: plan.name,
          amount: existing
            ? amountFromItems(existing.items)
            : enrollment.student.isRte
              ? 0
              : plan.items.reduce(
                  (total, item) => total + Number(item.amount),
                  0,
                ),
        };
      });
    const configurationMessages = applicablePlans.flatMap((plan) => {
      if (plan.items.length === 0) {
        return [`Fee plan "${plan.name}" has no fee items.`];
      }

      if (plan.items.some((item) => item.installments.length === 0)) {
        return [`Fee plan "${plan.name}" is missing installments.`];
      }

      return [];
    });
    const correction = await inspectPaidClassCorrection(prisma, { schoolId, enrollmentId: enrollment.id, academicYearId: enrollment.academicYearId, targetClassId, isRte: enrollment.student.isRte });
    const blockerMessages = [
      ...paymentBlockers.messages,
      ...configurationMessages,
      ...correction.errors,
    ];

    return {
      fromClass: { id: enrollment.class.id, name: enrollment.class.name },
      toClass: targetClass,
      deactivatePlans,
      retainPlans,
      assignPlans,
      blockers: {
        successfulPayments: paymentBlockers.successfulPayments,
        pendingCashfreeOrders: paymentBlockers.pendingCashfreeOrders,
        pendingDirectUpiSubmissions:
          paymentBlockers.pendingDirectUpiSubmissions,
        messages: blockerMessages,
      },
      paidCorrection: correction.receiptCount > 0 ? { fingerprint: correction.fingerprint, receiptCount: correction.receiptCount, totalPaidPaise: correction.totalPaidPaise, transferredPaise: correction.transferPaise, transferCount: correction.moves.length } : null,
      canChange: blockerMessages.length === 0,
    };
  },

  /* ------------------------------------------------------------------ */
  /* UPDATE                                                             */
  /* ------------------------------------------------------------------ */

  async update(
    id: string,
    schoolId: string,
    input: StudentEnrollmentFormOutput,
    performedByUserId?: string,
  ) {
    const enrollment =
      await studentEnrollmentRepository.findById(
        id,
        schoolId,
      );

    if (!enrollment) {
      throw new Error(
        "Enrollment not found.",
      );
    }

    const duplicate =
      await studentEnrollmentRepository.findFirst({
        schoolId,
        studentId: input.studentId,

        academicYearId: input.academicYearId,

        NOT: {
          id,
        },
      });

    if (duplicate) {
      throw new Error(
        "Student is already enrolled in this academic year.",
      );
    }

    await validateEnrollmentRelations(
      schoolId,
      input,
    );

    try {
      return await runSerializableTransaction(async (tx) => {
        const current = await tx.studentEnrollment.findFirst({ where: { id, schoolId }, select: { studentId: true, academicYearId: true, classId: true, sectionId: true } });
        if (!current || current.studentId !== input.studentId || current.academicYearId !== input.academicYearId) throw new Error("An existing enrollment cannot be reassigned to another student or academic year.");
        if (current.classId !== enrollment.classId || current.sectionId !== enrollment.sectionId) throw new Error("Enrollment placement changed. Reload and review before saving.");
        const conflict = await enrollmentConflictMessage(tx, schoolId, input, id);
        if (conflict) throw new Error(conflict);

        if (current.classId !== input.classId || current.sectionId !== input.sectionId) await freezeLegacyReceiptContext(tx, schoolId, [id]);
        if (enrollment.classId !== input.classId) {
          await reconcileFeesForClassChange(tx, {
            schoolId,
            enrollmentId: enrollment.id,
            academicYearId: input.academicYearId,
            targetClassId: input.classId,
            studentId: enrollment.studentId,
            isRte: enrollment.student.isRte,
            performedByUserId,
            paidApproval: input.paidClassCorrection,
          });
        }

        const saved = await studentEnrollmentRepository.update(
        id,
        schoolId,
        {
          student: {
            connect: {
              id: input.studentId,
            },
          },

          academicYear: {
            connect: {
              id: input.academicYearId,
            },
          },

          class: {
            connect: {
              id: input.classId,
            },
          },

          section: {
            connect: {
              id: input.sectionId,
            },
          },

          rollNo: input.rollNo,

          admissionDate: input.admissionDate
            ? new Date(input.admissionDate)
            : null,

          active: input.active,
        },
        tx,
      );

      /* -------------------------------------------------------------- */
      /* DETECT CHANGES                                                 */
      /* -------------------------------------------------------------- */

      const changes: Record<
        string,
        {
          from: string | number | boolean | null;
          to: string | number | boolean | null;
        }
      > = {};

      if (enrollment.academicYearId !== saved.academicYearId) {
        changes.academicYear = {
          from: enrollment.academicYear.name,
          to: saved.academicYear.name,
        };
      }

      if (enrollment.classId !== saved.classId) {
        changes.class = {
          from: enrollment.class.name,
          to: saved.class.name,
        };
      }

      if (enrollment.sectionId !== saved.sectionId) {
        changes.section = {
          from: enrollment.section.name,
          to: saved.section.name,
        };
      }

      if (enrollment.rollNo !== saved.rollNo) {
        changes.rollNo = {
          from: enrollment.rollNo,
          to: saved.rollNo,
        };
      }

      if (
        enrollment.admissionDate?.getTime() !==
        saved.admissionDate?.getTime()
      ) {
        changes.admissionDate = {
          from: enrollment.admissionDate?.toISOString() ?? null,
          to: saved.admissionDate?.toISOString() ?? null,
        };
      }

      if (enrollment.active !== saved.active) {
        changes.active = {
          from: enrollment.active,
          to: saved.active,
        };
      }

      /* -------------------------------------------------------------- */
      /* ACTIVITY                                                        */
      /* -------------------------------------------------------------- */

      if (Object.keys(changes).length > 0) {
        await studentActivityService.create(
          {
            schoolId,
            studentId: saved.studentId,
            enrollmentId: saved.id,

            type: "ENROLLMENT_CHANGED",

            title: "Student enrollment updated",

            description: Object.entries(changes)
              .map(([field, change]) => {
                const label = field
                  .replace(/([A-Z])/g, " $1")
                  .replace(/^./, (char) => char.toUpperCase());

                const from = change.from ?? "—";
                const to = change.to ?? "—";

                return `${label}: ${from} → ${to}`;
              })
              .join(" | "),

            metadata: {
              changes,
            },
            performedByUserId,
          },
          tx,
        );
      }

        return saved;
      });
    } catch (error) {
      return rethrowEnrollmentConstraint(error, schoolId, input, id);
    }
  },

  /* ------------------------------------------------------------------ */
  /* PROMOTION PREVIEW                                                  */
  /* ------------------------------------------------------------------ */

  async previewPromotion(schoolId: string, input: PromotionInput) {
    if (input.studentIds.length === 0) {
      throw new Error("Select at least one student.");
    }

    if (input.sourceAcademicYearId === input.targetAcademicYearId) {
      throw new Error("Source and target academic year must be different.");
    }

    if (input.decision === "DETAIN" && input.targetClassId !== input.sourceClassId) {
      throw new Error("Detained students must remain in the same class.");
    }

    const [sourceAcademicYear, targetAcademicYear, targetClass, targetSection, sourceEnrollments] =
      await Promise.all([
        academicYearRepository.findById(input.sourceAcademicYearId, schoolId),
        academicYearRepository.findById(input.targetAcademicYearId, schoolId),
        classRepository.findById(input.targetClassId, schoolId),
        sectionRepository.findById(input.targetSectionId, schoolId),
        prisma.studentEnrollment.findMany({
          where: {
            schoolId,
            studentId: { in: input.studentIds },
            academicYearId: input.sourceAcademicYearId,
            classId: input.sourceClassId,
            sectionId: input.sourceSectionId,
            active: true,
            student: { status: "ACTIVE" },
          },
          select: {
            id: true,
            studentId: true,
            student: {
              select: { admissionNo: true, fullName: true },
            },
          },
        }),
      ]);

    if (!sourceAcademicYear) throw new Error("Source academic year not found.");
    if (!targetAcademicYear) throw new Error("Target academic year not found.");
    const yearError = promotionYearError(sourceAcademicYear, targetAcademicYear);
    if (yearError) throw new Error(yearError);
    if (!targetClass) throw new Error("Target class not found.");
    if (!targetSection || targetSection.classId !== input.targetClassId) {
      throw new Error("Target section does not belong to the selected target class.");
    }
    if (sourceEnrollments.length !== input.studentIds.length) {
      throw new Error(
        "One or more selected students do not belong to the selected source class and section.",
      );
    }

    const enrollmentIds = sourceEnrollments.map((item) => item.id);
    const [existingTargets, dueInstallments, examSchedules] = await Promise.all([
      prisma.studentEnrollment.findMany({
        where: {
          schoolId,
          academicYearId: input.targetAcademicYearId,
          studentId: { in: input.studentIds },
        },
        select: { studentId: true },
      }),
      prisma.studentFeeInstallment.findMany({
        where: {
          status: { in: ["PENDING", "PARTIAL"] },
          studentFeeItem: {
            studentFee: {
              schoolId,
              studentEnrollmentId: { in: enrollmentIds },
            },
          },
        },
        select: {
          payableAmount: true,
          paidAmount: true,
          studentFeeItem: {
            select: {
              studentFee: { select: { studentEnrollmentId: true } },
            },
          },
        },
      }),
      prisma.examSchedule.findMany({
        where: {
          schoolId,
          classId: input.sourceClassId,
          OR: [{ sectionId: null }, { sectionId: input.sourceSectionId }],
          exam: {
            schoolId,
            academicYearId: input.sourceAcademicYearId,
            active: true,
            status: { in: ["PUBLISHED", "COMPLETED"] },
          },
        },
        select: {
          id: true,
          passMarks: true,
          exam: { select: { id: true, status: true } },
        },
      }),
    ]);

    const completedSchedules = examSchedules.filter(
      (schedule) => schedule.exam.status === "COMPLETED",
    );
    const marks = completedSchedules.length
      ? await prisma.studentExamMark.findMany({
          where: {
            schoolId,
            studentEnrollmentId: { in: enrollmentIds },
            examScheduleId: { in: completedSchedules.map((item) => item.id) },
          },
          select: {
            studentEnrollmentId: true,
            examScheduleId: true,
            marksObtained: true,
            status: true,
          },
        })
      : [];

    const enrollmentToStudent = new Map(
      sourceEnrollments.map((item) => [item.id, item.studentId]),
    );
    const passMarks = new Map(
      completedSchedules.map((item) => [item.id, item.passMarks]),
    );
    const failedStudentIds = new Set<string>();

    for (const mark of marks) {
      const studentId = enrollmentToStudent.get(mark.studentEnrollmentId);
      const required = passMarks.get(mark.examScheduleId);
      if (
        studentId &&
        (mark.status === "ABSENT" ||
          (required !== null &&
            mark.marksObtained !== null &&
            Number(mark.marksObtained) < Number(required)))
      ) {
        failedStudentIds.add(studentId);
      }
    }

    const dueEnrollmentIds = new Set(
      dueInstallments.map((item) => item.studentFeeItem.studentFee.studentEnrollmentId),
    );
    const outstandingAmount = dueInstallments.reduce(
      (sum, item) => sum + Number(item.payableAmount) - Number(item.paidAmount),
      0,
    );
    const expectedCompletedMarks = completedSchedules.length * sourceEnrollments.length;
    const openExamIds = new Set(
      examSchedules
        .filter((schedule) => schedule.exam.status !== "COMPLETED")
        .map((schedule) => schedule.exam.id),
    );

    const readiness = await targetYearReadiness(
      schoolId,
      input.targetAcademicYearId,
      [input.targetClassId],
    );

    return {
      decision: input.decision,
      selected: sourceEnrollments.length,
      eligible: sourceEnrollments.length - existingTargets.length,
      alreadyEnrolled: existingTargets.length,
      feeWarnings: {
        students: dueEnrollmentIds.size,
        installments: dueInstallments.length,
        outstandingAmount,
      },
      resultWarnings: {
        openExams: openExamIds.size,
        missingCompletedMarks: Math.max(0, expectedCompletedMarks - marks.length),
        studentsBelowPassMark: failedStudentIds.size,
      },
      sourceYearEnded: sourceAcademicYear.endDate < new Date(),
      targetYearActive: targetAcademicYear.active,
      readiness,
      sourceAcademicYearName: sourceAcademicYear.name,
      targetAcademicYearName: targetAcademicYear.name,
      targetClassName: targetClass.name,
      targetSectionName: targetSection.name,
    };
  },

  async previewSchoolPromotion(schoolId: string, input: SchoolPromotionInput) {
    const plan = await buildSchoolPromotionPlan(schoolId, input);
    const eligibleStudentIds = plan.groups.flatMap((group) => group.studentIds);
    const enrollmentIds = plan.enrollments.map((item) => item.id);
    const [existingTargets, dueInstallments, examSchedules] = await Promise.all([
      prisma.studentEnrollment.count({
        where: {
          schoolId,
          academicYearId: input.targetAcademicYearId,
          studentId: { in: eligibleStudentIds },
        },
      }),
      prisma.studentFeeInstallment.findMany({
        where: {
          status: { in: ["PENDING", "PARTIAL"] },
          studentFeeItem: {
            studentFee: { schoolId, studentEnrollmentId: { in: enrollmentIds } },
          },
        },
        select: {
          payableAmount: true,
          paidAmount: true,
          studentFeeItem: {
            select: { studentFee: { select: { studentEnrollmentId: true } } },
          },
        },
      }),
      prisma.examSchedule.findMany({
        where: {
          schoolId,
          exam: {
            schoolId,
            academicYearId: input.sourceAcademicYearId,
            active: true,
            status: { in: ["PUBLISHED", "COMPLETED"] },
          },
        },
        select: {
          id: true,
          classId: true,
          sectionId: true,
          passMarks: true,
          exam: { select: { id: true, status: true } },
        },
      }),
    ]);

    const completedSchedules = examSchedules.filter((item) => item.exam.status === "COMPLETED");
    const marks = completedSchedules.length
      ? await prisma.studentExamMark.findMany({
          where: {
            schoolId,
            studentEnrollmentId: { in: enrollmentIds },
            examScheduleId: { in: completedSchedules.map((item) => item.id) },
          },
          select: {
            studentEnrollmentId: true,
            examScheduleId: true,
            status: true,
            marksObtained: true,
          },
        })
      : [];

    const enrollmentById = new Map(plan.enrollments.map((item) => [item.id, item]));
    const schedulesById = new Map(completedSchedules.map((item) => [item.id, item]));
    const failedStudents = new Set<string>();
    for (const mark of marks) {
      const enrollment = enrollmentById.get(mark.studentEnrollmentId);
      const schedule = schedulesById.get(mark.examScheduleId);
      if (!enrollment || !schedule) continue;
      if (
        mark.status === "ABSENT" ||
        (schedule.passMarks !== null &&
          mark.marksObtained !== null &&
          Number(mark.marksObtained) < Number(schedule.passMarks))
      ) {
        failedStudents.add(enrollment.studentId);
      }
    }

    const classWideScheduleCount = new Map<string, number>();
    const sectionScheduleCount = new Map<string, number>();
    for (const schedule of completedSchedules) {
      if (schedule.sectionId === null) {
        classWideScheduleCount.set(
          schedule.classId,
          (classWideScheduleCount.get(schedule.classId) ?? 0) + 1,
        );
      } else {
        const key = `${schedule.classId}:${schedule.sectionId}`;
        sectionScheduleCount.set(key, (sectionScheduleCount.get(key) ?? 0) + 1);
      }
    }
    const expectedMarks = plan.enrollments.reduce(
      (total, enrollment) =>
        total +
        (classWideScheduleCount.get(enrollment.classId) ?? 0) +
        (sectionScheduleCount.get(`${enrollment.classId}:${enrollment.sectionId}`) ?? 0),
      0,
    );
    const dueEnrollmentIds = new Set(
      dueInstallments.map((item) => item.studentFeeItem.studentFee.studentEnrollmentId),
    );
    const graduatingEnrollmentIds = new Set(
      plan.graduatingEnrollments.map((item) => item.id),
    );
    const graduatingDueInstallments = dueInstallments.filter((item) =>
      graduatingEnrollmentIds.has(item.studentFeeItem.studentFee.studentEnrollmentId),
    );

    const readiness = await targetYearReadiness(
      schoolId,
      input.targetAcademicYearId,
      [...new Set(plan.groups.map((group) => group.targetClassId))],
    );

    return {
      selected: plan.enrollments.length,
      eligible: Math.max(0, eligibleStudentIds.length - existingTargets),
      alreadyEnrolled: existingTargets,
      graduatingStudents: plan.graduatingStudents,
      unmappedStudents: plan.unmappedStudents,
      sourceYearEnded: plan.sourceYear.endDate < new Date(),
      targetYearActive: plan.targetYear.active,
      readiness,
      sourceAcademicYearName: plan.sourceYear.name,
      targetAcademicYearName: plan.targetYear.name,
      feeWarnings: {
        students: dueEnrollmentIds.size,
        installments: dueInstallments.length,
        outstandingAmount: dueInstallments.reduce(
          (sum, item) => sum + Number(item.payableAmount) - Number(item.paidAmount),
          0,
        ),
      },
      graduatingFeeWarnings: {
        students: new Set(
          graduatingDueInstallments.map(
            (item) => item.studentFeeItem.studentFee.studentEnrollmentId,
          ),
        ).size,
        installments: graduatingDueInstallments.length,
        outstandingAmount: graduatingDueInstallments.reduce(
          (sum, item) => sum + Number(item.payableAmount) - Number(item.paidAmount),
          0,
        ),
      },
      resultWarnings: {
        openExams: new Set(
          examSchedules.filter((item) => item.exam.status !== "COMPLETED").map((item) => item.exam.id),
        ).size,
        missingCompletedMarks: Math.max(0, expectedMarks - marks.length),
        studentsBelowPassMark: failedStudents.size,
      },
      mappings: plan.groups.map((group) => ({
        source: `${group.sourceClassName} — ${group.sourceSectionName}`,
        target: `${group.targetClassName} — ${group.targetSectionName}`,
        students: group.studentIds.length,
      })),
    };
  },

  async promoteSchool(
    schoolId: string,
    input: SchoolPromotionInput,
    performedByUserId?: string,
  ) {
    const plan = await buildSchoolPromotionPlan(schoolId, input);
    const yearError = promotionYearError(plan.sourceYear, plan.targetYear, true);
    if (yearError) throw new Error(yearError);

    return withTransactionRetry(() =>
      prisma.$transaction(
        async (tx) => {
          const activeTarget = await tx.academicYear.findFirst({
            where: { id: input.targetAcademicYearId, schoolId, active: true },
            select: { id: true },
          });
          if (!activeTarget) {
            throw new Error(
              `Activate ${plan.targetYear.name} before promoting students.`,
            );
          }

          const summary = {
            created: 0,
            skipped: 0,
            graduatingStudents: plan.graduatingStudents,
            graduatedStudents: 0,
            graduationSkipped: 0,
            unmappedStudents: plan.unmappedStudents,
            groups: [] as Array<{
              source: string;
              target: string;
              created: number;
              skipped: number;
              studentIds: string[];
            }>,
          };

          for (const group of plan.groups) {
            const groupInput: PromotionInput = {
              studentIds: group.studentIds,
              sourceAcademicYearId: input.sourceAcademicYearId,
              sourceClassId: group.sourceClassId,
              sourceSectionId: group.sourceSectionId,
              targetAcademicYearId: input.targetAcademicYearId,
              targetClassId: group.targetClassId,
              targetSectionId: group.targetSectionId,
              decision: "PROMOTE",
            };
            const result = await promoteGroupInTransaction(
              schoolId,
              groupInput,
              performedByUserId,
              tx,
            );
            summary.created += result.created.length;
            summary.skipped += result.skipped.length;
            summary.groups.push({
              source: `${group.sourceClassName} — ${group.sourceSectionName}`,
              target: `${group.targetClassName} — ${group.targetSectionName}`,
              created: result.created.length,
              skipped: result.skipped.length,
              studentIds: result.created.map((student) => student.studentId),
            });
          }

          if (input.graduateFinalClass && plan.graduatingEnrollments.length > 0) {
            const graduatingStudentIds = plan.graduatingEnrollments.map(
              (enrollment) => enrollment.studentId,
            );
            const existingTargetEnrollments = await tx.studentEnrollment.findMany({
              where: {
                schoolId,
                academicYearId: input.targetAcademicYearId,
                studentId: { in: graduatingStudentIds },
              },
              select: { studentId: true },
            });
            const alreadyEnrolled = new Set(
              existingTargetEnrollments.map((enrollment) => enrollment.studentId),
            );
            const graduates = plan.graduatingEnrollments.filter(
              (enrollment) => !alreadyEnrolled.has(enrollment.studentId),
            );

            if (graduates.length > 0) {
              const enrollmentUpdate = await tx.studentEnrollment.updateMany({
                where: {
                  schoolId,
                  id: { in: graduates.map((enrollment) => enrollment.id) },
                  active: true,
                },
                data: { active: false },
              });
              if (enrollmentUpdate.count !== graduates.length) {
                throw new Error(
                  "One or more final-class enrollments changed during graduation. The rollover was not applied.",
                );
              }

              const studentUpdate = await tx.student.updateMany({
                where: {
                  schoolId,
                  id: { in: graduates.map((enrollment) => enrollment.studentId) },
                  status: "ACTIVE",
                },
                data: { status: "ALUMNI" },
              });
              if (studentUpdate.count !== graduates.length) {
                throw new Error(
                  "One or more final-class student statuses changed during graduation. The rollover was not applied.",
                );
              }

              for (const graduate of graduates) {
                await studentActivityService.create(
                  {
                    schoolId,
                    studentId: graduate.studentId,
                    enrollmentId: graduate.id,
                    type: "STATUS_CHANGED",
                    title: "Student graduated",
                    description: `Final-class enrollment in ${graduate.class.name} — ${graduate.section.name} for ${plan.sourceYear.name} completed. Student marked as alumni.`,
                    sourceType: "ACADEMIC_YEAR_GRADUATION",
                    sourceId: graduate.id,
                    metadata: {
                      graduation: true,
                      fromStatus: "ACTIVE",
                      toStatus: "ALUMNI",
                      sourceAcademicYearId: input.sourceAcademicYearId,
                      sourceEnrollmentId: graduate.id,
                      feeClearanceRequired: false,
                    },
                    performedByUserId,
                  },
                  tx,
                );
              }
            }

            summary.graduatedStudents = graduates.length;
            summary.graduationSkipped = alreadyEnrolled.size;
          }

          return summary;
        },
        {
          isolationLevel: "Serializable",
          maxWait: 10_000,
          timeout: 120_000,
        },
      ),
    );
  },

  async previewPromotionImport(schoolId: string, rows: PromotionImportRow[]) {
    if (rows.length === 0) throw new Error("No promotion rows were provided.");
    if (rows.length > 5_000) throw new Error("A promotion file can contain up to 5,000 rows.");
    const prepared = await preparePromotionImport(schoolId, rows);
    if (prepared.errors.length > 0) {
      return {
        total: rows.length,
        valid: rows.length - prepared.errors.length,
        errors: prepared.errors,
        eligible: 0,
        alreadyEnrolled: 0,
        feeWarnings: { students: 0, installments: 0, outstandingAmount: 0 },
        resultWarnings: { openExams: 0, missingCompletedMarks: 0, studentsBelowPassMark: 0 },
        mappings: [],
      };
    }

    const previews = [];
    for (let index = 0; index < prepared.groups.length; index += 4) {
      previews.push(
        ...(await Promise.all(
          prepared.groups.slice(index, index + 4).map((group) =>
            studentEnrollmentService.previewPromotion(schoolId, group),
          ),
        )),
      );
    }

    return {
      total: rows.length,
      valid: rows.length,
      errors: prepared.errors,
      eligible: previews.reduce((sum, item) => sum + item.eligible, 0),
      alreadyEnrolled: previews.reduce((sum, item) => sum + item.alreadyEnrolled, 0),
      feeWarnings: {
        students: previews.reduce((sum, item) => sum + item.feeWarnings.students, 0),
        installments: previews.reduce((sum, item) => sum + item.feeWarnings.installments, 0),
        outstandingAmount: previews.reduce((sum, item) => sum + item.feeWarnings.outstandingAmount, 0),
      },
      resultWarnings: {
        openExams: previews.reduce((sum, item) => sum + item.resultWarnings.openExams, 0),
        missingCompletedMarks: previews.reduce((sum, item) => sum + item.resultWarnings.missingCompletedMarks, 0),
        studentsBelowPassMark: previews.reduce((sum, item) => sum + item.resultWarnings.studentsBelowPassMark, 0),
      },
      mappings: previews.map((item) => ({
        decision: item.decision,
        target: `${item.targetAcademicYearName} · ${item.targetClassName} — ${item.targetSectionName}`,
        students: item.selected,
      })),
    };
  },

  async importPromotions(
    schoolId: string,
    rows: PromotionImportRow[],
    performedByUserId?: string,
  ) {
    if (rows.length === 0) throw new Error("No promotion rows were provided.");
    if (rows.length > 500) throw new Error("Maximum 500 promotion rows per batch.");
    const prepared = await preparePromotionImport(schoolId, rows);
    if (prepared.errors.length > 0) {
      const first = prepared.errors[0];
      throw new Error(`Row ${first.row}: ${first.message}`);
    }

    const results = [];
    for (let index = 0; index < prepared.groups.length; index += 4) {
      results.push(
        ...(await Promise.all(
          prepared.groups.slice(index, index + 4).map((group) =>
            studentEnrollmentService.promote(schoolId, group, performedByUserId),
          ),
        )),
      );
    }
    return {
      created: results.reduce((sum, item) => sum + item.created, 0),
      skipped: results.reduce((sum, item) => sum + item.skipped, 0),
      errors: [],
    };
  },

  /* ------------------------------------------------------------------ */
  /* PROMOTE STUDENTS                                                   */
  /* ------------------------------------------------------------------ */

  async promote(
    schoolId: string,
    input: PromotionInput,
    performedByUserId?: string,
  ) {
    if (input.studentIds.length === 0) {
      throw new Error(
        "Select at least one student to promote.",
      );
    }

    if (
      input.sourceAcademicYearId ===
      input.targetAcademicYearId
    ) {
      throw new Error(
        "Source and target academic year must be different.",
      );
    }

    if (input.decision === "DETAIN" && input.targetClassId !== input.sourceClassId) {
      throw new Error("Detained students must remain in the same class.");
    }

    /*
     * --------------------------------------------------------------
     * Validate target academic year
     * --------------------------------------------------------------
     */

    const [sourceAcademicYear, targetAcademicYear] = await Promise.all([
      academicYearRepository.findById(input.sourceAcademicYearId, schoolId),
      academicYearRepository.findById(input.targetAcademicYearId, schoolId),
    ]);

    if (!sourceAcademicYear) {
      throw new Error(
        "Source academic year not found.",
      );
    }

    if (!targetAcademicYear) {
      throw new Error(
        "Target academic year not found.",
      );
    }

    const yearError = promotionYearError(
      sourceAcademicYear,
      targetAcademicYear,
      true,
    );
    if (yearError) throw new Error(yearError);

    /*
     * --------------------------------------------------------------
     * Validate target class
     * --------------------------------------------------------------
     */

    const targetClass =
      await classRepository.findById(
        input.targetClassId,
        schoolId,
      );

    if (!targetClass) {
      throw new Error(
        "Target class not found.",
      );
    }

    /*
     * --------------------------------------------------------------
     * Validate target section
     * --------------------------------------------------------------
     */

    const targetSection =
      await sectionRepository.findById(
        input.targetSectionId,
        schoolId,
      );

    if (!targetSection) {
      throw new Error(
        "Target section not found.",
      );
    }

    if (
      targetSection.classId !==
      input.targetClassId
    ) {
      throw new Error(
        "Target section does not belong to the selected target class.",
      );
    }

    /*
     * --------------------------------------------------------------
     * Validate source enrollments
     * --------------------------------------------------------------
     */

    const sourceEnrollments =
      await studentEnrollmentRepository.list(
        {
          schoolId,

          studentId: {
            in: input.studentIds,
          },

          academicYearId:
            input.sourceAcademicYearId,

          classId:
            input.sourceClassId,

          sectionId:
            input.sourceSectionId,

          active: true,
        },
        {
          take: input.studentIds.length,
        },
      );

    if (
      sourceEnrollments.length !==
      input.studentIds.length
    ) {
      throw new Error(
        "One or more selected students do not belong to the selected source class and section.",
      );
    }

    /*
     * --------------------------------------------------------------
     * Perform promotion
     * --------------------------------------------------------------
     */

    const result = await withTransactionRetry(() =>
      prisma.$transaction(
        async (tx) => {
          const activeTarget = await tx.academicYear.findFirst({
            where: { id: input.targetAcademicYearId, schoolId, active: true },
            select: { id: true },
          });
          if (!activeTarget) {
            throw new Error(`Activate ${targetAcademicYear.name} before promoting students.`);
          }
          return promoteGroupInTransaction(
            schoolId,
            input,
            performedByUserId,
            tx,
          );
        },
        {
          isolationLevel: "Serializable",
          maxWait: 10_000,
          timeout: 30_000,
        },
      ),
    );

    return {
      decision: input.decision,
      created: result.created.length,

      skipped: result.skipped.length,

      students: result.created.map(
        (enrollment) => ({
          studentId:
            enrollment.studentId,

          admissionNo:
            enrollment.student.admissionNo,

          fullName:
            enrollment.student.fullName,

          rollNo:
            enrollment.rollNo,

          className:
            enrollment.class.name,

          sectionName:
            enrollment.section.name,

          academicYearName:
            enrollment.academicYear.name,
        }),
      ),

      skippedStudents:
        result.skipped,
    };
  },

  /* ------------------------------------------------------------------ */
  /* OPTIONS                                                            */
  /* ------------------------------------------------------------------ */

  async options(
  schoolId: string,
  filters?: {
    academicYearId?: string;
    classId?: string;
    sectionId?: string;
  },
) {
  return studentEnrollmentRepository.options(
    schoolId,
    filters,
  );
},
};
