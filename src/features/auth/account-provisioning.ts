import { createHash, randomBytes, randomUUID } from "node:crypto";

import { clerkClient } from "@clerk/nextjs/server";

import type { Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import { clerkErrorLogSummary, clerkErrorMessage } from "./clerk-error";
import {
  managedClerkPhoneIdentifier,
  type ManagedPhoneIdentifierMode,
  managedClerkIdentifiers,
  normalizeIndianMobile,
  normalizeLoginEmail,
  shouldUseSchoolDbStudentIdentifiers,
} from "./otp-identifiers";

type ManagedRole = "STUDENT" | "TEACHER";

export type LoginProvisionResult = {
  status: "PROVISIONED" | "SKIPPED" | "FAILED";
  accounts: ManagedRole[];
  message: string;
};

type ManagedAccountInput = {
  schoolId: string;
  schoolSlug: string;
  role: Role;
  externalId: string;
  displayName: string;
  phone: string;
  email?: string | null;
  /**
   * Clerk identifiers are globally unique. Pass null when `phone` is a shared
   * guardian number that must remain usable only by SchoolDB account selection.
   */
  clerkPhone?: string | null;
  phoneIdentifierMode?: ManagedPhoneIdentifierMode;
  existingClerkUserId?: string | null;
  designation?: string | null;
  allowRoleUpdate?: boolean;
  isActive?: boolean;
};

function identityHash(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 20);
}

function splitName(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "SchoolDB",
    lastName: parts.slice(1).join(" ") || null,
  };
}

function internalEmail(externalId: string) {
  return `account_${identityHash(externalId)}@schooldb.example.com`;
}

