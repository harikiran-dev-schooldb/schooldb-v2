import { studentRepository } from "../repositories/student.repository";
import { StudentFormOutput } from "../schemas/student.schema";
import { StudentStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { ListQuery } from "@/types/query";
import { studentActivityService } from "./student-activity.service";
import { safelyProvisionStudentLogin } from "@/features/auth/account-provisioning";
import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { syncStudentRteWaivers } from "@/features/student-fees/services/rte-waiver.service";
import { ApiError } from "@/lib/errors";
import { STUDENT_SORT_COLUMNS, type StudentSortColumn } from "@/lib/student-directory-sort";
import { contactPrivacyEnforced } from "@/features/contact-access/enforcement";
import { redactContactPhones } from "@/features/contact-access/preview";

type StudentCreateInput = Pick<
  StudentFormOutput,
  "admissionNo" | "fullName" | "gender" | "dob" | "phone" | "email" | "status"
> &
  Partial<StudentFormOutput>;

function studentUsername(admissionNo: string) {
  return `STD_${admissionNo.trim()}`;
}

const protectedContactFields = ["phone", "alternatePhone", "email", "address", "city", "district", "state", "pincode", "country", "fatherPhone", "fatherEmail", "motherPhone", "motherEmail", "guardianPhone", "doctorPhone"] as const;

async function assertPlaintextContactsAllowed(schoolId: string, input: Partial<StudentFormOutput>) {
  const policy = await prisma.schoolPrivacyPolicy.findUnique({ where: { schoolId }, select: { mode: true } });
  if (!policy || policy.mode === "STANDARD") return;
  const submitted = protectedContactFields.some((field) => {
    const value = input[field];
    return typeof value === "string" && value.trim().length > 0;
  });
  if (submitted || input.whatsappOptIn) {
    throw new ApiError(400, policy.mode === "NO_COLLECTION" ? "Protected contact collection is disabled for this school." : "Encrypt protected contact information on an authorized vault device before submitting it.");
  }
}

export const studentService = {
  async list(
    schoolId: string,
    query: ListQuery & {
      protectContacts?: boolean;
      teacherScope?: Array<{ classId: string; sectionId: string }>;
    },
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const privacyEnforced = query.protectContacts === true || await contactPrivacyEnforced(schoolId);
    if (query.sortBy && !(STUDENT_SORT_COLUMNS as readonly string[]).includes(query.sortBy)) throw new ApiError(400, "Unsupported student sort column.");

    const classScope = query.branchId
      ? { branchId: query.branchId }
      : query.syllabusId
        ? { branch: { syllabusId: query.syllabusId } }
        : undefined;
    const where: Prisma.StudentWhereInput = {
      schoolId,

      status: query.status ?? StudentStatus.ACTIVE,
      ...(query.gender ? { gender: query.gender } : {}),

      ...(query.isRte !== undefined ? { isRte: query.isRte } : {}),

      ...(query.teacherScope
        ? {
            enrollments: {
              some: {
                active: true,
                OR: query.teacherScope.map((scope) => ({
                  classId: scope.classId,
                  sectionId: scope.sectionId,
                })),
                ...(query.classId && { classId: query.classId }),
                ...(query.sectionId && { sectionId: query.sectionId }),
                ...(classScope ? { class: classScope } : {}),
              },
            },
          }
        : (query.classId || query.sectionId || classScope) && {
            enrollments: {
              some: {
                active: true,
                ...(query.classId && { classId: query.classId }),
                ...(query.sectionId && { sectionId: query.sectionId }),
                ...(classScope ? { class: classScope } : {}),
              },
            },
          }),

      ...(query.search && {
        OR: [
          {
            admissionNo: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            fullName: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          ...(privacyEnforced ? [] : [
          {
            phone: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            alternatePhone: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            fatherPhone: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            motherPhone: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          {
            guardianPhone: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
          ]),
        ],
      }),
    };

    const [students, total] = await Promise.all([
      studentRepository.list(where, {
        // Masked contacts have no visible sort value; do not order by hidden plaintext.
        sortBy: (privacyEnforced || process.env.SCHOOLDB_SERVER_CONTACT_KEYS) && query.sortBy === "phone" ? undefined : query.sortBy as StudentSortColumn | undefined,
        sortOrder: query.sortOrder,
        enrollmentWhere: { active: true, ...(query.classId ? { classId: query.classId } : {}), ...(query.sectionId ? { sectionId: query.sectionId } : {}), ...(classScope ? { class: classScope } : {}), ...(query.teacherScope ? { OR: query.teacherScope } : {}) },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),

      studentRepository.count(where),
    ]);

    return {
      data: students.map(({ enrollments, ...student }) => {
        const enrollment = enrollments[0];

        return {
          ...(privacyEnforced ? redactContactPhones(student) : student),
          dob: student.dob ? student.dob.toISOString() : null,
          bloodGroup: student.bloodGroup ?? null,
          rollNo: enrollment?.rollNo ?? null,
          className: enrollment?.class.name ?? null,
          sectionName: enrollment?.section.name ?? null,
        };
      }),

      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  },

  /* ---------------------------------------------------------------------- */
  /* Create                                                                 */
  /* ---------------------------------------------------------------------- */

  async create(schoolId: string, input: StudentCreateInput, performedByUserId?: string) {
    await assertPlaintextContactsAllowed(schoolId, input);
    const exists = await studentRepository.findByAdmissionNo(
      schoolId,
      input.admissionNo,
    );

    if (exists) {
      throw new Error("Admission number already exists.");
    }

    /* -------------------------------------------------------------- */
    /* Create student                                                  */
    /* -------------------------------------------------------------- */

    const normalized: StudentFormOutput = {
      joinedDate: null,
      alternatePhone: null,
      imageUrl: null,
      studentAadhar: null,
      apaarId: null,
      penNo: null,
      emisNo: null,
      bloodGroup: null,
      nationality: null,
      motherTongue: null,
      religion: null,
      category: null,
      caste: null,
      subCaste: null,
      address: null,
      city: null,
      district: null,
      state: null,
      pincode: null,
      country: null,
      fatherName: null,
      fatherPhone: null,
      fatherEmail: null,
      fatherAadhar: null,
      fatherOccupation: null,
      fatherQualification: null,
      fatherIncome: null,
      motherName: null,
      motherPhone: null,
      motherEmail: null,
      motherAadhar: null,
      motherOccupation: null,
      motherQualification: null,
      motherIncome: null,
      guardianName: null,
      guardianPhone: null,
      guardianRelation: null,
      doctorName: null,
      doctorPhone: null,
      medicalConditions: null,
      allergies: null,
      isRte: false,
      hostelRequired: false,
      transportRequired: false,
      whatsappOptIn: false,
      remarks: null,
      ...input,
    };
    const { dob, joinedDate, whatsappOptIn, ...studentData } = normalized;

    const student = await studentRepository.create({
      ...studentData,
      whatsappOptIn,
      whatsappOptInAt: whatsappOptIn ? new Date() : null,
      username: studentUsername(normalized.admissionNo),
      dob: new Date(`${dob}T00:00:00`),
      joinedDate: joinedDate ? new Date(`${joinedDate}T00:00:00`) : null,

      school: {
        connect: {
          id: schoolId,
        },
      },
    });

    /* -------------------------------------------------------------- */
    /* Create activity                                                 */
    /* -------------------------------------------------------------- */

    await studentActivityService.create({
      schoolId,

      studentId: student.id,
      performedByUserId,

      type: "STUDENT_CREATED",

      title: "Student profile created",

      description: `Student ${student.admissionNo}${
        student.fullName ? ` — ${student.fullName}` : ""
      } was added to SchoolDB.`,
    });

    const loginAccess = await safelyProvisionStudentLogin(student.id, schoolId);
    return { ...student, loginAccess };
  },

  /* ---------------------------------------------------------------------- */
  /* Get                                                                    */
  /* ---------------------------------------------------------------------- */

  async get(id: string, schoolId: string) {
    const student = await studentRepository.findById(id, schoolId);

    if (!student) {
      throw new Error("Student not found.");
    }

    return student;
  },

  /* ---------------------------------------------------------------------- */
  /* Update                                                                 */
  /* ---------------------------------------------------------------------- */

  async update(id: string, schoolId: string, input: StudentFormOutput, performedByUserId?: string, preserveContacts = false) {
    await assertPlaintextContactsAllowed(schoolId, input);
    const student = await studentRepository.findById(id, schoolId);

    if (!student) {
      throw new Error("Student not found.");
    }

    const duplicate = await studentRepository.findFirst({
      schoolId,

      admissionNo: input.admissionNo,

      NOT: {
        id,
      },
    });

    if (duplicate) {
      throw new Error("Admission number already exists.");
    }

    /* -------------------------------------------------------------- */
    /* Update student                                                  */
    /* -------------------------------------------------------------- */

    const { dob, joinedDate, whatsappOptIn, phone, alternatePhone, fatherPhone, motherPhone, guardianPhone, ...studentData } = input;
    // A preview-masked edit form must never erase existing contact values.
    const contactsReadOnly = preserveContacts || await contactPrivacyEnforced(schoolId);
    const contactUpdates = contactsReadOnly ? {} : { phone, alternatePhone, fatherPhone, motherPhone, guardianPhone };
    if (contactsReadOnly) {
      for (const field of protectedContactFields) delete (studentData as Record<string, unknown>)[field];
    }

    const updated = await studentRepository.update(id, schoolId, {
      ...studentData,
      ...contactUpdates,
      whatsappOptIn: contactsReadOnly ? student.whatsappOptIn : whatsappOptIn,
      whatsappOptInAt:
        contactsReadOnly ? student.whatsappOptInAt : whatsappOptIn
          ? student.whatsappOptInAt ?? new Date()
          : null,
      username: studentUsername(input.admissionNo),
      dob: new Date(`${dob}T00:00:00`),
      joinedDate: joinedDate ? new Date(`${joinedDate}T00:00:00`) : null,
    });

    if (student.isRte !== updated.isRte) {
      await prisma.$transaction((tx) =>
        syncStudentRteWaivers(tx, schoolId, id, updated.isRte),
      );
    }

    /* -------------------------------------------------------------- */
    /* Activity                                                        */
    /* -------------------------------------------------------------- */

    const parentFields = [
      "fatherName", "fatherPhone", "fatherEmail", "fatherOccupation",
      "fatherQualification", "fatherIncome", "fatherAadhar",
      "motherName", "motherPhone", "motherEmail", "motherOccupation",
      "motherQualification", "motherIncome", "motherAadhar",
      "guardianName", "guardianPhone", "guardianRelation",
    ] as const;
    const fieldLabels = {
      admissionNo: "Admission number",
      fullName: "Student name",
      gender: "Gender",
      dob: "Date of birth",
      joinedDate: "Joined date",
      phone: "Phone",
      alternatePhone: "Alternate phone",
      email: "Email",
      imageUrl: "Profile image",
      status: "Status",
      studentAadhar: "Student Aadhaar",
      apaarId: "APAAR ID",
      penNo: "PEN number",
      emisNo: "EMIS number",
      bloodGroup: "Blood group",
      nationality: "Nationality",
      motherTongue: "Mother tongue",
      religion: "Religion",
      category: "Category",
      caste: "Caste",
      subCaste: "Sub-caste",
      address: "Address",
      city: "City",
      district: "District",
      state: "State",
      pincode: "PIN code",
      country: "Country",
      fatherName: "Father name",
      fatherPhone: "Father phone",
      fatherEmail: "Father email",
      fatherOccupation: "Father occupation",
      fatherQualification: "Father qualification",
      fatherIncome: "Father income",
      fatherAadhar: "Father Aadhaar",
      motherName: "Mother name",
      motherPhone: "Mother phone",
      motherEmail: "Mother email",
      motherOccupation: "Mother occupation",
      motherQualification: "Mother qualification",
      motherIncome: "Mother income",
      motherAadhar: "Mother Aadhaar",
      guardianName: "Guardian name",
      guardianPhone: "Guardian phone",
      guardianRelation: "Guardian relationship",
      doctorName: "Doctor name",
      doctorPhone: "Doctor phone",
      medicalConditions: "Medical conditions",
      allergies: "Allergies",
      isRte: "RTE status",
      hostelRequired: "Hostel requirement",
      transportRequired: "Transport requirement",
      whatsappOptIn: "WhatsApp consent",
      remarks: "Remarks",
    } as const;
    const before = student as unknown as Record<string, unknown>;
    const after = updated as unknown as Record<string, unknown>;
    const normalized = (value: unknown) => {
      if (value instanceof Date) return value.toISOString();
      if (value === null || value === undefined) return null;
      if (typeof value === "object" && "toString" in value) return String(value);
      return value;
    };
    const changedFields = Object.keys(fieldLabels).filter(
      (field) => normalized(before[field]) !== normalized(after[field]),
    ) as Array<keyof typeof fieldLabels>;
    const parentFieldSet = new Set<string>(parentFields);
    const profileChanges = changedFields.filter((field) => !parentFieldSet.has(field));
    const parentChanges = changedFields.filter((field) => parentFieldSet.has(field));

    if (profileChanges.length > 0) {
      const labels = profileChanges.map((field) => fieldLabels[field]);
      await studentActivityService.create({
        schoolId,
        studentId: id,
        performedByUserId,
        type: "PROFILE_UPDATED",
        title: "Student profile updated",
        description: `Updated: ${labels.join(", ")}.`,
        metadata: { fields: profileChanges.map((field) => ({ key: field, label: fieldLabels[field] })) },
      });
    }

    if (parentChanges.length > 0) {
      const labels = parentChanges.map((field) => fieldLabels[field]);
      await studentActivityService.create({
        schoolId,
        studentId: id,
        performedByUserId,
        type: "PARENT_UPDATED",
        title: "Parent information updated",
        description: `Updated: ${labels.join(", ")}.`,
        metadata: { fields: parentChanges.map((field) => ({ key: field, label: fieldLabels[field] })) },
      });
    }

    const loginAccess = await safelyProvisionStudentLogin(updated.id, schoolId);
    return { ...updated, loginAccess };
  },

  /* ---------------------------------------------------------------------- */
  /* Change Status                                                          */
  /* ---------------------------------------------------------------------- */

  async changeStatus(
    id: string,
    schoolId: string,
    status: StudentStatus,
    remarks?: string,
    performedByUserId?: string,
    admissionCancellation = false,
  ) {
    const updated = await runSerializableTransaction(async (tx) => {
    const student = await tx.student.findFirst({ where: { id, schoolId }, select: { status: true, admissionNo: true } });

    if (!student) {
      throw new Error("Student not found.");
    }

    if (student.status === status) {
      throw new Error("Student already has this status.");
    }

    const cancelledEnrollment = admissionCancellation ? await tx.studentEnrollment.findMany({ where: { schoolId, studentId: id, active: true }, select: { id: true }, take: 2 }) : [];
    if (admissionCancellation && (student.status !== StudentStatus.ACTIVE || status !== StudentStatus.INACTIVE || !remarks?.trim() || cancelledEnrollment.length !== 1)) {
      throw new ApiError(409, "Cancellation requires one active enrollment, an active student and a reason.");
    }
    const enrollmentId = cancelledEnrollment[0]?.id;
    let feeAssignmentIds: string[] = [];
    let cancellationBalance: { payablePaise: number; paidPaise: number; outstandingPaise: number } | undefined;
    if (admissionCancellation && enrollmentId) {
      const [orders, submissions, fees] = await Promise.all([
        tx.cashfreePaymentOrder.count({ where: { schoolId, studentEnrollmentId: enrollmentId, feePaymentId: null, status: { in: ["CREATED", "ACTIVE", "REVIEW_REQUIRED"] } } }),
        tx.directUpiPaymentSubmission.count({ where: { schoolId, studentEnrollmentId: enrollmentId, status: "PENDING" } }),
        tx.studentFee.findMany({ where: { schoolId, studentEnrollmentId: enrollmentId, active: true }, select: { id: true } }),
      ]);
      if (orders || submissions) throw new ApiError(409, "Resolve pending online payments before cancelling this admission.");
      feeAssignmentIds = fees.map(fee => fee.id);
      const totals = await tx.studentFeeInstallment.aggregate({ where: { studentFeeItem: { studentFee: { schoolId, studentEnrollmentId: enrollmentId, id: { in: feeAssignmentIds } } } }, _sum: { payableAmount: true, paidAmount: true } });
      const payablePaise = Math.round(Number(totals._sum.payableAmount ?? 0) * 100);
      const paidPaise = Math.round(Number(totals._sum.paidAmount ?? 0) * 100);
      cancellationBalance = { payablePaise, paidPaise, outstandingPaise: Math.max(0, payablePaise - paidPaise) };
    }
      const changed = await tx.student.update({
        where: { id, schoolId },
        data: {
          status,
          statusRemarks: remarks,
          statusChangedAt: new Date(),
        },
      });

      if (status !== StudentStatus.ACTIVE) {
        const endedAt = new Date();

        await Promise.all([
          tx.studentFee.updateMany({
            where: { schoolId, active: true, studentEnrollment: { studentId: id } },
            data: { active: false },
          }),
          tx.studentTransportAssignment.updateMany({
            where: { schoolId, active: true, studentEnrollment: { studentId: id } },
            data: { active: false, endDate: endedAt },
          }),
          tx.parentStudentLink.updateMany({
            where: { schoolId, studentId: id, active: true },
            data: { active: false },
          }),
        ]);

        await tx.studentEnrollment.updateMany({
          where: { schoolId, studentId: id, active: true },
          data: { active: false },
        });
      }

      await tx.studentActivity.create({
        data: {
          schoolId,
          studentId: id,
          performedByUserId,
          type: "STATUS_CHANGED",
          ...(admissionCancellation ? { enrollmentId, sourceType: "ADMISSION_CANCELLATION", sourceId: enrollmentId } : {}),
          title: admissionCancellation ? "Admission cancelled" : "Student status changed",
          description: `Student status changed from ${student.status} to ${status}${
            remarks ? `. Remark: ${remarks}` : "."
          }`,
          metadata: {
            previousStatus: student.status,
            newStatus: status,
            remarks: remarks ?? null,
            operationalAccessClosed: status !== StudentStatus.ACTIVE,
            ...(admissionCancellation ? { admissionCancelled: true, admissionNoAtCancellation: student.admissionNo, feeAssignmentIds, ...(cancellationBalance ? { cancellationBalance } : {}) } : {}),
          },
        },
      });

      return changed;
    });

    const loginAccess = await safelyProvisionStudentLogin(updated.id, schoolId);
    return { ...updated, loginAccess };
  },

  /* ---------------------------------------------------------------------- */
  /* Profile                                                                */
  /* ---------------------------------------------------------------------- */

  async profile(id: string, schoolId: string) {
    const student = await studentRepository.profile(id, schoolId);

    if (!student) {
      throw new Error("Student not found.");
    }

    return student;
  },

  /* ---------------------------------------------------------------------- */
  /* Options                                                                */
  /* ---------------------------------------------------------------------- */

  async options(
    schoolId: string,
    academicYearId: string,
    excludeEnrollmentId?: string,
    mode: "AVAILABLE" | "ENROLLED" = "AVAILABLE",
    classId?: string,
    sectionId?: string,
    syllabusId?: string,
    branchId?: string,
    allowedClassSections?: Array<{ classId: string; sectionId: string }>,
  ) {
    const students = await studentRepository.options(
      schoolId,
      academicYearId,
      excludeEnrollmentId,
      mode,
      classId,
      sectionId,
      syllabusId,
      branchId,
      allowedClassSections,
    );

    return students.map((student) => {
      const enrollment = student.enrollments[0];

      return {
        id: student.id,

        admissionNo: student.admissionNo,

        fullName: student.fullName || "Unnamed Student",

        imageUrl: student.imageUrl,

        label: student.fullName
          ? `${student.admissionNo} — ${student.fullName}`
          : student.admissionNo,

        className: enrollment?.class.name ?? null,
        sectionName: enrollment?.section.name ?? null,
        classId: enrollment?.class.id ?? null,
        sectionId: enrollment?.section.id ?? null,
        branchId: enrollment?.class.branch.id ?? null,
        branchName: enrollment?.class.branch.name ?? null,
        syllabusId: enrollment?.class.branch.syllabus.id ?? null,
        syllabusName: enrollment?.class.branch.syllabus.name ?? null,
        rollNo: enrollment?.rollNo ?? null,
      };
    });
  },
};