async function ensureManagedAccount(input: ManagedAccountInput) {
  const client = await clerkClient();
  const name = splitName(input.displayName);
  const phoneIdentifierMode = input.phoneIdentifierMode ?? "CLERK";
  const clerkPhone = managedClerkPhoneIdentifier(
    input.clerkPhone === undefined ? input.phone : input.clerkPhone,
    phoneIdentifierMode,
  );
  let clerkUser;

  if (input.existingClerkUserId) {
    clerkUser = await client.users.getUser(input.existingClerkUserId);
  } else {
    const existing = await client.users.getUserList({
      externalId: [input.externalId],
      limit: 1,
    });
    clerkUser = existing.data[0];
  }

  // Student contacts may be shared by siblings or an existing staff account.
  // SchoolDB verifies those contacts before issuing the student-specific Clerk
  // sign-in ticket. Never claim another Clerk user's email or phone.
  const schoolDbStudentIdentity = shouldUseSchoolDbStudentIdentifiers({
    role: input.role,
    existingEmails: clerkUser?.emailAddresses.map((item) => item.emailAddress),
    existingPhones: clerkUser?.phoneNumbers.map((item) => item.phoneNumber),
  });

  if (!clerkUser) {
    const identifiers = managedClerkIdentifiers({
      externalId: input.externalId,
      email: schoolDbStudentIdentity ? null : input.email,
      phone: schoolDbStudentIdentity ? null : clerkPhone,
    });
    clerkUser = await client.users.createUser({
      externalId: input.externalId,
      emailAddress: identifiers.emails,
      emailAddressIdentificationStatus: identifiers.emails.map(
        () => "reserved" as const,
      ),
      ...(identifiers.phones.length
        ? {
            phoneNumber: identifiers.phones,
            phoneNumberIdentificationStatus: identifiers.phones.map(
              () => "reserved" as const,
            ),
          }
        : {}),
      password: `${randomBytes(24).toString("base64url")}Aa1!`,
      skipLegalChecks: true,
      firstName: name.firstName,
      lastName: name.lastName ?? undefined,
      publicMetadata: {
        managedBy: "SchoolDB",
        schoolSlug: input.schoolSlug,
        role: input.role,
        designation: input.designation ?? undefined,
      },
    });
  } else {
    // Re-saving an existing managed account repairs identifiers created before
    // Clerk-native email/mobile login was enabled and removes superseded ones.
    if (!schoolDbStudentIdentity && input.email !== undefined) {
      const desiredEmail = normalizeLoginEmail(input.email ?? "");
      let desired = desiredEmail
        ? clerkUser.emailAddresses.find(
            (item) => item.emailAddress.toLowerCase() === desiredEmail,
          )
        : undefined;
      if (desiredEmail && !desired) {
        desired = await client.emailAddresses.createEmailAddress({
          userId: clerkUser.id,
          emailAddress: desiredEmail,
          verified: false,
          primary: true,
        });
      } else if (desired && clerkUser.primaryEmailAddressId !== desired.id) {
        await client.emailAddresses.updateEmailAddress(desired.id, {
          primary: true,
        });
      }
      const staleEmails = clerkUser.emailAddresses.filter(
        (item) =>
          !item.emailAddress.toLowerCase().endsWith("@schooldb.example.com") &&
          item.emailAddress.toLowerCase() !== desiredEmail,
      );
      await Promise.all(
        staleEmails.map((item) =>
          client.emailAddresses.deleteEmailAddress(item.id),
        ),
      );
    }

    if (!schoolDbStudentIdentity && phoneIdentifierMode === "CLERK") {
      const desiredPhoneE164 = clerkPhone ? `+91${clerkPhone}` : null;
      let phoneIdentifier = desiredPhoneE164
        ? clerkUser.phoneNumbers.find(
            (item) => item.phoneNumber === desiredPhoneE164,
          )
        : undefined;
      if (desiredPhoneE164 && !phoneIdentifier) {
        phoneIdentifier = await client.phoneNumbers.createPhoneNumber({
          userId: clerkUser.id,
          phoneNumber: desiredPhoneE164,
          verified: false,
          primary: true,
        });
      } else if (
        phoneIdentifier &&
        clerkUser.primaryPhoneNumberId !== phoneIdentifier.id
      ) {
        await client.phoneNumbers.updatePhoneNumber(phoneIdentifier.id, {
          primary: true,
        });
      }
      await Promise.all(
        clerkUser.phoneNumbers
          .filter((item) => item.phoneNumber !== desiredPhoneE164)
          .map((item) => client.phoneNumbers.deletePhoneNumber(item.id)),
      );
    }

    await client.users.updateUser(clerkUser.id, {
      firstName: name.firstName,
      lastName: name.lastName ?? undefined,
      publicMetadata: {
        ...clerkUser.publicMetadata,
        managedBy: "SchoolDB",
        schoolSlug: input.schoolSlug,
        role: input.role,
        designation: input.designation ?? undefined,
      },
    });
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { clerkUserId: clerkUser.id },
      create: {
        clerkUserId: clerkUser.id,
        email: internalEmail(input.externalId),
        firstName: name.firstName,
        lastName: name.lastName,
        phone: input.phone,
      },
      update: {
        firstName: name.firstName,
        lastName: name.lastName,
        phone: input.phone,
      },
      select: { id: true, clerkUserId: true },
    });

    const existingMembership = await tx.membership.findUnique({
      where: { userId_schoolId: { userId: user.id, schoolId: input.schoolId } },
      select: { role: true },
    });
    if (
      existingMembership &&
      existingMembership.role !== input.role &&
      !input.allowRoleUpdate
    ) {
      throw new Error(
        `The linked account already has the ${existingMembership.role} role in this school.`,
      );
    }

    await tx.membership.upsert({
      where: { userId_schoolId: { userId: user.id, schoolId: input.schoolId } },
      create: {
        userId: user.id,
        schoolId: input.schoolId,
        role: input.role,
        isActive: input.isActive ?? true,
        designation: input.designation,
      },
      update: {
        isActive: input.isActive ?? true,
        ...(input.allowRoleUpdate ? { role: input.role } : {}),
        ...(input.designation !== undefined
          ? { designation: input.designation }
          : {}),
      },
    });

    return user;
  });
}

export async function provisionStaffLogin(input: {
  schoolId: string;
  schoolSlug: string;
  displayName: string;
  phone: string;
  email?: string | null;
  role: "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "ACCOUNTANT" | "RECEPTIONIST";
  designation: string;
  existingClerkUserId?: string;
  isActive?: boolean;
  externalId?: string;
}) {
  const phone = normalizeIndianMobile(input.phone);
  if (!phone) throw new Error("Enter a valid Indian mobile number.");

  try {
    return await ensureManagedAccount({
      ...input,
      phone,
      // Staff authenticate through SchoolDB's WhatsApp/email OTP flow. Clerk
      // supplies the session ticket but does not need its phone feature.
      clerkPhone: null,
      phoneIdentifierMode: "SCHOOLDB_OTP",
      externalId: input.externalId ?? `schooldb:${input.schoolId}:staff:${randomUUID()}`,
      allowRoleUpdate: true,
    });
  } catch (error) {
    const message = clerkErrorMessage(error);
    if (message) throw new Error(message);
    throw error;
  }
}

async function deactivateLinkedMembership(
  schoolId: string,
  clerkUserId: string | null,
) {
  if (!clerkUserId) return;
  await prisma.membership.updateMany({
    where: { schoolId, user: { clerkUserId } },
    data: { isActive: false },
  });
}

export async function provisionStudentLogin(
  studentId: string,
  schoolId: string,
): Promise<LoginProvisionResult> {
  const student = await prisma.student.findFirst({
    where: { id: studentId, schoolId },
    select: {
      id: true,
      admissionNo: true,
      fullName: true,
      email: true,
      phone: true,
      clerkId: true,
      status: true,

      fatherPhone: true,
      motherPhone: true,
      guardianPhone: true,

      school: {
        select: {
          slug: true,
        },
      },
    },
  });

  if (!student) {
    throw new Error("Student not found while creating login access.");
  }

  if (student.status !== "ACTIVE") {
    await deactivateLinkedMembership(schoolId, student.clerkId);

    if (student.clerkId) {
      await prisma.student.update({
        where: {
          id: student.id,
          schoolId,
        },
        data: {
          clerkId: null,
        },
      });
    }

    return {
      status: "SKIPPED",
      accounts: [],
      message: "Login access is disabled because the student is not active.",
    };
  }

  /*
   * One Clerk account per student.
   *
   * Phone priority:
   * 1. Student
   * 2. Guardian
   * 3. Father
   * 4. Mother
   *
   * Regardless of whose phone number is used,
   * this is still a STUDENT account.
   */
  const loginPhone =
    normalizeIndianMobile(student.phone || "") ||
    normalizeIndianMobile(student.guardianPhone || "") ||
    normalizeIndianMobile(student.fatherPhone || "") ||
    normalizeIndianMobile(student.motherPhone || "");

  if (!loginPhone) {
    await deactivateLinkedMembership(schoolId, student.clerkId);

    if (student.clerkId) {
      await prisma.student.update({
        where: {
          id: student.id,
          schoolId,
        },
        data: {
          clerkId: null,
        },
      });
    }

    return {
      status: "SKIPPED",
      accounts: [],
      message:
        "Add a valid student, guardian, father, or mother mobile number to enable login.",
    };
  }

  /*
   * Unique Clerk user per student.
   *
   * The externalId uses student.id,
   * not the phone number.
   *
   * So even siblings sharing the same parent phone
   * still receive separate Clerk users.
   */
  const account = await ensureManagedAccount({
    schoolId,
    schoolSlug: student.school.slug,
    role: "STUDENT",
    externalId: `schooldb:${schoolId}:student:${student.id}`,
    displayName: student.fullName || `Student ${student.admissionNo}`,
    phone: loginPhone,
    email: student.email,
    // Never reserve a parent's shared number on a student Clerk identity.
    clerkPhone: normalizeIndianMobile(student.phone || ""),
    existingClerkUserId: student.clerkId,
  });

  await prisma.student.update({
    where: {
      id: student.id,
      schoolId,
    },
    data: {
      clerkId: account.clerkUserId,
      username: `STD_${student.admissionNo}`,
    },
  });

  /*
   * Parent accounts are no longer part of the login model.
   * Any old links are disabled.
   */
  await prisma.parentStudentLink.updateMany({
    where: {
      schoolId,
      studentId: student.id,
    },
    data: {
      active: false,
    },
  });

  return {
    status: "PROVISIONED",
    accounts: ["STUDENT"],
    message: "Student login access is ready.",
  };
}

export async function provisionTeacherLogin(
  teacherId: string,
  schoolId: string,
): Promise<LoginProvisionResult> {
  const teacher = await prisma.teacher.findFirst({
    where: { id: teacherId, schoolId },
    select: {
      id: true,
      employeeId: true,
      fullName: true,
      email: true,
      phone: true,
      clerkId: true,
      active: true,
      school: { select: { slug: true } },
    },
  });
  if (!teacher)
    throw new Error("Teacher not found while creating login access.");

  const phone = normalizeIndianMobile(teacher.phone || "");
  if (!teacher.active || !phone) {
    await deactivateLinkedMembership(schoolId, teacher.clerkId);
    if (teacher.clerkId && !teacher.active) {
      await prisma.teacher.update({
        where: { id: teacher.id, schoolId },
        data: { clerkId: null },
      });
    }
    return {
      status: "SKIPPED",
      accounts: [],
      message: teacher.active
        ? "Add a valid teacher mobile number to enable login."
        : "Login access is disabled because the teacher is inactive.",
    };
  }

  const account = await ensureManagedAccount({
    schoolId,
    schoolSlug: teacher.school.slug,
    role: "TEACHER",
    externalId: `schooldb:${schoolId}:teacher:${teacher.id}`,
    displayName: teacher.fullName,
    phone,
    // A teacher can share contact details with another SchoolDB role. The
    // verified SchoolDB account picker selects the role before issuing a
    // Clerk ticket; Clerk identifiers must remain unique within an instance.
    email: null,
    clerkPhone: null,
    phoneIdentifierMode: "SCHOOLDB_OTP",
    existingClerkUserId: teacher.clerkId,
  });
  await prisma.teacher.update({
    where: { id: teacher.id, schoolId },
    data: {
      clerkId: account.clerkUserId,
      username: `TCH_${teacher.employeeId}`,
    },
  });

  return {
    status: "PROVISIONED",
    accounts: ["TEACHER"],
    message: "WhatsApp login access is ready.",
  };
}

export async function safelyProvisionStudentLogin(
  studentId: string,
  schoolId: string,
) {
  try {
    return await provisionStudentLogin(studentId, schoolId);
  } catch (error) {
    console.error("STUDENT LOGIN PROVISIONING ERROR", {
      studentId,
      schoolId,
      ...clerkErrorLogSummary(error),
    });
    return {
      status: "FAILED",
      accounts: [],
      message: "Student was saved, but login setup needs to be retried.",
    } satisfies LoginProvisionResult;
  }
}

export async function safelyProvisionTeacherLogin(
  teacherId: string,
  schoolId: string,
) {
  try {
    return await provisionTeacherLogin(teacherId, schoolId);
  } catch (error) {
    console.error("TEACHER LOGIN PROVISIONING ERROR", {
      teacherId,
      schoolId,
      ...clerkErrorLogSummary(error),
    });
    return {
      status: "FAILED",
      accounts: [],
      message: "Teacher was saved, but login setup needs to be retried.",
    } satisfies LoginProvisionResult;
  }
}
